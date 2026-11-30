import { describe, it, expect } from 'vitest'
import { isExternal } from './externalLinks'

describe('isExternal', () => {
  it('flags links to other sites', () => {
    expect(isExternal('https://github.com/tobi/qmd')).toBe(true)
    expect(isExternal('http://example.com')).toBe(true)
  })

  it('keeps links to this site in the same tab', () => {
    expect(isExternal('https://www.joshmedeski.com/posts/')).toBe(false)
    expect(isExternal('https://joshmedeski.com')).toBe(false)
    expect(isExternal('/posts/how-to-make-your-site-llm-friendly')).toBe(false)
    expect(isExternal('#contexts')).toBe(false)
    expect(isExternal('mailto:hi@example.com')).toBe(false)
  })

  it('does not trust lookalike domains', () => {
    expect(isExternal('https://notjoshmedeski.com')).toBe(true)
    expect(isExternal('https://joshmedeski.com.evil.io')).toBe(true)
  })
})
