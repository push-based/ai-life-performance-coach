import { scanVault, loadTree, snapshot, createVault } from '../fixtures.js';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  harvestWorkstream,
  resetChecklist,
  workstreamPrefix,
} from '@ai-coach/vault-application';
import { buildVaultGraph, planning } from '@ai-coach/vault-domain';

let dir: string;

function put(rel: string, content: string): void {
  const abs = join(dir, rel);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, content);
}
const read = (rel: string) => readFileSync(join(dir, rel), 'utf-8');
const WS = '1.Projects/Expo2026/Workstreams';

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'harvest-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function seed(): void {
  put(
    '1.Projects/Expo2026/Expo2026.md',
    '---\nstatus: in-progress\n---\n# Expo2026\n',
  );
  put(
    `${WS}/Workshops.md`,
    [
      '---',
      'status: done',
      '---',
      '# Workshops',
      '',
      '## Slots',
      '',
      '- [x] All slots taken #M ✅ 2026-10-20 ^slots',
      '',
      '## Onboarding',
      '',
      '- [x] Found ⏫ ✅ 2026-10-01',
      '- [x] Announced on social media #S ✅ 2026-10-02',
      '- [ ] Moved to Discord #slipped/2026-W44 ⏳ 2026-11-02',
      '  - [x] Sent the invite',
      '',
    ].join('\n'),
  );
  put(
    `${WS}/Marketing/tasks.md`,
    '---\nstatus: in-progress\n---\n# Marketing\n',
  );
  put(
    `${WS}/Marketing/Items.md`,
    '## Posters\n\n- [x] Workshops people\n- [x] Schedule\n- [x] Panels\n',
  );
  put(`${WS}/Marketing/Poster.jpeg`, 'jpeg');
  put(`${WS}/Marketing/Badge/Facilitator.jpeg`, 'badge');
}

describe('resetChecklist', () => {
  it('unticks and strips dates, priority, slips and block ids, keeping size and nesting', () => {
    expect(
      resetChecklist(
        '- [x] Found ⏫ ✅ 2026-10-01\n- [ ] Moved #M #slipped/2026-W44 ⏳ 2026-11-02 ^m\n  - [x] Sent\nPlain line',
      ),
    ).toBe('- [ ] Found\n- [ ] Moved #M\n  - [ ] Sent\nPlain line');
  });
});

describe('workstreamPrefix', () => {
  it('strips trailing dates and transliterates non-ASCII letters', () => {
    expect(workstreamPrefix('Bielsko-Biała 2026-12-03')).toBe('bielsko-biala');
    expect(workstreamPrefix('Wrocław 2026-12-10')).toBe('wroclaw');
    expect(workstreamPrefix('Marketing')).toBe('marketing');
  });
});

describe('harvest_workstream', () => {
  it('lists candidates: notes, sections with three or more checkboxes, and files', async () => {
    seed();
    put(`${WS}/Marketing/tasks.md`, '---\nstatus: done\n---\n# Marketing\n');
    const plan = harvestWorkstream(
      ...(await snapshot(dir)),
      'Expo2026',
      'Marketing',
      undefined,
      '2026-11-30',
    );
    expect(plan.errors).toEqual([]);
    expect(plan.candidates).toEqual([
      {
        kind: 'note',
        path: `${WS}/Marketing/Items.md`,
        title: 'Items',
        tasks: 3,
      },
      {
        kind: 'checklist',
        path: `${WS}/Marketing/Items.md`,
        section: 'Posters',
        items: 3,
      },
      {
        kind: 'note',
        path: `${WS}/Marketing/tasks.md`,
        title: 'Marketing',
        tasks: 0,
      },
      { kind: 'file', path: `${WS}/Marketing/Badge/Facilitator.jpeg` },
      { kind: 'file', path: `${WS}/Marketing/Poster.jpeg` },
    ]);
  });

  it('refuses a workstream that is not done, or not there', async () => {
    seed();
    const [tree, notes] = await snapshot(dir);
    expect(
      harvestWorkstream(
        tree,
        notes,
        'Expo2026',
        'Marketing',
        undefined,
        '2026-11-30',
      ).errors,
    ).toEqual([
      'Marketing is in-progress: set its status to finished first, then harvest it',
    ]);
    expect(
      harvestWorkstream(
        tree,
        notes,
        'Expo2026',
        'Catering',
        undefined,
        '2026-11-30',
      ).errors[0],
    ).toMatch(/no workstream Catering .* it has Marketing, Workshops/);
    expect(
      harvestWorkstream(tree, notes, 'Nope', 'x', undefined, '2026-11-30')
        .errors,
    ).toEqual(['no project Nope in 1.Projects']);
  });

  it('writes a named packet folder from a single-note workstream, linking project and workstream', async () => {
    seed();
    const vault = createVault(dir, { now: () => new Date(2026, 10, 30, 12) });
    const r = await vault.harvestWorkstream(
      'Expo2026',
      'Workshops',
      {
        name: 'Workshop Onboarding',
        description: 'Run it for every speaker once their slot is confirmed.',
        tasks: {
          from: [`${WS}/Workshops.md#Onboarding`],
        },
      },
      true,
    );
    expect(r.errors).toEqual([]);
    expect(r.executed).toBe(true);
    const frontNote =
      '1.Projects/Expo2026/Intermediate Packets/Workshop Onboarding/Workshop Onboarding.md';
    const tasksNote =
      '1.Projects/Expo2026/Intermediate Packets/Workshop Onboarding/tasks.md';
    expect(read(frontNote)).toContain('workstream: "[[Workshops]]"');
    expect(read(frontNote)).toContain('From [[Expo2026]] → [[Workshops]].');
    expect(read(frontNote)).toContain(
      'Run it for every speaker once their slot is confirmed.',
    );
    expect(read(tasksNote)).toBe(
      [
        '---',
        'type: intermediate-packet',
        'project: "[[Expo2026]]"',
        'workstream: "[[Workshops]]"',
        'harvested: 2026-11-30',
        '---',
        '# Workshop Onboarding — Tasks',
        '',
        '## Onboarding',
        '',
        '- [ ] Found',
        '- [ ] Announced on social media #S',
        '- [ ] Moved to Discord',
        '  - [ ] Sent the invite',
        '',
      ].join('\n'),
    );

    expect(read(`${WS}/Workshops.md`)).toContain(
      '- [x] Found ⏫ ✅ 2026-10-01',
    );
    expect(read(`${WS}/Workshops.md`)).toContain('status: migrated');
    const edges = buildVaultGraph(await scanVault(dir))
      .edges.filter((e) => e.source === frontNote)
      .map((e) => e.target);
    expect(edges).toContain('1.Projects/Expo2026/Expo2026.md');
    expect(edges).toContain(`${WS}/Workshops.md`);
    expect(edges).toContain(tasksNote);
  });

  it('previews the whole folder, prefixes copied files, and refuses an existing folder', async () => {
    seed();
    put(`${WS}/Marketing/tasks.md`, '---\nstatus: done\n---\n# Marketing\n');
    const vault = createVault(dir);
    const input = {
      name: 'Poster Kit',
      description: 'Reusable poster design and checklist.',
      tasks: { from: [`${WS}/Marketing/Items.md#Posters`] },
      files: { banners: [`${WS}/Marketing/Poster.jpeg`] },
    };
    const preview = await vault.harvestWorkstream(
      'Expo2026',
      'Marketing',
      input,
      false,
    );
    expect(preview.copies).toEqual([
      {
        from: `${WS}/Marketing/Poster.jpeg`,
        to: '1.Projects/Expo2026/Intermediate Packets/Poster Kit/banners/marketing-Poster.jpeg',
      },
    ]);
    expect(
      preview.contents[
        '1.Projects/Expo2026/Intermediate Packets/Poster Kit/Poster Kit.md'
      ],
    ).toContain('![[marketing-Poster.jpeg]]');
    expect(
      existsSync(join(dir, '1.Projects/Expo2026/Intermediate Packets')),
    ).toBe(false);
    expect(
      (await vault.harvestWorkstream('Expo2026', 'Marketing', input, true))
        .executed,
    ).toBe(true);
    expect(
      read(
        '1.Projects/Expo2026/Intermediate Packets/Poster Kit/banners/marketing-Poster.jpeg',
      ),
    ).toBe('jpeg');
    expect(read(`${WS}/Marketing/Poster.jpeg`)).toBe('jpeg');

    put(
      `${WS}/Marketing/tasks.md`,
      '---\nstatus: finished\n---\n# Marketing\n',
    );
    const again = await vault.harvestWorkstream(
      'Expo2026',
      'Marketing',
      input,
      true,
    );
    expect(again.executed).toBe(false);
    expect(again.collisions).toContain(
      '1.Projects/Expo2026/Intermediate Packets/Poster Kit',
    );
  });

  it('refuses sources outside the workstream, missing sections, and missing description', async () => {
    seed();
    const r = harvestWorkstream(
      ...(await snapshot(dir)),
      'Expo2026',
      'Workshops',
      {
        name: 'Bad',
        description: 'Test errors.',
        tasks: {
          from: [`${WS}/Marketing/Items.md`, `${WS}/Workshops.md#Catering`],
        },
        files: {
          banners: [`${WS}/Marketing/Poster.jpeg`],
        },
      },
      '2026-11-30',
    );
    expect(r.errors).toEqual([
      `packet "Bad": ${WS}/Marketing/Poster.jpeg is not in the workstream Workshops`,
      `packet "Bad": ${WS}/Marketing/Items.md is not in the workstream Workshops`,
      `packet "Bad": no section "Catering" in ${WS}/Workshops.md`,
    ]);

    const noDesc = harvestWorkstream(
      ...(await snapshot(dir)),
      'Expo2026',
      'Workshops',
      { name: 'Empty', description: '   ' },
      '2026-11-30',
    );
    expect(noDesc.errors).toEqual([
      'packet "Empty": provide a description of what it is for and when to reuse it',
    ]);
  });

  it('harvests the Bielsko-Biała meetup workstream into a self-explaining Meetup folder without manual edits', async () => {
    const project = 'meet.js Summit 2027';
    const wsName = 'Bielsko-Biała 2026-12-03';
    const wsDir = `1.Projects/${project}/Completed/${wsName}`;
    put(
      `1.Projects/${project}/${project}.md`,
      `---\nstatus: in-progress\n---\n# ${project}\n`,
    );
    put(
      `${wsDir}/tasks.md`,
      [
        '---',
        'status: finished',
        'kind: milestone',
        '---',
        `# ${wsName}`,
        '',
        '## Promo',
        '',
        '- [x] Publish [[posts#Event announcement|posts]] #S ✅ 2026-11-20',
        '- [x] Share banner ![[banners/event.png]] #S ✅ 2026-11-21',
        '- [x] Share speaker lineup ![[all-speakers.png]] #S ✅ 2026-11-25',
        '',
      ].join('\n'),
    );
    put(
      `${wsDir}/posts.md`,
      [
        '# Posts',
        '',
        '## Event announcement',
        '',
        'Join us at the next meet.js meetup!',
        '',
      ].join('\n'),
    );
    put(`${wsDir}/banners/event.png`, 'event-banner');
    put(`${wsDir}/banners/all-speakers.png`, 'speakers-banner');
    put(`${wsDir}/photos/crowd.jpg`, 'crowd-photo');
    put(`${wsDir}/photos/speaker-1.jpg`, 'speaker-photo');

    const vault = createVault(dir, { now: () => new Date(2026, 11, 13, 12) });
    const r = await vault.harvestWorkstream(
      project,
      wsName,
      {
        name: 'Meetup',
        description:
          'Reusable playbook for running a local meet.js meetup from announcement to recap.',
        reuseSteps: [
          'Copy tasks.md into the new meetup workstream.',
          'Generate banners with the assets generator and adapt posts.md.',
        ],
        timeline: [
          { when: 'T-2 weeks', what: 'Announce meetup and open registration' },
          {
            when: 'T-1 week',
            what: 'Collect speaker photos and start LinkedIn campaign',
          },
          {
            when: 'Day of',
            what: 'Take one fast photo for the meetup-is-ongoing post',
          },
          {
            when: 'T+1 day',
            what: 'Publish full recap with organizer, crowd and speaker photos',
          },
        ],
        assets: [
          {
            name: 'Banners',
            how: 'Use https://meetjs.pl/organizers for a normal meetup, or run https://github.com/meetjspl/assets-generator locally when adding a new generator feature.',
          },
        ],
        tasks: {
          from: [`${wsDir}/tasks.md`],
          lessons: [
            'Collect speaker photos at least one week before the event to start the LinkedIn campaign',
            'Take one fast photo on the day for the "meetup is ongoing" post',
            'Post a full recap with organizer, crowd and all-speaker photos',
          ],
        },
        posts: {
          from: [`${wsDir}/posts.md`],
        },
        files: {
          banners: [
            `${wsDir}/banners/event.png`,
            `${wsDir}/banners/all-speakers.png`,
          ],
          eventPhotos: [`${wsDir}/photos/crowd.jpg`],
          speakerPhotos: [`${wsDir}/photos/speaker-1.jpg`],
        },
      },
      true,
    );

    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.collisions).toEqual([]);
    expect(r.executed).toBe(true);

    const base = `1.Projects/${project}/Intermediate Packets/Meetup`;
    const front = read(`${base}/Meetup.md`);
    expect(front).toContain(
      `workstream: "[[Completed/${wsName}/tasks|${wsName}]]"`,
    );
    expect(front).toContain(
      `From [[${project}]] → [[Completed/${wsName}/tasks|${wsName}]].`,
    );
    expect(front).toContain('## How to reuse');
    expect(front).toContain('## Timeline');
    expect(front).toContain('## How assets were made');
    expect(front).toContain('https://meetjs.pl/organizers');
    expect(front).toContain('## Contents');
    expect(front).toContain('`banners/`');
    expect(front).toContain('`photos/event/`');
    expect(front).toContain('`photos/speakers/`');
    expect(front).toContain('![[bielsko-biala-event.png]]');
    expect(front).toContain('![[bielsko-biala-all-speakers.png]]');

    const packetTasks = read(`${base}/tasks.md`);
    expect(packetTasks).toContain('# Meetup — Tasks');
    expect(packetTasks).not.toContain(`# ${wsName}`);
    expect(packetTasks).toContain(
      '- [ ] Publish [[Meetup/posts#Event announcement|posts]] #S',
    );
    expect(packetTasks).toContain('![[bielsko-biala-event.png]]');
    expect(packetTasks).toContain('![[bielsko-biala-all-speakers.png]]');
    expect(packetTasks).toContain('## Lessons for next time');
    expect(packetTasks).toContain(
      '- [ ] Collect speaker photos at least one week before the event to start the LinkedIn campaign',
    );

    const packetPosts = read(`${base}/posts.md`);
    expect(packetPosts).toContain('# Meetup — Posts');
    expect(packetPosts).not.toMatch(/\n# Posts\n/);
    expect(packetPosts).toContain('## Event announcement');

    expect(read(`${base}/banners/bielsko-biala-event.png`)).toBe(
      'event-banner',
    );
    expect(read(`${base}/banners/bielsko-biala-all-speakers.png`)).toBe(
      'speakers-banner',
    );
    expect(read(`${base}/photos/event/bielsko-biala-crowd.jpg`)).toBe(
      'crowd-photo',
    );
    expect(read(`${base}/photos/speakers/bielsko-biala-speaker-1.jpg`)).toBe(
      'speaker-photo',
    );

    const updatedSource = read(`${wsDir}/tasks.md`);
    expect(updatedSource).toContain('status: migrated');
    expect(updatedSource).toContain(
      `[[${wsName}/posts#Event announcement|posts]]`,
    );

    const graph = buildVaultGraph(await scanVault(dir));
    expect(
      graph.unresolved.filter(
        (u) =>
          (u.source.startsWith(base) || u.source === `${wsDir}/tasks.md`) &&
          !u.target.endsWith('.png'),
      ),
    ).toEqual([]);
  });

  it('updates an existing Intermediate Packet when closing a workstream created from it, adding lessons/files and removing obsolete items', async () => {
    const project = 'meet.js Summit 2027';
    const ws1 = 'Bielsko-Biała 2026-12-03';
    const ws2 = 'Wrocław 2026-12-10';
    const ws1Dir = `1.Projects/${project}/Completed/${ws1}`;
    const ws2Dir = `1.Projects/${project}/Completed/${ws2}`;
    put(
      `1.Projects/${project}/${project}.md`,
      `---\nstatus: in-progress\n---\n# ${project}\n`,
    );
    put(
      `${ws1Dir}/tasks.md`,
      `---\nstatus: finished\n---\n# ${ws1}\n\n## Promo\n\n- [x] Print paper flyers #S ✅ 2026-11-20\n- [x] Share ![[banners/all-speakers.png]] #S ✅ 2026-11-21\n`,
    );
    put(`${ws1Dir}/posts.md`, '# Posts\n\n## Draft\n\nOld announcement.\n');
    put(`${ws1Dir}/banners/all-speakers.png`, 'old-banner');

    const vault = createVault(dir, { now: () => new Date(2026, 11, 13, 12) });
    await vault.harvestWorkstream(
      project,
      ws1,
      {
        name: 'Meetup',
        description: 'Meetup playbook.',
        reuseSteps: ['Copy tasks.md into the new meetup workstream.'],
        timeline: [{ when: 'T-2 weeks', what: 'Announce meetup' }],
        assets: [{ name: 'Banners', how: 'Use meetjs.pl/organizers.' }],
        tasks: {
          from: [`${ws1Dir}/tasks.md`],
          lessons: ['Collect speaker photos one week before'],
        },
        posts: { from: [`${ws1Dir}/posts.md`] },
        files: { banners: [`${ws1Dir}/banners/all-speakers.png`] },
      },
      true,
    );

    put(
      `${ws2Dir}/tasks.md`,
      `---\nstatus: finished\n---\n# ${ws2}\n\n## Venue\n\n- [x] Test projector HDMI adapter #S ✅ 2026-12-10\n`,
    );
    put(`${ws2Dir}/banners/event.png`, 'wroclaw-banner');

    const listed = await vault.harvestWorkstream(
      project,
      ws2,
      undefined,
      false,
    );
    expect(listed.existingPackets).toEqual(['Meetup']);

    const updateInput = {
      mode: 'update' as const,
      name: 'Meetup',
      reuseSteps: ['Check venue AV adapters a day before.'],
      timeline: [{ when: 'T-1 day', what: 'Confirm HDMI and mic with venue' }],
      assets: [
        { name: 'Photos', how: 'Export 1600px JPEGs for LinkedIn recap.' },
      ],
      tasks: {
        from: [`${ws2Dir}/tasks.md#Venue`],
        lessons: ['Bring a spare USB-C to HDMI dongle'],
        remove: ['Print paper flyers'],
      },
      files: { banners: [`${ws2Dir}/banners/event.png`] },
      removeFiles: ['banners/bielsko-biala-all-speakers.png'],
      removeNotes: ['posts.md'],
    };

    const preview = await vault.harvestWorkstream(
      project,
      ws2,
      updateInput,
      false,
    );
    expect(preview.errors).toEqual([]);
    expect(preview.collisions).toEqual([]);
    expect(preview.executed).toBe(false);
    expect(preview.deletes).toEqual([
      `1.Projects/${project}/Intermediate Packets/Meetup/banners/bielsko-biala-all-speakers.png`,
      `1.Projects/${project}/Intermediate Packets/Meetup/posts.md`,
    ]);
    expect(
      preview.contents[
        `1.Projects/${project}/Intermediate Packets/Meetup/Meetup.md`
      ],
    ).toContain(`Updated from [[Completed/${ws2}/tasks|${ws2}]] (2026-12-13).`);

    const applied = await vault.harvestWorkstream(
      project,
      ws2,
      updateInput,
      true,
    );
    expect(applied.errors).toEqual([]);
    expect(applied.executed).toBe(true);

    const base = `1.Projects/${project}/Intermediate Packets/Meetup`;
    const front = read(`${base}/Meetup.md`);
    expect(front).toContain('updated: 2026-12-13');
    expect(front).toContain(
      `Updated from [[Completed/${ws2}/tasks|${ws2}]] (2026-12-13).`,
    );
    expect(front).toContain('2. Check venue AV adapters a day before.');
    expect(front).toContain('| T-1 day | Confirm HDMI and mic with venue |');
    expect(front).toContain(
      '- **Photos**: Export 1600px JPEGs for LinkedIn recap.',
    );
    expect(front).toContain('![[wroclaw-event.png]]');
    expect(front).not.toContain('bielsko-biala-all-speakers.png');
    expect(front).not.toContain('posts.md');
    expect(front).toContain('| `banners/` | 1 banner example |');

    const packetTasks = read(`${base}/tasks.md`);
    expect(packetTasks).toContain('updated: 2026-12-13');
    expect(packetTasks).not.toContain('Print paper flyers');
    expect(packetTasks).not.toContain('bielsko-biala-all-speakers.png');
    expect(packetTasks).toContain('- [ ] Test projector HDMI adapter #S');
    expect(packetTasks).toContain(
      '- [ ] Collect speaker photos one week before',
    );
    expect(packetTasks).toContain('- [ ] Bring a spare USB-C to HDMI dongle');

    expect(
      existsSync(join(dir, `${base}/banners/bielsko-biala-all-speakers.png`)),
    ).toBe(false);
    expect(existsSync(join(dir, `${base}/posts.md`))).toBe(false);
    expect(read(`${base}/banners/wroclaw-event.png`)).toBe('wroclaw-banner');
    expect(read(`${ws2Dir}/tasks.md`)).toContain('status: migrated');
  });

  it('refuses invalid update mode operations (missing packet, deleting front note, missing remove target)', async () => {
    seed();
    const missing = harvestWorkstream(
      ...(await snapshot(dir)),
      'Expo2026',
      'Workshops',
      { mode: 'update', name: 'DoesNotExist' },
      '2026-11-30',
    );
    expect(missing.errors[0]).toMatch(/no existing Intermediate Packet folder/);

    put(
      '1.Projects/Expo2026/Intermediate Packets/Existing/Existing.md',
      '---\ntype: intermediate-packet\n---\n# Existing\n\nFrom [[Expo2026]] → [[Workshops]].\n',
    );
    put(
      '1.Projects/Expo2026/Intermediate Packets/Existing/tasks.md',
      '---\ntype: intermediate-packet\n---\n# Existing — Tasks\n\n- [ ] Keep me\n',
    );
    const bad = harvestWorkstream(
      ...(await snapshot(dir)),
      'Expo2026',
      'Workshops',
      {
        mode: 'update',
        name: 'Existing',
        tasks: { remove: ['Not present anywhere'] },
        removeNotes: ['Existing.md'],
        removeFiles: ['../escape.png'],
      },
      '2026-11-30',
    );
    expect(bad.errors).toEqual([
      'packet "Existing": ../escape.png is not inside 1.Projects/Expo2026/Intermediate Packets/Existing',
      'packet "Existing": cannot remove the front note 1.Projects/Expo2026/Intermediate Packets/Existing/Existing.md',
      'packet "Existing": "Not present anywhere" not found in tasks.md',
    ]);
  });
});

describe('harvest_workstream links', () => {
  it("links by path, and says so, when the project's name is also another note's", async () => {
    seed();
    put('0.Inbox/Expo2026.md', 'An idea.\n');
    const r = harvestWorkstream(
      ...(await snapshot(dir)),
      'Expo2026',
      'Workshops',
      { name: 'X', description: 'y' },
      '2026-11-30',
    );
    expect(r.warnings).toEqual([
      'Expo2026 names more than one note, so the packet links 1.Projects/Expo2026/Expo2026.md by path; that link breaks when the project is archived',
    ]);
    expect(
      r.writes['1.Projects/Expo2026/Intermediate Packets/X/X.md'],
    ).toContain(
      'From [[1.Projects/Expo2026/Expo2026|Expo2026]] → [[Workshops]].',
    );
  });

  it('links a folder workstream by Workstreams/<Name>/tasks with its name as alias in frontmatter and body', async () => {
    seed();
    put(`${WS}/Marketing/tasks.md`, '---\nstatus: done\n---\n# Marketing\n');
    put(
      `${WS}/Sponsors/tasks.md`,
      '---\nstatus: in-progress\n---\n# Sponsors\n',
    );
    const vault = createVault(dir, { now: () => new Date(2026, 10, 30, 12) });
    const r = await vault.harvestWorkstream(
      'Expo2026',
      'Marketing',
      {
        name: 'Poster checklist',
        description: 'Checklist for event posters.',
        tasks: { from: [`${WS}/Marketing/Items.md#Posters`] },
      },
      true,
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    const path =
      '1.Projects/Expo2026/Intermediate Packets/Poster checklist/Poster checklist.md';
    const content = read(path);
    expect(content).toContain(
      'workstream: "[[Workstreams/Marketing/tasks|Marketing]]"',
    );
    expect(content).toContain(
      'From [[Expo2026]] → [[Workstreams/Marketing/tasks|Marketing]].',
    );
    const graph = buildVaultGraph(await scanVault(dir));
    expect(graph.unresolved.filter((u) => u.source === path)).toEqual([]);
    expect(
      graph.edges.filter((e) => e.source === path).map((e) => e.target),
    ).toContain(`${WS}/Marketing/tasks.md`);
  });

  it('links a folder workstream by full path when another project shares its name', async () => {
    seed();
    put(`${WS}/Marketing/tasks.md`, '---\nstatus: done\n---\n# Marketing\n');
    put(
      '1.Projects/Alpha/Workstreams/Marketing/tasks.md',
      '---\nstatus: in-progress\n---\n# Marketing\n',
    );
    const r = harvestWorkstream(
      ...(await snapshot(dir)),
      'Expo2026',
      'Marketing',
      { name: 'Poster checklist', description: 'Reuse the poster template.' },
      '2026-11-30',
    );
    const written =
      r.writes[
        '1.Projects/Expo2026/Intermediate Packets/Poster checklist/Poster checklist.md'
      ];
    expect(r.warnings).toEqual([
      `Marketing names more than one note, so the packet links ${WS}/Marketing/tasks.md by path; that link breaks when the project is archived`,
    ]);
    expect(written).toContain(
      `workstream: "[[${WS}/Marketing/tasks|Marketing]]"`,
    );
    expect(written).toContain(
      `From [[Expo2026]] → [[${WS}/Marketing/tasks|Marketing]].`,
    );
  });
});

describe('archive_project with Intermediate Packets (Decision 13)', () => {
  it('moves the named packet folder whole to Resources before archiving, and links follow', async () => {
    seed();
    put(
      `${WS}/Marketing/tasks.md`,
      '---\nstatus: finished\n---\n# Marketing\n',
    );
    const vault = createVault(dir);
    await vault.harvestWorkstream(
      'Expo2026',
      'Marketing',
      {
        name: 'Promo Kit',
        description: 'Posters and promo checklist.',
        tasks: { from: [`${WS}/Marketing/Items.md#Posters`] },
        files: { banners: [`${WS}/Marketing/Poster.jpeg`] },
      },
      true,
    );
    const r = await vault.archiveProject('Expo2026', true);
    expect(r.actions.slice(0, 2)).toEqual([
      { op: 'create', to: '3.Resources/Intermediate Packets' },
      {
        op: 'move',
        from: '1.Projects/Expo2026/Intermediate Packets',
        to: '3.Resources/Intermediate Packets/Expo2026',
      },
    ]);
    expect(
      r.suggestions?.some((s) => s.path.includes('Intermediate Packets')),
    ).toBe(false);
    expect(
      existsSync(
        join(
          dir,
          '3.Resources/Intermediate Packets/Expo2026/Promo Kit/Promo Kit.md',
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dir,
          '3.Resources/Intermediate Packets/Expo2026/Promo Kit/tasks.md',
        ),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          dir,
          '3.Resources/Intermediate Packets/Expo2026/Promo Kit/banners/marketing-Poster.jpeg',
        ),
      ),
    ).toBe(true);
    expect(existsSync(join(dir, '4.Archive/Expo2026/Expo2026.md'))).toBe(true);

    const edges = buildVaultGraph(await scanVault(dir))
      .edges.filter((e) => e.source.endsWith('Promo Kit.md'))
      .map((e) => e.target);
    expect(edges).toContain('4.Archive/Expo2026/Expo2026.md');
    expect(edges).toContain(
      '4.Archive/Expo2026/Workstreams/Marketing/tasks.md',
    );
    const p = await vault.planning();
    expect(p.projects.find((x) => x.name === 'Expo2026')).toMatchObject({
      archived: true,
      folder: '4.Archive/Expo2026',
    });
  });
});

describe('harvest edge cases', () => {
  it('keeps emoji that are not Tasks signifiers when it resets a checklist', () => {
    expect(resetChecklist('- [x] 💡 idea 🔼 ✅ 2026-11-01')).toBe(
      '- [ ] 💡 idea',
    );
  });

  it("does not count a packet's checklist as the project's open work", async () => {
    put(
      '1.Projects/Expo2026/Expo2026.md',
      '---\nstatus: in-progress\n---\n# Expo2026\n',
    );
    put(
      '1.Projects/Expo2026/Intermediate Packets/Meetup/tasks.md',
      '- [ ] Book the room\n',
    );
    expect(planning(await loadTree(dir), await scanVault(dir)).tasks).toEqual(
      [],
    );
  });
});
