import { defineHastPlugin } from 'satteri'

const SITE_HOST = 'joshmedeski.com'

export const isExternal = (href: unknown) => {
  if (typeof href !== 'string' || !/^https?:\/\//i.test(href)) return false
  const host = new URL(href).hostname.toLowerCase()
  return host !== SITE_HOST && !host.endsWith(`.${SITE_HOST}`)
}

const externalLinks = defineHastPlugin({
  name: 'external-links',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      if (!isExternal(node.properties?.href)) return
      ctx.setProperty(node, 'target', '_blank')
      ctx.setProperty(node, 'rel', ['noopener', 'noreferrer'])
    },
  },
})

export default externalLinks
