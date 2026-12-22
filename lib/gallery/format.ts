import { formatIdr } from '@/lib/billing/idr';

export function formatRemixCount(count: number): string {
  return count === 1 ? '1 remix' : `${count} remixes`;
}

export function formatCreatorName(
  displayName: string | null,
  kind: 'studio' | 'community',
): string {
  if (displayName) return displayName;
  return kind === 'studio' ? 'ThyWedding Studio' : 'Community Creator';
}

export function formatPaidStudioUnlockNote(studioPriceIdr: number): string {
  return `Free to customize in draft — unlock ${formatIdr(studioPriceIdr)} before publishing`;
}
