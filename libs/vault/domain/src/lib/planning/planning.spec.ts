import type { FrontmatterParser } from '../note/md.js';
import { noteFromContent, type VaultNote } from '../note/note.js';
import { classify } from '../note/para.js';
import type { VaultListing } from '../vault/listing.js';
import { planning } from './build-planning.js';
import {
  completedWorkstreamMove,
  folderWorkstreamOf,
  isPlanPath,
  isPlanTemplatePath,
  isProjectNotePath,
  isWorkstreamPath,
  parseWorkstreamKind,
  workstreamMainNotePath,
} from './plan-paths.js';

const parse: FrontmatterParser = (content) => {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { data: {}, content };
  const data = Object.fromEntries(
    match[1]
      .split('\n')
      .map((line) => line.split(/:\s*/))
      .map(([key, value]) => [key, value]),
  );
  return { data, content: match[2] };
};

const note = (path: string, content: string): VaultNote =>
  noteFromContent(path, content, parse);

function listingOf(paths: string[]): VaultListing {
  const children = (dir: string) =>
    paths
      .filter((p) => p.startsWith(`${dir}/`))
      .map((p) => p.slice(dir.length + 1).split('/'));
  return {
    dirsIn: (dir) =>
      [
        ...new Set(
          children(dir)
            .filter((parts) => parts.length > 1)
            .map(([name]) => name),
        ),
      ].sort(),
    mdIn: (dir) =>
      children(dir)
        .filter((parts) => parts.length === 1 && parts[0].endsWith('.md'))
        .map(([name]) => name.slice(0, -3))
        .sort(),
  };
}

describe('classify', () => {
  it('places a note in its PARA bucket and container', () => {
    expect(classify('1.Projects/Expo/Expo.md')).toMatchObject({
      bucket: 'projects',
      container: 'Expo',
      raw: false,
    });
    expect(classify('Loose.md').bucket).toBeNull();
  });
});

describe('isWorkstreamPath', () => {
  it('matches notes inside a project or archived project Workstreams or Completed folder', () => {
    expect(isWorkstreamPath('1.Projects/Expo/Workstreams/Talks.md')).toBe(true);
    expect(
      isWorkstreamPath('1.Projects/Expo/Workstreams/Marketing/tasks.md'),
    ).toBe(true);
    expect(
      isWorkstreamPath('1.Projects/Expo/Workstreams/Marketing/Merch/Badges.md'),
    ).toBe(true);
    expect(isWorkstreamPath('1.Projects/Expo/Completed/Talks.md')).toBe(true);
    expect(
      isWorkstreamPath('1.Projects/Expo/Completed/Marketing/tasks.md'),
    ).toBe(true);
    expect(isWorkstreamPath('4.Archive/Old/Workstreams/Task.md')).toBe(true);
    expect(isWorkstreamPath('4.Archive/Old/Completed/Task.md')).toBe(true);
    expect(isWorkstreamPath('1.Projects/Expo/Expo.md')).toBe(false);
    expect(
      isWorkstreamPath('1.Projects/Expo/Intermediate Packets/Packet.md'),
    ).toBe(false);
    expect(isWorkstreamPath('3.Resources/Workstreams/Other.md')).toBe(false);
  });
});

describe('workstreamMainNotePath', () => {
  it('names tasks.md as the main note of a folder workstream', () => {
    expect(
      workstreamMainNotePath('1.Projects/Expo/Workstreams/Marketing/posts.md'),
    ).toBe('1.Projects/Expo/Workstreams/Marketing/tasks.md');
    expect(
      workstreamMainNotePath('1.Projects/Expo/Completed/Marketing/posts.md'),
    ).toBe('1.Projects/Expo/Completed/Marketing/tasks.md');
    expect(workstreamMainNotePath('1.Projects/Expo/Workstreams/Talks.md')).toBe(
      '1.Projects/Expo/Workstreams/Talks.md',
    );
    expect(workstreamMainNotePath('1.Projects/Expo/Expo.md')).toBeNull();
  });
});

describe('folderWorkstreamOf', () => {
  it('names the workstream whose main note a path is', () => {
    expect(
      folderWorkstreamOf('1.Projects/Expo/Workstreams/Marketing/tasks.md'),
    ).toBe('Marketing');
    expect(
      folderWorkstreamOf('1.Projects/Expo/Completed/Marketing/tasks.md'),
    ).toBe('Marketing');
    expect(
      folderWorkstreamOf('1.Projects/Expo/Workstreams/Marketing/Marketing.md'),
    ).toBeNull();
    expect(
      folderWorkstreamOf(
        '1.Projects/Expo/Workstreams/Marketing/Merch/tasks.md',
      ),
    ).toBeNull();
    expect(
      folderWorkstreamOf('1.Projects/Expo/Workstreams/tasks.md'),
    ).toBeNull();
  });
});

describe('completedWorkstreamMove and parseWorkstreamKind', () => {
  it('computes the sibling Completed target for active workstreams only', () => {
    expect(
      completedWorkstreamMove('1.Projects/Expo/Workstreams/Talks.md'),
    ).toEqual({
      from: '1.Projects/Expo/Workstreams/Talks.md',
      to: '1.Projects/Expo/Completed/Talks.md',
      dir: false,
    });
    expect(
      completedWorkstreamMove('1.Projects/Expo/Workstreams/Marketing/tasks.md'),
    ).toEqual({
      from: '1.Projects/Expo/Workstreams/Marketing',
      to: '1.Projects/Expo/Completed/Marketing',
      dir: true,
    });
    expect(
      completedWorkstreamMove('1.Projects/Expo/Workstreams/Marketing/posts.md'),
    ).toBeNull();
    expect(
      completedWorkstreamMove('1.Projects/Expo/Completed/Talks.md'),
    ).toBeNull();
    expect(
      completedWorkstreamMove('4.Archive/Old/Workstreams/Talks.md'),
    ).toBeNull();
  });

  it('parses repeatable and milestone workstream kinds', () => {
    expect(parseWorkstreamKind('repeatable')).toBe('repeatable');
    expect(parseWorkstreamKind('milestone')).toBe('milestone');
    expect(parseWorkstreamKind('other')).toBeNull();
  });

  it('loads completed workstreams with kind and ownership alongside active ones', () => {
    const notes = [
      note(
        '1.Projects/Expo/Expo.md',
        '---\nstatus: in-progress\n---\n# Expo\n',
      ),
      note(
        '1.Projects/Expo/Workstreams/Venue.md',
        '---\nstatus: in-progress\n---\n- [ ] Book hall #M\n',
      ),
      note(
        '1.Projects/Expo/Completed/Bielsko/tasks.md',
        '---\nstatus: finished\nkind: milestone\n---\n- [x] Hold meetup #L ✅ 2026-12-03\n',
      ),
      note(
        '1.Projects/Expo/Completed/Newsletter.md',
        '---\nstatus: migrated\nkind: repeatable\n---\n- [x] Send issue #S ✅ 2026-12-01\n',
      ),
    ];
    const p = planning(listingOf(notes.map((n) => n.path)), notes);
    expect(p.warnings).toEqual([]);
    expect(
      p.projects[0].workstreams.map((w) => ({
        name: w.name,
        path: w.path,
        status: w.status,
        kind: w.kind,
      })),
    ).toEqual([
      {
        name: 'Bielsko',
        path: '1.Projects/Expo/Completed/Bielsko',
        status: 'finished',
        kind: 'milestone',
      },
      {
        name: 'Newsletter',
        path: '1.Projects/Expo/Completed/Newsletter.md',
        status: 'migrated',
        kind: 'repeatable',
      },
      {
        name: 'Venue',
        path: '1.Projects/Expo/Workstreams/Venue.md',
        status: 'in-progress',
        kind: undefined,
      },
    ]);
    expect(p.tasks.find((t) => t.text === 'Hold meetup')?.owner).toEqual({
      project: 'Expo',
      workstream: 'Bielsko',
      area: null,
    });
  });
});

describe('isProjectNotePath', () => {
  it("matches only a project's own note named after its folder", () => {
    expect(isProjectNotePath('1.Projects/Expo/Expo.md')).toBe(true);
    expect(isProjectNotePath('4.Archive/Old/Old.md')).toBe(true);
    expect(isProjectNotePath('1.Projects/Expo/Talk Flow.md')).toBe(false);
    expect(isProjectNotePath('1.Projects/Expo/Workstreams/Expo.md')).toBe(
      false,
    );
    expect(isProjectNotePath('1.Projects/Expo.md')).toBe(false);
    expect(isProjectNotePath('2.Areas/Work/Work.md')).toBe(false);
  });
});

describe('isPlanPath', () => {
  it('matches notes under Plans/ and excludes loose root notes', () => {
    expect(isPlanPath('Plans/Weekly/2026-W46.md')).toBe(true);
    expect(isPlanPath('Plans/Daily/2026/11-November/2026-11-01.md')).toBe(true);
    expect(isPlanPath('Plans/Templates/Daily.md')).toBe(true);
    expect(isPlanPath('Loose.md')).toBe(false);
    expect(isPlanPath('1.Projects/Expo/Expo.md')).toBe(false);
  });
});

describe('isPlanTemplatePath', () => {
  it('matches notes under Plans/Templates/ only', () => {
    expect(isPlanTemplatePath('Plans/Templates/Daily.md')).toBe(true);
    expect(isPlanTemplatePath('Plans/Templates/Sub/Custom.md')).toBe(true);
    expect(isPlanTemplatePath('Plans/Weekly/2026-W46.md')).toBe(false);
    expect(
      isPlanTemplatePath('Plans/Daily/2026/11-November/2026-11-01.md'),
    ).toBe(false);
    expect(isPlanTemplatePath('Loose.md')).toBe(false);
  });
});

describe('noteFromContent', () => {
  it('reads the title, frontmatter and links through the given parser', () => {
    const n = note(
      '3.Resources/Book/Idea.md',
      '---\naskesis_id: abc\ntype: concept\n---\n# The idea\nSee [[Other]].\n',
    );
    expect(n).toMatchObject({
      title: 'The idea',
      coachId: 'abc',
      concept: true,
      bucket: 'resources',
      container: 'Book',
    });
    expect(n.links.map((l) => l.target)).toEqual(['Other']);
  });

  it('falls back to the file name when there is no heading', () => {
    expect(note('0.Inbox/Plain.md', 'just text').title).toBe('Plain');
  });
});

describe('planning', () => {
  it('reads projects, workstreams and areas from the listing, not only from notes', () => {
    const notes = [
      note(
        '1.Projects/Expo/Expo.md',
        '---\nstatus: in-progress\ndeadline: 2026-11-22\n---\n- [ ] Book the venue\n',
      ),
      note('1.Projects/Expo/Workstreams/Talks.md', '---\nstatus: todo\n---\n'),
      note('2.Areas/Health/Health.md', '- [ ] Walk\n'),
    ];
    const listing = listingOf([
      ...notes.map((n) => n.path),
      '1.Projects/Empty/.keep',
    ]);
    const p = planning(listing, notes);
    expect(p.projects.map((x) => [x.name, x.note, x.status])).toEqual([
      ['Empty', null, null],
      ['Expo', '1.Projects/Expo/Expo.md', 'in-progress'],
    ]);
    expect(p.projects[1].workstreams.map((w) => [w.name, w.status])).toEqual([
      ['Talks', 'ready'],
    ]);
    expect(p.areas.map((a) => a.name)).toEqual(['Health']);
    expect(p.tasks.map((t) => t.text)).toEqual(['Book the venue', 'Walk']);
    expect(p.warnings).toContain(
      '1.Projects/Empty: no project note 1.Projects/Empty/Empty.md',
    );
  });

  it('parses the five workstream statuses and maps legacy todo and done', () => {
    const notes = [
      note('1.Projects/Expo/Expo.md', '---\nstatus: in-progress\n---\n'),
      note('1.Projects/Expo/Workstreams/A.md', '---\nstatus: draft\n---\n'),
      note('1.Projects/Expo/Workstreams/B.md', '---\nstatus: ready\n---\n'),
      note(
        '1.Projects/Expo/Workstreams/C.md',
        '---\nstatus: in-progress\n---\n',
      ),
      note('1.Projects/Expo/Workstreams/D.md', '---\nstatus: finished\n---\n'),
      note('1.Projects/Expo/Workstreams/E.md', '---\nstatus: migrated\n---\n'),
      note('1.Projects/Expo/Workstreams/F.md', '---\nstatus: done\n---\n'),
      note('1.Projects/Expo/Workstreams/G.md', '---\nstatus: unknown\n---\n'),
    ];
    const p = planning(listingOf(notes.map((n) => n.path)), notes);
    expect(p.projects[0].workstreams.map((w) => [w.name, w.status])).toEqual([
      ['A', 'draft'],
      ['B', 'ready'],
      ['C', 'in-progress'],
      ['D', 'finished'],
      ['E', 'migrated'],
      ['F', 'finished'],
      ['G', null],
    ]);
    expect(p.warnings).toEqual([
      '1.Projects/Expo/Workstreams/G.md: status "unknown" is not one of draft, ready, in-progress, finished, migrated',
    ]);
  });
});
