import { glob } from 'astro/loaders'
import { defineCollection, reference } from 'astro:content'
import { z } from 'astro/zod'
import { projectDocsLoader } from './loaders/projectDocs'
import { docsSchema } from './utils/projectDocs'

const postsCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './content/posts' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        description: z.string(),
        pubDate: z.date(),
        areas: z.array(reference('areas')).optional(),
        projects: z.array(reference('projects')).optional(),
        duration: z.string().optional(),
        heroImage: image(),
        titleClasses: z.string().optional(),
        updatedDate: z.string().optional(),
        youtubeUrl: z.string().optional(),
        videoType: z.enum(['video', 'livestream']).optional(),
        heroClasses: z.string().optional(),
        thumbnail: image().optional(),
        guide: z
          .object({
            ref: reference('guides'),
            position: z.number(),
          })
          .optional(),
      })
      .refine((data) => !data.youtubeUrl || data.videoType, {
        message: 'videoType (video | livestream) is required with youtubeUrl',
        path: ['videoType'],
      }),
})

const usesCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './content/uses' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      areas: z.array(reference('areas')).optional(),
      image: image(),
    }),
})

const areasCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './content/areas' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      icon: z.string().optional(),
      parent: reference('areas').optional(),
      themeColor: z.string().optional(),
      texture: z
        .enum(['film', 'grit', 'halftone', 'bold-halftone', 'brushed', 'paper'])
        .optional(),
      cover: image().optional(),
      description: z.string().optional(),
    }),
})

const guidesCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './content/guides' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.date(),
      areas: z.array(reference('areas')).optional(),
      heroImage: image(),
      firstLesson: z.string().optional(),
    }),
})

const wallpapersCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './content/wallpapers' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      image: image(),
      added: z.date().optional(),
      created: z.date().optional(),
      service: z.string().optional(),
      model: z.string().optional(),
      prompt: z.string().optional(),
      sourceUrl: z.url().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      favorite: z.boolean().optional(),
    }),
})

const projectsCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      order: z.number(),
      repo: z.string(),
      docs: docsSchema.optional(),
      areas: z.array(reference('areas')).optional(),
      heroImage: image(),
      cta: z
        .object({
          label: z.string(),
          url: z.string(),
        })
        .optional(),
    }),
})

const projectDocsCollection = defineCollection({
  loader: projectDocsLoader(),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    order: z.number(),
  }),
})

const appearancesCollection = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './content/appearances' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      publisher: z.string(),
      format: z.enum([
        'podcast',
        'article',
        'interview',
        'video',
        'conference',
      ]),
      url: z.url(),
      pubDate: z.date(),
      areas: z.array(reference('areas')).optional(),
      projects: z.array(reference('projects')).optional(),
      heroImage: image(),
    }),
})

export const collections = {
  appearances: appearancesCollection,
  areas: areasCollection,
  posts: postsCollection,
  projectDocs: projectDocsCollection,
  projects: projectsCollection,
  guides: guidesCollection,
  uses: usesCollection,
  wallpapers: wallpapersCollection,
}
