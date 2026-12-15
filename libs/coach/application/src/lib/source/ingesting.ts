import type {
  ConvertSourceInput,
  ConvertSourceResult,
  Library,
  RawSource,
} from '../ports/library.js';
import { NotFoundError } from '../shared/errors.js';

export interface IngestingDeps {
  library: Library;
}

export class Ingesting {
  private readonly library: Library;

  constructor(deps: IngestingDeps) {
    this.library = deps.library;
  }

  async candidates(): Promise<RawSource[]> {
    const all = await this.library.listRaw();
    return all.filter((item) => item.convertible && !item.note);
  }

  async resolve(query: string): Promise<RawSource> {
    const trimmed = query.trim();
    const all = await this.library.listRaw();
    const convertible = all.filter((item) => item.convertible);
    const exact = convertible.find((item) => item.path === trimmed);
    if (exact) return exact;
    const lower = trimmed.toLowerCase();
    const matches = convertible.filter(
      (item) =>
        item.path.toLowerCase().includes(lower) ||
        (item.work?.toLowerCase().includes(lower) ?? false),
    );
    if (matches.length === 1) return matches[0]!;
    if (matches.length > 1) {
      const pending = matches.filter((item) => !item.note);
      if (pending.length === 1) return pending[0]!;
      throw new NotFoundError(
        `Multiple raw books match "${trimmed}": ${matches.map((m) => m.path).join(', ')}`,
      );
    }
    throw new NotFoundError(
      `No convertible PDF or EPUB matching "${trimmed}" under 3.Resources/0.Raw.`,
    );
  }

  preview(input: ConvertSourceInput): Promise<ConvertSourceResult> {
    return this.library.convertRaw(input, false);
  }

  execute(input: ConvertSourceInput): Promise<ConvertSourceResult> {
    return this.library.convertRaw(input, true);
  }
}
