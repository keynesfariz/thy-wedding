import type { WeddingInvitationViewModel as Wedding } from '@/lib/invitation/model';
import { visibleQuestions } from '@/lib/invitation/questions';
import { Answers } from './answers';

export function Questions({ wedding }: { wedding: Wedding }) {
  const groups = Map.groupBy(
    visibleQuestions(wedding),
    (item) => item.category || (wedding.locale === 'id' ? 'Umum' : 'General'),
  );
  return (
    <section id="tw-faq" className="tw-section tw-faq">
      <div className="tw-container tw-faq-groups">
        {Array.from(groups, ([category, items]) => (
          <section key={category} className="tw-faq-group">
            <header className="tw-faq-category-header">
              <h2 className="tw-faq-category-title">{category}</h2>
            </header>
            <Answers items={items} />
          </section>
        ))}
      </div>
    </section>
  );
}
