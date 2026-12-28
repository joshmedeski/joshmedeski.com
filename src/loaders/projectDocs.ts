import { execFile } from 'node:child_process'
import {
  cp,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  unlink,
} from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join, parse, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { glob, type Loader } from 'astro/loaders'
import { z } from 'astro/zod'
import { parse as parseYaml } from 'yaml'
import {
  PROJECT_DOCS_DIR,
  docsSchema,
  parseLocalDocs,
  type DocsConfig,
} from '../utils/projectDocs'

type Project = { id: string; repo: string; docs: DocsConfig }
type Logger = { info(message: string): void; warn(message: string): void }

const projectSchema = z.object({
  repo: z.string(),
  docs: docsSchema.optional(),
})

const run = promisify(execFile)

const git = (...args: string[]) => {
  const { GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, ...env } = process.env
  return run('git', args, {
    env: { ...env, GIT_TERMINAL_PROMPT: '0' },
    timeout: 60_000,
  })
}

const stat = (path: string) => lstat(path).catch(() => undefined)

const remove = async (path: string) =>
  (await stat(path))?.isSymbolicLink()
    ? unlink(path)
    : rm(path, { recursive: true, force: true })

const assertHasPages = async (folder: string, source: string) => {
  const files = await readdir(folder).catch(() => [])
  if (!files.some((file) => file.endsWith('.md')))
    throw new Error(`No Markdown files in ${source}`)
}

export async function readProjects(root: string): Promise<Project[]> {
  const folder = join(root, 'content/projects')
  const files = (await readdir(folder)).filter((f) => /^[^_].*\.mdx?$/.test(f))
  const projects = await Promise.all(
    files.map(async (file) => {
      const source = await readFile(join(folder, file), 'utf8')
      const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? ''
      const { repo, docs } = projectSchema.parse(parseYaml(frontmatter))
      return docs ? [{ id: parse(file).name, repo, docs }] : []
    }),
  )
  return projects.flat()
}

async function mirror(source: string, target: string) {
  await cp(source, target, { recursive: true })
  for (const entry of await readdir(target, { recursive: true }))
    if (!(await stat(join(source, entry)))) await remove(join(target, entry))
}

async function download({ repo, docs }: Project, target: string) {
  const temp = await mkdtemp(join(tmpdir(), 'project-docs-'))
  try {
    await git(
      ...['clone', '-c', 'core.symlinks=false', '--quiet', '--depth=1'],
      ...['--filter=blob:none', '--sparse', '--branch', docs.branch],
      ...['--', `https://github.com/${repo}.git`, temp],
    )
    await git('-C', temp, 'sparse-checkout', 'set', docs.path)
    const source = join(temp, docs.path)
    await assertHasPages(source, `${repo}/${docs.path} on ${docs.branch}`)
    await mirror(source, target)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

async function link(root: string, checkout: string, path: string, to: string) {
  const source = resolve(root, checkout.replace(/^~(?=\/|$)/, homedir()), path)
  await assertHasPages(source, source)
  await remove(to)
  await symlink(await realpath(source), to, 'dir')
  return source
}

export async function syncProjectDocs(root: string, logger: Logger) {
  const base = join(root, PROJECT_DOCS_DIR)
  const projects = await readProjects(root)
  const local = parseLocalDocs(process.env.PROJECT_DOCS_LOCAL)

  for (const id of local.keys())
    if (!projects.some((project) => project.id === id))
      throw new Error(
        `PROJECT_DOCS_LOCAL names "${id}", which is not a project with docs`,
      )

  await mkdir(base, { recursive: true })
  for (const entry of await readdir(base))
    if (!projects.some(({ id }) => id === entry))
      await remove(join(base, entry))

  await Promise.all(
    projects.map(async (project) => {
      const target = join(base, project.id)
      const checkout = local.get(project.id)
      if (checkout) {
        const source = await link(root, checkout, project.docs.path, target)
        logger.info(`Reading ${project.id} docs from ${source}`)
        return
      }

      if ((await stat(target))?.isSymbolicLink()) await unlink(target)
      try {
        await download(project, target)
        logger.info(`Downloaded ${project.id} docs from ${project.repo}`)
      } catch (error) {
        const message = `Could not download ${project.id} docs: ${(error as Error).message.trim()}`
        if (process.env.CI) throw new Error(message, { cause: error })
        const fallback = (await stat(target))
          ? 'Using the last downloaded copy.'
          : 'There is no earlier copy, so its docs pages are missing.'
        logger.warn(`${message}\n${fallback}`)
      }
    }),
  )
}

export function projectDocsLoader(): Loader {
  const pages = glob({
    pattern: '*/*.md',
    base: `./${PROJECT_DOCS_DIR}`,
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  })
  return {
    name: 'project-docs',
    load: async (context) => {
      await syncProjectDocs(fileURLToPath(context.config.root), context.logger)
      await pages.load(context)
    },
  }
}
