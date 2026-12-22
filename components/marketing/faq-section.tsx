'use client';

import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion';
import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    value: 'free-drafting',
    question: 'Can we draft and design our wedding invitation for free?',
    answer:
      'Yes. Create your wedding workspace, enter couple details, upload photos, and style your theme in the AI Design Canvas for free. You only pay the one-time integer-IDR total when you are ready to publish your live link.',
  },
  {
    value: 'modular-pricing',
    question: 'How do modular Features and integer-IDR pricing work?',
    answer:
      'Every published wedding starts with the Base Wedding Invitation. You toggle only the paid Features you need — such as Smart RSVP, Photo Gallery, Cash Fund & Registry, or Wedding Wishes — and you can add more features later via one-time delta upgrades with zero subscriptions.',
  },
  {
    value: 'ai-credits',
    question: 'How do AI Credits work in the AI Design Canvas?',
    answer:
      'Each wedding includes 5 starter AI Credits for generating and refining custom visual themes. You can top up personal wallet credits anytime, and you earn +1 AI Credit whenever another couple pays and publishes a Remix of your Open Community Design.',
  },
  {
    value: 'open-vs-exclusive',
    question:
      'What is the difference between Open and Exclusive Community Designs?',
    answer:
      'Open Community Designs are free to publish and let other couples remix the visual styling in anonymized Jane & John Doe preview form. Exclusive Community Designs require a one-time Exclusive upgrade before publishing, block all remixes, and stay unlisted from the Shared Gallery unless you opt in to showcase them as inspiration-only.',
  },
  {
    value: 'privacy-gallery',
    question:
      'Does the Shared Gallery ever expose our couple names, guests, or photos?',
    answer:
      'Never. Every Shared Gallery thumbnail and 5-page preview renders strictly with anonymized Jane & John Doe demo content and placeholder artwork. Your real partner names, venues, guest list, prompts, and couple photos remain private to your wedding.',
  },
] as const;

export function FaqSection() {
  return (
    <Accordion
      defaultValue={['free-drafting']}
      className="border-border divide-border divide-y border-y">
      {FAQ_ITEMS.map((item) => (
        <AccordionItem key={item.value} value={item.value}>
          <AccordionHeader>
            <AccordionTrigger className="hover:text-primary flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium transition-colors sm:text-base">
              <span>{item.question}</span>
              <ChevronDown
                aria-hidden="true"
                className="text-muted-foreground size-4 shrink-0 transition-transform duration-150 in-data-open:rotate-180"
              />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel className="text-muted-foreground pb-4 text-sm/relaxed">
            {item.answer}
          </AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
