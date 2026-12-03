import {
  isPeriodName,
  PLAN_LEVELS,
  type PlanLevel,
} from '@ai-coach/vault-domain';

export interface Period {
  level: PlanLevel;
  period: string;
  start: string;
  end: string;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

function isoWeekOne(year: number): Date {
  const jan4 = utc(year, 0, 4);
  return utc(year, 0, 4 - ((jan4.getUTCDay() + 6) % 7));
}

export function isoWeekOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const thursday = utc(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7),
  );
  const year = thursday.getUTCFullYear();
  const week =
    1 +
    Math.round(
      (thursday.getTime() - isoWeekOne(year).getTime() - 3 * 86400000) /
        (7 * 86400000),
    );
  return `${year}-W${String(week).padStart(2, '0')}`;
}

export function periodOf(name: string): Period | null {
  const level = (Object.keys(PLAN_LEVELS) as PlanLevel[]).find((l) =>
    isPeriodName(l, name),
  );
  const ref = level ? { level, period: name } : null;
  if (!ref) return null;
  const y = Number(name.slice(0, 4));
  switch (ref.level) {
    case 'year':
      return { ...ref, start: `${y}-01-01`, end: `${y}-12-31` };
    case 'quarter': {
      const q = Number(name.slice(6));
      return {
        ...ref,
        start: iso(utc(y, (q - 1) * 3, 1)),
        end: iso(utc(y, q * 3, 0)),
      };
    }
    case 'month': {
      const m = Number(name.slice(5, 7));
      return { ...ref, start: iso(utc(y, m - 1, 1)), end: iso(utc(y, m, 0)) };
    }
    case 'week': {
      const w = Number(name.slice(6));
      const monday = isoWeekOne(y);
      const start = utc(
        monday.getUTCFullYear(),
        monday.getUTCMonth(),
        monday.getUTCDate() + (w - 1) * 7,
      );
      if (isoWeekOf(iso(start)) !== name) return null;
      return {
        ...ref,
        start: iso(start),
        end: iso(
          utc(
            start.getUTCFullYear(),
            start.getUTCMonth(),
            start.getUTCDate() + 6,
          ),
        ),
      };
    }
    case 'day': {
      const d = utc(y, Number(name.slice(5, 7)) - 1, Number(name.slice(8, 10)));
      return iso(d) === name ? { ...ref, start: name, end: name } : null;
    }
  }
}

export function periodAt(level: PlanLevel, day: string): Period {
  const name = {
    year: day.slice(0, 4),
    quarter: `${day.slice(0, 4)}-Q${Math.floor((Number(day.slice(5, 7)) - 1) / 3) + 1}`,
    month: day.slice(0, 7),
    week: isoWeekOf(day),
    day,
  }[level];
  return periodOf(name)!;
}

const shift = (day: string, by: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  return iso(utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + by));
};

export const nextPeriod = (p: Period): Period =>
  periodAt(p.level, shift(p.end, 1));

export const previousPeriod = (p: Period): Period =>
  periodAt(p.level, shift(p.start, -1));

export const PARENT_LEVEL: Record<PlanLevel, PlanLevel | null> = {
  year: null,
  quarter: 'year',
  month: 'quarter',
  week: 'month',
  day: 'week',
};
