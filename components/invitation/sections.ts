import { homeOrder } from '@/lib/content/schema';
export function orderedSections(
  features: Partial<Record<string, { sort_order: number }>>,
) {
  return homeOrder.element.options
    .filter((key) => features[key])
    .sort((a, b) => features[a]!.sort_order - features[b]!.sort_order);
}
