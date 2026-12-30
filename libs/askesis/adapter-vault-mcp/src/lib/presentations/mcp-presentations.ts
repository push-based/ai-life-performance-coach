import { z } from 'zod';
import { VaultClient, type VaultClientOptions } from '../client/index.js';

export const PresentationSlideExportSchema = z.object({
  path: z.string(),
  title: z.string(),
  order: z.number().nullable(),
  phase: z.string().nullable(),
  status: z.enum(['idea', 'prompted', 'ready']),
  slideType: z.string().nullable(),
  hasPersonalNote: z.boolean(),
  personalNote: z.string(),
  speakerNotes: z.string(),
  slidePrompt: z.string(),
  fromConcepts: z.array(z.string()),
  fromNotes: z.array(z.string()),
  sourceConcepts: z.array(z.string()),
  sourceRawNotes: z.array(z.string()),
});

export const PresentationExportSchema = z.object({
  presentation: z.object({
    path: z.string(),
    title: z.string(),
    status: z.enum(['draft', 'published']),
    folder: z.string(),
    url: z.string().nullable(),
    repoPath: z.string().nullable(),
    publishedOn: z.string().nullable(),
    sourceConcepts: z.array(z.string()),
    sourceRawNotes: z.array(z.string()),
  }),
  slides: z.array(PresentationSlideExportSchema),
  bundleMarkdown: z.string(),
});

export type PresentationSlidesExport = z.infer<typeof PresentationExportSchema>;

export async function exportPresentationSlidesViaMcp(
  options: VaultClientOptions,
  presentation: string,
): Promise<PresentationSlidesExport> {
  const client = await VaultClient.connect({
    ...options,
    profile: 'writing',
  });
  try {
    return await client.call(
      'export_presentation_slides',
      { presentation },
      PresentationExportSchema,
    );
  } finally {
    await client.close();
  }
}
