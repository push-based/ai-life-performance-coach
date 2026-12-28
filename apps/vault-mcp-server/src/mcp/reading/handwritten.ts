import { z } from 'zod';
import type { Vault } from '@ai-coach/vault-application';
import { defineTool, type ToolDef } from '../tool-types.js';
import { fail, json } from '../shared/json.js';
import {
  DAY,
  executeFlag,
  READ_ONLY,
  WRITES,
  writeOutcome,
} from '../shared/schemas.js';

export function listInboxImagesTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'list_inbox_images',
    description:
      'List unprocessed handwritten note files (.png, .jpg, .jpeg, .webp, .pdf) in 0.Inbox/ with their vault-relative path, filename, MIME type, size in bytes, and pageCount for PDFs.',
    annotations: READ_ONLY,
    schema: {},
    handler: async () => json(await vault.listInboxImages()),
  });
}

export function readInboxImageTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'read_inbox_image',
    description:
      'Read one unprocessed handwritten note image (.png, .jpg, .jpeg, .webp, up to 10 MiB) or one rasterized page of a scanned handwritten PDF (.pdf, up to 25 MiB) from 0.Inbox/ and return its metadata and multimodal image content so an agent can transcribe the handwriting without touching the filesystem directly. Enforces a 10 MiB per-image MCP cap.',
    annotations: READ_ONLY,
    schema: {
      path: z
        .string()
        .min(1)
        .describe(
          'Vault-relative path inside 0.Inbox/, e.g. 0.Inbox/page1.jpg or 0.Inbox/scan.pdf',
        ),
      page: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe(
          '1-based page number to rasterize when reading a .pdf file (defaults to 1)',
        ),
    },
    handler: async (args) => {
      const result = await vault.readInboxImage(args.path, {
        page: args.page,
      });
      if (!result.ok) return fail(result.error);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                path: result.path,
                mimeType: result.mimeType,
                ...(result.sourceMimeType
                  ? { sourceMimeType: result.sourceMimeType }
                  : {}),
                ...(result.page !== undefined ? { page: result.page } : {}),
                ...(result.pageCount !== undefined
                  ? { pageCount: result.pageCount }
                  : {}),
                sizeBytes: result.sizeBytes,
              },
              null,
              2,
            ),
          },
          {
            type: 'image',
            data: Buffer.from(result.bytes).toString('base64'),
            mimeType: result.mimeType,
          },
        ],
      };
    },
  });
}

export function archiveHandwrittenNoteTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'archive_handwritten_note',
    description:
      'Archive one or more handwritten daily note photos or scanned PDFs from 0.Inbox/ into 3.Resources/0.Raw/Handwritten/YYYY-MM-DD/ in page order (p1.<ext>, p2.<ext>, ...; PDF pages rasterize into ordered .png files) alongside a companion note.md containing date frontmatter, transcription, page embeds, and links to distilled notes. Previews by default; pass execute: true to move images, rasterize/remove PDFs, and write note.md.',
    annotations: WRITES,
    schema: {
      date: DAY.describe('Calendar date of the daily note (YYYY-MM-DD)'),
      pages: z
        .array(z.string().min(1))
        .min(1)
        .describe(
          'Ordered list of 0.Inbox/ image or PDF paths belonging to this daily note',
        ),
      transcription: z
        .string()
        .min(1)
        .describe('Full transcription of the handwritten note pages'),
      distilled: z
        .array(z.string().min(1))
        .optional()
        .describe(
          'Optional vault-relative Markdown paths of distilled notes (existing or planned) to link from note.md',
        ),
      execute: executeFlag(
        'Archive pages and write companion note.md (default: preview only)',
      ),
    },
    handler: async (args) =>
      writeOutcome(
        'archive_handwritten_note',
        await vault.archiveHandwrittenNote(
          {
            date: args.date,
            pages: args.pages,
            transcription: args.transcription,
            distilled: args.distilled,
          },
          args.execute === true,
        ),
      ),
  });
}
