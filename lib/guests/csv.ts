import { sortOccasions } from '@/lib/events/order';
import type {
  GuestOccasionAssignment,
  GuestRecord,
  GuestRsvpRecord,
  MealOptionSummary,
  OccasionSummary,
} from './types';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const NEEDS_QUOTE = /[",\n\r]/;
const BLANK_TOKENS = new Set(['', '0', 'no', 'false']);
const YES_TOKENS = new Set(['yes', 'true', 'x']);

export function escapeCsvCell(
  value: string | number | null | undefined,
): string {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  return NEEDS_QUOTE.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

function formatCsvRow(
  cells: Array<string | number | null | undefined>,
): string {
  return cells.map(escapeCsvCell).join(',');
}

export function buildCsvTemplate(
  occasions: Array<
    Pick<OccasionSummary, 'id' | 'title'> &
      Partial<Pick<OccasionSummary, 'start_at' | 'sort_order'>>
  >,
  defaultMaxPax: number,
): string {
  const ordered = sortOccasions(occasions);
  const header = [
    'display_name',
    'phone',
    'group_label',
    ...ordered.map((o) => o.title),
  ];
  const sample = [
    'Budi Santoso',
    '08123456789',
    'Family',
    ...ordered.map(() => String(defaultMaxPax)),
  ];
  return `${formatCsvRow(header)}\n${formatCsvRow(sample)}\n`;
}

function readQuotedCell(
  input: string,
  start: number,
): { value: string; next: number } {
  let value = '';
  let i = start + 1;
  while (i < input.length) {
    const ch = input[i]!;
    if (ch === '"' && input[i + 1] === '"') {
      value += '"';
      i += 2;
      continue;
    }
    if (ch === '"') return { value, next: i + 1 };
    value += ch;
    i += 1;
  }
  return { value, next: i };
}

function readPlainCell(
  input: string,
  start: number,
): { value: string; next: number } {
  let i = start;
  while (i < input.length && !',\r\n'.includes(input[i]!)) {
    i += 1;
  }
  return { value: input.slice(start, i), next: i };
}

function parseCsvLine(
  input: string,
  startIndex: number,
): { cells: string[]; nextIndex: number } {
  const cells: string[] = [];
  let i = startIndex;

  while (i <= input.length) {
    const reader = input[i] === '"' ? readQuotedCell : readPlainCell;
    const { value, next } = reader(input, i);
    cells.push(value);
    i = next;

    if (input[i] === ',') {
      i += 1;
      continue;
    }
    const step = input[i] === '\r' && input[i + 1] === '\n' ? 2 : 1;
    return { cells, nextIndex: i < input.length ? i + step : input.length };
  }

  return { cells, nextIndex: input.length };
}

function parseCsvText(raw: string): string[][] {
  const cleaned = raw.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let cursor = 0;
  while (cursor < cleaned.length) {
    const { cells, nextIndex } = parseCsvLine(cleaned, cursor);
    cursor = nextIndex;
    if (cells.some((value) => value.trim().length > 0)) {
      rows.push(cells);
    }
  }
  return rows;
}

export interface ParsedImportRow {
  rowNumber: number;
  display_name: string;
  phone: string;
  group_label: string;
  occasions: GuestOccasionAssignment[];
  errors: string[];
  warnings: string[];
}

export interface CsvImportValidationResult {
  headers: string[];
  rows: ParsedImportRow[];
  validRows: ParsedImportRow[];
  errorCount: number;
  warningCount: number;
  headerError: string | null;
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase();
}

function parseOccasionCell(
  raw: string,
  defaultMaxPax: number,
  title: string,
): { maxPax: number | null; error: string | null } {
  const trimmed = raw.trim().toLowerCase();
  if (BLANK_TOKENS.has(trimmed)) return { maxPax: null, error: null };
  if (YES_TOKENS.has(trimmed)) return { maxPax: defaultMaxPax, error: null };

  const num = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
  if (num >= 1 && num <= 20) return { maxPax: num, error: null };

  return {
    maxPax: null,
    error: `${title}: max pax must be between 1 and 20 (or yes/blank)`,
  };
}

function validateTextFields(
  displayName: string,
  phone: string,
  groupLabel: string,
): string[] {
  const errors: string[] = [];
  if (!displayName) errors.push('Name is required');
  else if (displayName.length > 120) errors.push('Name exceeds 120 characters');
  if (phone.length > 40) errors.push('Phone exceeds 40 characters');
  if (groupLabel.length > 60) errors.push('Group label exceeds 60 characters');
  return errors;
}

interface ColumnMap {
  nameIdx: number;
  phoneIdx: number;
  groupIdx: number;
  occasionColumns: Array<{ index: number; id: string; title: string }>;
}

function mapColumns(
  headers: string[],
  occasions: Pick<OccasionSummary, 'id' | 'title'>[],
): ColumnMap {
  const normalized = headers.map(normalizeHeader);
  const nameIdx = normalized.findIndex((h) =>
    ['display_name', 'name', 'guest_name', 'guest'].includes(h),
  );
  const phoneIdx = normalized.findIndex((h) =>
    ['phone', 'whatsapp', 'phone_number'].includes(h),
  );
  const groupIdx = normalized.findIndex((h) =>
    ['group_label', 'group', 'category'].includes(h),
  );
  const occasionByTitle = new Map(
    occasions.map((o) => [normalizeHeader(o.title), o]),
  );
  const occasionColumns: Array<{ index: number; id: string; title: string }> =
    [];
  normalized.forEach((h, index) => {
    const match = occasionByTitle.get(h);
    if (match) {
      occasionColumns.push({ index, id: match.id, title: match.title });
    }
  });
  return { nameIdx, phoneIdx, groupIdx, occasionColumns };
}

function cellAt(cells: string[], index: number): string {
  return index >= 0 ? (cells[index] ?? '').trim() : '';
}

function parseSingleRow(
  cells: string[],
  rowNumber: number,
  columns: ColumnMap,
  defaultMaxPax: number,
): ParsedImportRow {
  const displayName = cellAt(cells, columns.nameIdx);
  const phone = cellAt(cells, columns.phoneIdx);
  const groupLabel = cellAt(cells, columns.groupIdx);
  const errors = validateTextFields(displayName, phone, groupLabel);
  const assignments: GuestOccasionAssignment[] = [];

  for (const col of columns.occasionColumns) {
    const parsed = parseOccasionCell(
      cellAt(cells, col.index),
      defaultMaxPax,
      col.title,
    );
    if (parsed.error) errors.push(parsed.error);
    if (parsed.maxPax !== null) {
      assignments.push({ occasion_id: col.id, max_pax: parsed.maxPax });
    }
  }

  const warnings =
    assignments.length === 0 && errors.length === 0
      ? ['No Occasions assigned']
      : [];

  return {
    rowNumber,
    display_name: displayName,
    phone,
    group_label: groupLabel,
    occasions: assignments,
    errors,
    warnings,
  };
}

export function validateCsvImport(
  rawCsv: string,
  occasions: Pick<OccasionSummary, 'id' | 'title'>[],
  defaultMaxPax: number,
): CsvImportValidationResult {
  const matrix = parseCsvText(rawCsv);
  if (matrix.length === 0) {
    return {
      headers: [],
      rows: [],
      validRows: [],
      errorCount: 0,
      warningCount: 0,
      headerError: 'CSV file is empty.',
    };
  }

  const headers = matrix[0]!;
  const columns = mapColumns(headers, occasions);
  if (columns.nameIdx < 0) {
    return {
      headers,
      rows: [],
      validRows: [],
      errorCount: 0,
      warningCount: 0,
      headerError: 'Missing required "display_name" column.',
    };
  }

  const rows = matrix
    .slice(1)
    .map((cells, idx) =>
      parseSingleRow(cells, idx + 2, columns, defaultMaxPax),
    );
  const validRows = rows.filter((row) => row.errors.length === 0);
  const errorCount = rows.filter((row) => row.errors.length > 0).length;
  const warningCount = rows.filter((row) => row.warnings.length > 0).length;

  return {
    headers,
    rows,
    validRows,
    errorCount,
    warningCount,
    headerError: null,
  };
}

function formatMealSummary(
  meals: Array<{ meal_option_id: string; quantity: number }>,
  mealLabels: Map<string, string>,
): string {
  return meals
    .map((selection) => {
      const label = mealLabels.get(selection.meal_option_id) ?? 'Meal';
      return `${label}: ${selection.quantity}`;
    })
    .join('; ');
}

function formatOccasionExportCells(
  rsvp: GuestRsvpRecord | undefined,
  mealLabels: Map<string, string>,
): Array<string | number> {
  if (!rsvp) return ['not_invited', '', '', '', ''];
  return [
    rsvp.status,
    rsvp.attending_pax ?? '',
    rsvp.max_pax,
    formatMealSummary(rsvp.meals, mealLabels),
    rsvp.dietary_notes ?? '',
  ];
}

export function buildGuestsExportCsv(
  guests: GuestRecord[],
  occasions: OccasionSummary[],
  mealOptions: MealOptionSummary[],
): string {
  const orderedOccasions = sortOccasions(occasions);
  const mealLabels = new Map(mealOptions.map((m) => [m.id, m.label]));
  const header = [
    'display_name',
    'phone',
    'group_label',
    'invitation_sent_at',
    ...orderedOccasions.flatMap((o) => [
      `${o.title} - Status`,
      `${o.title} - Attending Pax`,
      `${o.title} - Max Pax`,
      `${o.title} - Meals`,
      `${o.title} - Dietary Notes`,
    ]),
  ];

  const lines = [formatCsvRow(header)];
  for (const guest of guests) {
    const rsvpByOccasion = new Map(guest.rsvps.map((r) => [r.occasion_id, r]));
    const cells: Array<string | number> = [
      guest.display_name,
      guest.phone ?? '',
      guest.group_label ?? '',
      guest.invitation_sent_at ?? '',
      ...orderedOccasions.flatMap((occ) =>
        formatOccasionExportCells(rsvpByOccasion.get(occ.id), mealLabels),
      ),
    ];
    lines.push(formatCsvRow(cells));
  }

  return `\uFEFF${lines.join('\n')}\n`;
}
