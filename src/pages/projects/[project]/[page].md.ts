import type { APIRoute } from 'astro'
import { getCollection, type CollectionEntry } from 'astro:content'
import { splitDocId } from '~/utils/projectDocs'
import { markdownResponse } from '~/utils/siteContent'

export async function getStaticPaths() {
  const docs = await getCollection('projectDocs')
  return docs.map((doc) => ({ params: splitDocId(doc.id), props: { doc } }))
}

export const GET: APIRoute<{ doc: CollectionEntry<'projectDocs'> }> = ({
  props: { doc },
}) =>
  markdownResponse([
    `# ${doc.data.title}`,
    doc.data.description,
    doc.body?.trim() ?? '',
  ])
