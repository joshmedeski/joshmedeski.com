import { execFileSync } from 'node:child_process'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readProjects, syncProjectDocs } from './projectDocs'

let temp: string
let root: string
let remote: string
const logger = { info: vi.fn(), warn: vi.fn() }

const write = (path: string, content: string) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args],
    { cwd: remote, stdio: 'pipe' },
  )

const commit = () => {
  git('add', '-A')
  git('-c', 'commit.gpgsign=false', 'commit', '-qm', 'docs')
}

const redirectGitHubTo = (folder: string) => {
  vi.stubEnv('GIT_CONFIG_COUNT', '1')
  vi.stubEnv('GIT_CONFIG_KEY_0', `url.file://${folder}/.insteadOf`)
  vi.stubEnv('GIT_CONFIG_VALUE_0', 'https://github.com/')
}

const synced = (...path: string[]) => join(root, '.project-docs', ...path)
const sync = () => syncProjectDocs(root, logger)

beforeEach(() => {
  temp = mkdtempSync(join(tmpdir(), 'project-docs-test-'))
  root = join(temp, 'site')
  remote = join(temp, 'remotes/me/tool.git')

  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'CI'])
    vi.stubEnv(name, undefined)
  vi.stubEnv('PROJECT_DOCS_LOCAL', undefined)
  redirectGitHubTo(join(temp, 'remotes'))

  write(
    join(root, 'content/projects/tool.mdx'),
    '---\ntitle: Tool\nrepo: me/tool\ndocs:\n  path: docs/guide\n---\n',
  )
  write(
    join(root, 'content/projects/plain.md'),
    '---\ntitle: Plain\nrepo: me/plain\n---\n',
  )
  write(join(remote, 'docs/guide/start.md'), 'start')
  write(join(remote, 'docs/guide/usage.md'), 'usage')
  write(join(remote, 'src/main.go'), 'package main')
  git('init', '-q', '-b', 'main')
  commit()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  rmSync(temp, { recursive: true, force: true })
})

describe('readProjects', () => {
  it('returns only projects that opt in', async () => {
    expect(await readProjects(root)).toEqual([
      {
        id: 'tool',
        repo: 'me/tool',
        docs: { path: 'docs/guide', branch: 'main' },
      },
    ])
  })
})

describe('syncProjectDocs', () => {
  it('downloads only the docs folder', async () => {
    await sync()
    expect(readdirSync(synced())).toEqual(['tool'])
    expect(readdirSync(synced('tool')).sort()).toEqual(['start.md', 'usage.md'])
  })

  it('does not follow symlinks committed to the docs folder', async () => {
    write(join(temp, 'secret.md'), 'secret')
    symlinkSync(join(temp, 'secret.md'), join(remote, 'docs/guide/leak.md'))
    commit()
    await sync()
    expect(readFileSync(synced('tool/leak.md'), 'utf8')).not.toBe('secret')
  })

  it('picks up edits and deletions', async () => {
    await sync()
    write(join(remote, 'docs/guide/start.md'), 'changed')
    rmSync(join(remote, 'docs/guide/usage.md'))
    commit()
    await sync()
    expect(readFileSync(synced('tool/start.md'), 'utf8')).toBe('changed')
    expect(existsSync(synced('tool/usage.md'))).toBe(false)
  })

  it('removes projects that no longer have docs', async () => {
    write(synced('gone/page.md'), 'old')
    await sync()
    expect(readdirSync(synced())).toEqual(['tool'])
  })

  it('warns and keeps the last copy when a download fails', async () => {
    await sync()
    redirectGitHubTo(join(temp, 'missing'))
    await sync()
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Using the last downloaded copy'),
    )
    expect(readFileSync(synced('tool/start.md'), 'utf8')).toBe('start')
  })

  it('says so when a download fails and there is no copy', async () => {
    redirectGitHubTo(join(temp, 'missing'))
    await sync()
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('no earlier copy'),
    )
  })

  it('fails when CI is set, even with an earlier copy', async () => {
    await sync()
    vi.stubEnv('CI', '1')
    redirectGitHubTo(join(temp, 'missing'))
    await expect(sync()).rejects.toThrow('Could not download tool docs')
  })

  it('treats a missing docs folder as a failed download', async () => {
    rmSync(join(remote, 'docs'), { recursive: true })
    commit()
    vi.stubEnv('CI', '1')
    await expect(sync()).rejects.toThrow('No Markdown files in me/tool')
  })
})

describe('local override', () => {
  beforeEach(() => {
    write(join(temp, 'checkout/docs/guide/draft.md'), 'draft')
    vi.stubEnv('PROJECT_DOCS_LOCAL', 'tool=../checkout')
  })

  it('links to the checkout, resolved from the site root', async () => {
    await sync()
    expect(lstatSync(synced('tool')).isSymbolicLink()).toBe(true)
    expect(readdirSync(synced('tool'))).toEqual(['draft.md'])
  })

  it('never deletes checkout files when the link is replaced', async () => {
    const draft = join(temp, 'checkout/docs/guide/draft.md')
    await sync()
    await sync()
    expect(readFileSync(draft, 'utf8')).toBe('draft')

    vi.stubEnv('PROJECT_DOCS_LOCAL', undefined)
    await sync()
    expect(lstatSync(synced('tool')).isDirectory()).toBe(true)
    expect(readdirSync(synced('tool')).sort()).toEqual(['start.md', 'usage.md'])
    expect(readdirSync(dirname(draft))).toEqual(['draft.md'])
  })

  it('never deletes checkout files when the project opts out', async () => {
    await sync()
    vi.stubEnv('PROJECT_DOCS_LOCAL', undefined)
    rmSync(join(root, 'content/projects/tool.mdx'))
    await sync()
    expect(readdirSync(synced())).toEqual([])
    expect(existsSync(join(temp, 'checkout/docs/guide/draft.md'))).toBe(true)
  })

  it('rejects unknown projects and checkouts without docs', async () => {
    vi.stubEnv('PROJECT_DOCS_LOCAL', 'typo=../checkout')
    await expect(sync()).rejects.toThrow('"typo"')
    vi.stubEnv('PROJECT_DOCS_LOCAL', 'tool=../nowhere')
    await expect(sync()).rejects.toThrow('No Markdown files')
  })
})
