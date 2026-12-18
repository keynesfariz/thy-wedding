import type { WeddingInvitationViewModel as Wedding } from './model';
export function visibleQuestions({
  occasions,
  faqs,
}: Pick<Wedding, 'occasions' | 'faqs'>) {
  const titles = new Map(occasions.map((o) => [o.id, o.title]));
  return faqs
    .filter((f) => f.occasion_id === null || titles.has(f.occasion_id))
    .map((f) => ({ ...f, scope: f.occasion_id && titles.get(f.occasion_id) }));
}
