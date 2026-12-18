'use client';
import { useHydrated } from './overlays';
import {
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionTrigger,
  AccordionPanel,
} from '@ui-sdk/react/accordion';
import { ChevronDown } from 'lucide-react';
import type { visibleQuestions } from '@/lib/invitation/questions';
export function Answers({
  items,
}: {
  items: ReturnType<typeof visibleQuestions>;
}) {
  const hydrated = useHydrated();
  return (
    <Accordion multiple className="tw-faq-accordion">
      {items.map(({ id, question, answer, scope }) => (
        <AccordionItem value={id} key={id} className="tw-faq-item">
          <AccordionHeader className="tw-faq-header">
            <AccordionTrigger disabled={!hydrated} className="tw-faq-trigger">
              <span className="tw-faq-question-wrap">
                {scope && <span className="tw-faq-scope-note">{scope}</span>}
                <span className="tw-faq-question">{question}</span>
              </span>
              <ChevronDown aria-hidden size={18} className="tw-faq-chevron" />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel className="tw-faq-panel">
            <div className="tw-faq-answer">
              <p>{answer}</p>
            </div>
          </AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
