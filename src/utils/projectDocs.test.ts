import { describe, expect, it } from 'vitest'
import {
  docEditUrl,
  docNeighbors,
  docsForProject,
  docsSchema,
  parseLocalDocs,
  resolveDocLink,
  splitDocId,
} from './projectDocs'

const doc = (id: string, order: number, title = id) => ({
  id,
  data: { title, order },
})

const docs = [
  doc('sesh/picker', 4),
  doc('sesh/installation', 1),
  doc('pst/voices', 1),
  doc('sesh/commands', 3),
]

describe('docsSchema', () => {
  it('defaults the branch to main', () => {
    expect(docsSchema.parse({ path: 'docs/guide' })).toEqual({
      path: 'docs/guide',
      branch: 'main',
    })
  })

  it('requires a path', () => {
    expect(docsSchema.safeParse({ branch: 'main' }).success).toBe(false)
  })
})

describe('splitDocId', () => {
  it('separates the project from the page', () => {
    expect(splitDocId('sesh/picker')).toEqual({
      project: 'sesh',
      page: 'picker',
    })
  })
})

describe('docsForProject', () => {
  it('returns only that project, sorted by order', () => {
    expect(docsForProject({ id: 'sesh' }, docs).map(({ id }) => id)).toEqual([
      'sesh/installation',
      'sesh/commands',
      'sesh/picker',
    ])
  })

  it('does not match projects that share a prefix', () => {
    expect(docsForProject({ id: 'ses' }, docs)).toEqual([])
  })

  it('breaks ties by title', () => {
    const tied = [doc('a/z', 1, 'Zebra'), doc('a/y', 1, 'Apple')]
    expect(docsForProject({ id: 'a' }, tied).map(({ id }) => id)).toEqual([
      'a/y',
      'a/z',
    ])
  })
})

describe('docNeighbors', () => {
  const sorted = docsForProject({ id: 'sesh' }, docs)

  it('finds the pages on either side', () => {
    const { previous, next } = docNeighbors(sorted[1], sorted)
    expect(previous?.id).toBe('sesh/installation')
    expect(next?.id).toBe('sesh/picker')
  })

  it('leaves the ends open', () => {
    expect(docNeighbors(sorted[0], sorted).previous).toBeUndefined()
    expect(docNeighbors(sorted[2], sorted).next).toBeUndefined()
  })
})

describe('docEditUrl', () => {
  it('points at the source file on its branch', () => {
    expect(
      docEditUrl(
        'joshmedeski/sesh',
        { path: 'docs/guide', branch: 'next' },
        'picker',
      ),
    ).toBe('https://github.com/joshmedeski/sesh/edit/next/docs/guide/picker.md')
  })
})

describe('resolveDocLink', () => {
  it('turns relative Markdown links into pages of the same project', () => {
    expect(resolveDocLink('sesh', 'picker.md')).toBe('/projects/sesh/picker/')
    expect(resolveDocLink('pst', './voices.md')).toBe('/projects/pst/voices/')
    expect(resolveDocLink('sesh', 'picker.md#source-icons')).toBe(
      '/projects/sesh/picker/#source-icons',
    )
  })

  it('leaves every other link alone', () => {
    for (const href of [
      '#panes',
      '/projects/sesh.md',
      'https://example.com/picker.md',
      'zh-cn/picker.md',
      '../README.md',
      'image.png',
      undefined,
    ])
      expect(resolveDocLink('sesh', href)).toBeFalsy()
  })
})

describe('parseLocalDocs', () => {
  it('reads comma-separated project=path pairs', () => {
    expect([...parseLocalDocs('sesh=../sesh, pst=/code/a=b')]).toEqual([
      ['sesh', '../sesh'],
      ['pst', '/code/a=b'],
    ])
  })

  it('is empty when unset', () => {
    expect(parseLocalDocs(undefined).size).toBe(0)
    expect(parseLocalDocs('').size).toBe(0)
  })

  it('rejects entries without a path', () => {
    expect(() => parseLocalDocs('sesh')).toThrow(/project=path/)
    expect(() => parseLocalDocs('sesh=')).toThrow(/project=path/)
  })
})
