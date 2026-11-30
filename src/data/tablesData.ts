import { CafeTable } from '../types';

export const DEFAULT_CAFE_TABLES: CafeTable[] = [
  {
    id: 'default_table_1',
    tableNumber: 'Table 1',
    area: 'Indoor AC Lounge',
    seats: 4,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'default_table_2',
    tableNumber: 'Table 2',
    area: 'Indoor AC Lounge',
    seats: 4,
    isActive: true,
    createdAt: '2026-01-01T00:00:01.000Z',
  },
  {
    id: 'default_table_3',
    tableNumber: 'Table 3',
    area: 'Window View',
    seats: 2,
    isActive: true,
    createdAt: '2026-01-01T00:00:02.000Z',
  },
  {
    id: 'default_table_4',
    tableNumber: 'Table 4',
    area: 'Patio Garden',
    seats: 4,
    isActive: true,
    createdAt: '2026-01-01T00:00:03.000Z',
  },
  {
    id: 'default_table_5',
    tableNumber: 'Table 5',
    area: 'Patio Garden',
    seats: 6,
    isActive: true,
    createdAt: '2026-01-01T00:00:04.000Z',
  },
  {
    id: 'default_table_6',
    tableNumber: 'Bar Counter 1',
    area: 'Espresso Bar Counter',
    seats: 2,
    isActive: true,
    createdAt: '2026-01-01T00:00:05.000Z',
  },
];

export const DEFAULT_TABLE_IDS = new Set(DEFAULT_CAFE_TABLES.map((t) => t.id));

export function formatTableLabel(table: Pick<CafeTable, 'tableNumber' | 'area'>): string {
  const num = (table.tableNumber || '').trim();
  const area = (table.area || '').trim();
  return area ? `${num} (${area})` : num;
}

export function mergeCafeTables(remoteTables: CafeTable[]): CafeTable[] {
  const remoteMap = new Map<string, CafeTable>();
  remoteTables.forEach((t) => {
    remoteMap.set(t.id, t);
  });

  const customTables = Array.from(remoteMap.values()).filter(
    (t) => !DEFAULT_TABLE_IDS.has(t.id) && t.isActive !== false
  );

  const mergedDefaults = DEFAULT_CAFE_TABLES.map((t) => {
    const override = remoteMap.get(t.id);
    return override ? { ...t, ...override } : t;
  }).filter((t) => t.isActive !== false);

  return [...customTables, ...mergedDefaults];
}

export function formatOrderTableDisplay(rawTable?: string): string {
  if (!rawTable) return '';
  const trimmed = rawTable.trim();
  if (!trimmed) return '';
  // Avoid duplicating "Table Table 4" when tableNumber already starts with "Table" or "Bar"
  if (/^(table|bar|booth|counter)\b/i.test(trimmed)) {
    return trimmed;
  }
  return `Table ${trimmed}`;
}
