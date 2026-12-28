import { z } from 'astro/zod'

export const PROJECT_DOCS_DIR = '.project-docs'

export const docsSchema = z.object({
  path: z.string(),
  branch: z.string().default('main'),
})

export type DocsConfig = z.infer<typeof docsSchema>

type Doc = { id: string; data: { title: string; order: number } }

export const splitDocId = (id: string) => {
  const slash = id.indexOf('/')
  return { project: id.slice(0, slash), page: id.slice(slash + 1) }
}

export const docHref = (id: string) => `/projects/${id}/`

export const docsForProject = <T extends Doc>(
  project: { id: string },
  docs: T[],
): T[] =>
  docs
    .filter(({ id }) => splitDocId(id).project === project.id)
    .sort(
      (a, b) =>
        a.data.order - b.data.order || a.data.title.localeCompare(b.data.title),
    )

export const docNeighbors = <T extends Doc>(doc: Doc, docs: T[]) => {
  const index = docs.findIndex(({ id }) => id === doc.id)
  return { previous: docs[index - 1], next: docs[index + 1] }
}

export const docEditUrl = (repo: string, docs: DocsConfig, page: string) =>
  `https://github.com/${repo}/edit/${docs.branch}/${docs.path}/${page}.md`

export const resolveDocLink = (project: string, href: unknown) => {
  if (typeof href !== 'string') return undefined
  const match = href.match(/^(?:\.\/)?([^/:?#]+)\.md(#.*)?$/)
  return match && `${docHref(`${project}/${match[1]}`)}${match[2] ?? ''}`
}

export const parseLocalDocs = (value: string | undefined) =>
  new Map(
    (value ?? '')
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => {
        const [project, ...path] = entry.split('=')
        if (!project || !path.join('='))
          throw new Error(
            `PROJECT_DOCS_LOCAL must look like "project=path/to/checkout", got "${entry}"`,
          )
        return [project, path.join('=')] as const
      }),
  )
