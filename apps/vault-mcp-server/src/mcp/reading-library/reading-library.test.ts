import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { composeVault } from '../../compose.js';
import { createVaultServer } from '../server.js';

let dir: string;
let client: Client;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'vault-mcp-reading-'));
  const vault = composeVault(dir);
  const server = createVaultServer({
    vault,
    pkg: { name: 'ai-coach', version: '0.0.0' },
    profile: 'reading-area',
  });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  client = new Client({ name: 'reading-test', version: '0.0.0' });
  await client.connect(clientSide);
});

afterEach(async () => {
  await client.close();
  rmSync(dir, { recursive: true, force: true });
});

async function call(name: string, args: Record<string, unknown> = {}) {
  const res = await client.callTool({ name, arguments: args });
  const text = (res.content as { type: string; text: string }[])[0]?.text ?? '';
  if (res.isError) throw new Error(text);
  return JSON.parse(text);
}

describe('reading-area MCP tools', () => {
  it('previews, writes, and lists reading library items and profile', async () => {
    const profilePreview = await call('upsert_area_profile', {
      area: 'Reading',
      focus_horizon: '2026',
      priorities: ['Distributed Systems', 'Sci-Fi'],
    });
    expect(profilePreview.executed).toBe(false);
    const profileSaved = await call('upsert_area_profile', {
      area: 'Reading',
      focus_horizon: '2026',
      priorities: ['Distributed Systems', 'Sci-Fi'],
      execute: true,
      versions: profilePreview.versions,
    });
    expect(profileSaved.executed).toBe(true);

    const profile = await call('get_area_profile', { area: 'Reading' });
    expect(profile.area).toBe('Reading');

    const preview = await call('upsert_reading', {
      title: 'Dune',
      author: 'Frank Herbert',
      track: 'fun',
      format: 'book',
      status: 'reading',
      categories: ['Sci-Fi'],
      target_year: 2026,
      current_page: 200,
      total_pages: 600,
      body: 'Classic desert ecology and politics.',
    });
    expect(preview.executed).toBe(false);
    expect(preview.path).toBe('2.Areas/Reading/Library/Dune.md');

    const saved = await call('upsert_reading', {
      title: 'Dune',
      author: 'Frank Herbert',
      track: 'fun',
      format: 'book',
      status: 'reading',
      categories: ['Sci-Fi'],
      target_year: 2026,
      current_page: 200,
      total_pages: 600,
      body: 'Classic desert ecology and politics.',
      execute: true,
      versions: preview.versions,
    });
    expect(saved.executed).toBe(true);

    const listed = await call('list_reading', { track: 'fun' });
    expect(listed).toHaveLength(1);
    expect(listed[0].title).toBe('Dune');
    expect(listed[0].progressPercent).toBe(33);
    expect(listed[0].version).toHaveLength(12);
  });

  it('previews and executes import_reading and returns reading_analytics', async () => {
    const preview = await call('import_reading', {
      format: 'json',
      records: [
        {
          title: 'Solaris',
          author: 'Stanisław Lem',
          shelf: 'Przeczytane',
          categories: ['fantastyka'],
          rating: 9,
          ratingScale: 10,
          totalPages: 240,
          finishedYear: 2025,
        },
        {
          title: 'Clean Architecture',
          author: 'Robert C. Martin',
          shelf: 'Teraz czytam',
          categories: ['software'],
          currentPage: 100,
          totalPages: 432,
          targetYear: 2026,
        },
      ],
    });
    expect(preview.executed).toBe(false);
    expect(preview.toCreate).toHaveLength(2);

    const applied = await call('import_reading', {
      format: 'json',
      records: [
        {
          title: 'Solaris',
          author: 'Stanisław Lem',
          shelf: 'Przeczytane',
          categories: ['fantastyka'],
          rating: 9,
          ratingScale: 10,
          totalPages: 240,
          finishedYear: 2025,
        },
        {
          title: 'Clean Architecture',
          author: 'Robert C. Martin',
          shelf: 'Teraz czytam',
          categories: ['software'],
          currentPage: 100,
          totalPages: 432,
          targetYear: 2026,
        },
      ],
      execute: true,
      versions: preview.versions,
    });
    expect(applied.executed).toBe(true);

    const reimport = await call('import_reading', {
      format: 'json',
      records: [
        {
          title: 'Solaris',
          author: 'Stanisław Lem',
          shelf: 'Przeczytane',
        },
      ],
    });
    expect(reimport.toCreate).toHaveLength(0);
    expect(reimport.skippedDuplicates).toHaveLength(1);

    const analytics = await call('reading_analytics', { year: 2025 });
    expect(analytics.overall.finishedCount).toBe(1);
    expect(analytics.overall.pagesFinished).toBe(240);
    expect(analytics.overall.pagesInProgress).toBe(100);
    expect(analytics.selectedYear.year).toBe(2025);
    expect(analytics.selectedYear.finishedCount).toBe(1);
  });
});
