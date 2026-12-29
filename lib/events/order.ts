interface ChronologicalOccasion {
  id?: string;
  start_at?: string;
  sort_order?: number;
}

interface SortOrderItem {
  id?: string;
  sort_order: number;
}

function compareStableId(a?: string, b?: string): number {
  const left = a ?? '';
  const right = b ?? '';
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function compareBySortOrder(a: SortOrderItem, b: SortOrderItem): number {
  const orderDiff = a.sort_order - b.sort_order;
  if (orderDiff !== 0) return orderDiff;
  return compareStableId(a.id, b.id);
}

export function compareOccasions(
  a: ChronologicalOccasion,
  b: ChronologicalOccasion,
): number {
  if (a.start_at && b.start_at) {
    const startDiff = Date.parse(a.start_at) - Date.parse(b.start_at);
    if (startDiff !== 0 && !Number.isNaN(startDiff)) return startDiff;
  }
  const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
  if (orderDiff !== 0) return orderDiff;
  return compareStableId(a.id, b.id);
}

export function sortOccasions<T extends ChronologicalOccasion>(
  occasions: readonly T[],
): T[] {
  return occasions.toSorted(compareOccasions);
}
