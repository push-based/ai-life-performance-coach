import { z } from 'zod';
import { defineTool, type ToolDef } from '../tool-types.js';
import type { Vault } from '@ai-coach/vault-application';
import { json } from '../shared/json.js';
import {
  EXECUTE,
  READ_ONLY,
  VERSIONS,
  WRITES_IDEMPOTENT,
  writeOutcome,
} from '../shared/schemas.js';

export function writeStructureTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'write_structure',
    description:
      "Write a structure note (ADR-KI-0068 Group step, ADR-KI-0070): the learner's own groups of concept notes and which group builds on which, for a book or for a topic, at 3.Resources/Concepts/Structures/<book or topic>.md. Give book or topic, never both. A book's structure places every concept that quotes the book, and a concept quoting several books belongs to each. A topic is a subject the learner reads several books on, such as ADHD: it lists any concept notes the learner puts in it, from any book or none, with no completeness rule, and a concept is in at most one topic. Refuses fewer than 2 or more than 7 groups, an empty group, a concept in two groups, an edge naming a group that does not exist, a cycle (builds on is a layering), a topic named like a book, and a path that is the other kind's structure note. Warns when a group is named word for word after a heading of a book it covers. Sets the entry in each concept note's groups: (book or topic → group), and topic: for a topic, and climb.group; a concept dropped from a rewritten topic loses both. The groups are the learner's: never propose a structure. Preview, then execute: true with the preview's versions.",
    annotations: WRITES_IDEMPOTENT,
    schema: {
      book: z
        .string()
        .optional()
        .describe(
          "The book's title, as its chapters' book frontmatter or its index give it",
        ),
      topic: z
        .string()
        .optional()
        .describe('A subject the learner reads several books on, e.g. ADHD'),
      groups: z.array(
        z.object({
          name: z.string(),
          concepts: z
            .array(z.string())
            .describe('Concept notes by path or title'),
        }),
      ),
      builds_on: z
        .array(z.object({ from: z.string(), to: z.string() }))
        .optional()
        .describe('from builds on to, by group name'),
      execute: EXECUTE,
      versions: VERSIONS,
    },
    handler: async (args) =>
      writeOutcome(
        'write_structure',
        await vault.writeStructure(
          {
            book: args.book,
            topic: args.topic,
            groups: args.groups,
            builds_on: args.builds_on,
          },
          args.execute === true,
          args.versions,
        ),
      ),
  });
}

export function listTopicsTool(vault: Vault): ToolDef {
  return defineTool({
    name: 'list_topics',
    description:
      'Every topic (ADR-KI-0070): a subject the learner reads several books on, with its structure note, the concept notes it lists, and the books those concepts quote.',
    annotations: READ_ONLY,
    schema: {},
    handler: async () => json(await vault.listTopics()),
  });
}
