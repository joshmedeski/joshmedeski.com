import type { APIRoute } from 'astro'
import { getCollection, type CollectionEntry } from 'astro:content'
import { docsForProject } from '~/utils/projectDocs'
import {
  CONTENT_TYPES,
  docLink,
  markdownResponse,
  markdownSection,
  type ContentType,
} from '~/utils/siteContent'

export async function getStaticPaths() {
  const groups = await Promise.all(
    CONTENT_TYPES.map(async (type) =>
      (await getCollection(type)).map((entry) => ({
        params: { type, id: entry.id },
        props: { entry },
      })),
    ),
  )
  return groups.flat()
}

export const GET: APIRoute<{ entry: CollectionEntry<ContentType> }> = async ({
  props: { entry },
  site,
}) => {
  const docs =
    entry.collection === 'projects'
      ? docsForProject(entry, await getCollection('projectDocs'))
      : []

  return markdownResponse([
    `# ${entry.data.title}`,
    entry.data.description,
    entry.body?.trim() ?? '',
    markdownSection(
      'Docs',
      docs.map((doc) => docLink(site, doc)),
    ),
  ])
}
