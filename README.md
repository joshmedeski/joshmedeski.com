# Josh Medeski's Website

[![Netlify Status](https://api.netlify.com/api/v1/badges/b324b49b-7ff0-4626-b790-fd1c061a2517/deploy-status)](https://app.netlify.com/sites/joshmedeski/deploys)

- Posts
- Videos
- Uses

## Technology

- Astro for static site generation
- Tailwind CSS for styling
- Preact for interaction
- Depolyed on Netlify

## Ranked posts stats

`/posts/ranked` ranks posts by lifetime pageviews from a **committed snapshot**
at `src/data/pageviews.json`, so normal builds never change the numbers.

Refresh the snapshot manually (not automatic):

```sh
pnpm refresh:stats
```

This fetches Fathom, rewrites `src/data/pageviews.json` (with a `fetchedAt`
timestamp shown on the page), and you commit the result. Requires
`FATHOM_API_KEY` in a local `.env` file — a Fathom personal API token from
https://app.usefathom.com/api. The build itself needs no Fathom access.

## Project docs

A project can publish the Markdown docs in its own repo at
`/projects/{project}/{page}/`, with raw Markdown at
`/projects/{project}/{page}.md`. To turn it on, add `docs` to the project's
frontmatter in `content/projects/`:

```yaml
repo: joshmedeski/sesh
docs:
  path: docs/guide
  branch: main # optional, defaults to main
```

Every `.md` file directly inside `path` becomes a page. Subfolders are skipped.
In the project's repo, each page needs:

- `title`, `description`, and `order` frontmatter. `order` sorts the sidebar.
- No H1. The title is the H1, so headings start at `##`.
- Relative links to other pages, like `picker.md#source-icons`. Use full URLs
  for everything else, including images.

Builds and `astro dev` download the docs into `.project-docs/`, which is
gitignored. The repo must be public. If a download fails, the build fails when
`CI` is set. Otherwise it warns and uses the last downloaded copy.

New docs go live on the next deploy of this site.

To preview docs before pushing them, point `PROJECT_DOCS_LOCAL` at a checkout.
Edits show up live:

```sh
PROJECT_DOCS_LOCAL=sesh=../sesh pnpm start
```

Separate several projects with commas: `sesh=../sesh,pst=../pst`.
