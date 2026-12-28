import { defineHastPlugin, type PluginFactoryContext } from 'satteri'
import { PROJECT_DOCS_DIR, resolveDocLink } from './projectDocs'

const projectDocsLinkPlugin = (project: string) =>
  defineHastPlugin({
    name: 'project-docs-links',
    element: {
      filter: ['a'],
      visit(node, ctx) {
        const href = resolveDocLink(project, node.properties?.href)
        if (href) ctx.setProperty(node, 'href', href)
      },
    },
  })

const projectDocsLinks = ({ fileURL }: PluginFactoryContext) => {
  const project = fileURL?.pathname
    .split(`/${PROJECT_DOCS_DIR}/`)[1]
    ?.split('/')[0]
  return !!project && projectDocsLinkPlugin(project)
}

export default projectDocsLinks
