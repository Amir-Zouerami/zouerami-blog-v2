import { z } from 'zod';
import type { Sized } from './img';

export const LangSchema = z.enum(['en', 'fa']);
export type Lang = z.infer<typeof LangSchema>;

export const SlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'invalid slug');
export const StatusSchema = z.enum(['draft', 'published']);

/** A row of the `posts` collection as PocketBase returns it. */
export const PostRecordSchema = z.object({
  id: z.string(),
  slug: SlugSchema,
  cover: z.string(),
  /** Smaller copies of the cover, for cards. */
  cover_sizes: z.array(z.string()).default([]),
  /** JPEG social preview made from the cover at upload. */
  og_image: z.string().default(''),
  date: z.string(),
  status: StatusSchema,
  tags: z.array(z.string()),
  images: z.array(z.string()),
  views: z.number().default(0),
  featured: z.boolean().default(false),
});
export type PostRecord = z.infer<typeof PostRecordSchema>;

/** A row of the `post_translations` collection. */
export const PostTranslationRecordSchema = z.object({
  id: z.string(),
  post: z.string(),
  lang: LangSchema,
  title: z.string(),
  summary: z.string(),
  body_md: z.string(),
});
export type PostTranslationRecord = z.infer<typeof PostTranslationRecordSchema>;

/** Translation row without the (potentially huge) body — what list queries fetch. */
export const PostTranslationListSchema = PostTranslationRecordSchema.omit({ body_md: true });
export type PostTranslationListItem = z.infer<typeof PostTranslationListSchema>;

export type PostSummary = {
  /** The post's id (what the back office's layouts refer to). */
  id: string;
  slug: string;
  /** Marked in the back office to appear in the blog page's featured collage. */
  featured: boolean;
  date: string;
  tags: string[];
  /** Languages this post exists in, in display-priority order (en before fa). */
  langs: Lang[];
  /** Language of `title`/`summary`: the primary (first) existing translation. */
  titleLang: Lang;
  title: string;
  summary: string;
  cover: string | null;
  /** Smaller copies of the cover, when it was saved with them. */
  coverSizes?: Sized[];
};

export type Post = PostSummary & {
  /** The language of `bodyMd` / `title`. */
  lang: Lang;
  /** True when `lang` is not the language that was asked for (only offered via `fallback`). */
  fellBack: boolean;
  bodyMd: string;
  images: string[];
  /** Every stored picture `img:` may name: the cover and the uploads. */
  files: string[];
  views: number;
  /** Id of the post record (file URLs, counters). */
  id: string;
  /** True when served through a draft preview token. */
  preview: boolean;
  /** Social preview picture, when the back office saved one. */
  ogImage?: string;
};

export const ProjectRecordSchema = z.object({
  id: z.string(),
  slug: SlugSchema,
  name: z.string(),
  cover: z.string(),
  /** Smaller copies of the cover, for cards. */
  cover_sizes: z.array(z.string()).default([]),
  images: z.array(z.string()).default([]),
  year: z.number(),
  category: z.string(),
  stack: z.array(z.string()),
  link_live: z.string(),
  link_repo: z.string(),
  metric_value: z.number(),
  metric_icon: z.string().default(''),
  sort: z.number(),
  status: StatusSchema,
});
export type ProjectRecord = z.infer<typeof ProjectRecordSchema>;

export const ProjectTranslationRecordSchema = z.object({
  id: z.string(),
  project: z.string(),
  lang: LangSchema,
  blurb: z.string(),
  body_md: z.string(),
  metric_label: z.string(),
});
export type ProjectTranslationRecord = z.infer<typeof ProjectTranslationRecordSchema>;

export type ProjectSummary = {
  slug: string;
  name: string;
  year: number;
  category: string;
  stack: string[];
  blurb: string;
  metricValue: number;
  metricLabel: string;
  /** a name from lib/metricIcons.ts, or '' */
  metricIcon: string;
  linkLive: string;
  linkRepo: string;
  langs: Lang[];
  /** URL of the uploaded cover, or null: then the generated artwork is drawn. */
  cover: string | null;
  /** Smaller copies of the cover, when it was saved with them. */
  coverSizes?: Sized[];
};
export type Project = ProjectSummary & {
  lang: Lang;
  bodyMd: string;
  /** Every stored picture `img:` may name: the cover and the uploads. */
  files: string[];
  /** Id of the project record (file URLs). */
  id: string;
  /** True when served through a draft preview token. */
  preview: boolean;
};
