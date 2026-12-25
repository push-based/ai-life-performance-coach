import {
  UnavailableError,
  type NotesRepository,
  type SessionLog,
  type VaultFiling,
  type Library,
} from '@ai-coach/application';
import { VaultClient, type VaultClientOptions } from './client/vault-client.js';
import { McpNotesRepository } from './notes/mcp-notes-repository.js';
import { McpSessionLog } from './sessions/mcp-session-log.js';
import { McpVaultFiling } from './filing/mcp-vault-filing.js';
import { McpLibrary } from './library/mcp-library.js';

export class McpVault
  implements NotesRepository, SessionLog, VaultFiling, Library
{
  private readonly notes: McpNotesRepository;
  private readonly sessions: McpSessionLog;
  private readonly filing: McpVaultFiling;
  private readonly library: McpLibrary;

  private constructor(private readonly client: VaultClient) {
    this.notes = new McpNotesRepository(client);
    this.sessions = new McpSessionLog(client);
    this.filing = new McpVaultFiling(client);
    this.library = new McpLibrary(client);
  }

  static async connect(options: VaultClientOptions): Promise<McpVault> {
    try {
      return new McpVault(await VaultClient.connect(options));
    } catch (err) {
      throw new UnavailableError('vault', (err as Error).message, {
        cause: err,
      });
    }
  }

  close(): Promise<void> {
    return this.client.close();
  }

  listNotes(
    ...args: Parameters<NotesRepository['listNotes']>
  ): ReturnType<NotesRepository['listNotes']> {
    return this.notes.listNotes(...args);
  }

  readNote(
    ...args: Parameters<NotesRepository['readNote']>
  ): ReturnType<NotesRepository['readNote']> {
    return this.notes.readNote(...args);
  }

  dueForReview(
    ...args: Parameters<NotesRepository['dueForReview']>
  ): ReturnType<NotesRepository['dueForReview']> {
    return this.notes.dueForReview(...args);
  }

  climb(
    ...args: Parameters<NotesRepository['climb']>
  ): ReturnType<NotesRepository['climb']> {
    return this.notes.climb(...args);
  }

  rebuildClimb(
    ...args: Parameters<NotesRepository['rebuildClimb']>
  ): ReturnType<NotesRepository['rebuildClimb']> {
    return this.notes.rebuildClimb(...args);
  }

  record(
    ...args: Parameters<SessionLog['record']>
  ): ReturnType<SessionLog['record']> {
    return this.sessions.record(...args);
  }

  practise(
    ...args: Parameters<SessionLog['practise']>
  ): ReturnType<SessionLog['practise']> {
    return this.sessions.practise(...args);
  }

  tier2Payload(
    ...args: Parameters<SessionLog['tier2Payload']>
  ): ReturnType<SessionLog['tier2Payload']> {
    return this.sessions.tier2Payload(...args);
  }

  plan(
    ...args: Parameters<VaultFiling['plan']>
  ): ReturnType<VaultFiling['plan']> {
    return this.filing.plan(...args);
  }

  listRaw(
    ...args: Parameters<Library['listRaw']>
  ): ReturnType<Library['listRaw']> {
    return this.library.listRaw(...args);
  }

  convertRaw(
    ...args: Parameters<Library['convertRaw']>
  ): ReturnType<Library['convertRaw']> {
    return this.library.convertRaw(...args);
  }

  readingProgress(
    ...args: Parameters<Library['readingProgress']>
  ): ReturnType<Library['readingProgress']> {
    return this.library.readingProgress(...args);
  }

  addReadingNotes(
    ...args: Parameters<Library['addReadingNotes']>
  ): ReturnType<Library['addReadingNotes']> {
    return this.library.addReadingNotes(...args);
  }

  writeSummary(
    ...args: Parameters<Library['writeSummary']>
  ): ReturnType<Library['writeSummary']> {
    return this.library.writeSummary(...args);
  }

  writeStructure(
    ...args: Parameters<Library['writeStructure']>
  ): ReturnType<Library['writeStructure']> {
    return this.library.writeStructure(...args);
  }

  saveGuideline(
    ...args: Parameters<Library['saveGuideline']>
  ): ReturnType<Library['saveGuideline']> {
    return this.library.saveGuideline(...args);
  }

  findPassages(
    ...args: Parameters<Library['findPassages']>
  ): ReturnType<Library['findPassages']> {
    return this.library.findPassages(...args);
  }

  markedPassages(
    ...args: Parameters<NonNullable<Library['markedPassages']>>
  ): ReturnType<NonNullable<Library['markedPassages']>> {
    return this.library.markedPassages(...args);
  }

  createConcept(
    ...args: Parameters<Library['createConcept']>
  ): ReturnType<Library['createConcept']> {
    return this.library.createConcept(...args);
  }

  extendConcept(
    ...args: Parameters<NonNullable<Library['extendConcept']>>
  ): ReturnType<NonNullable<Library['extendConcept']>> {
    return this.library.extendConcept(...args);
  }
}
