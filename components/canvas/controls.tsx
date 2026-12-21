import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import { Monitor, Smartphone } from 'lucide-react';
import type { Page } from '@/lib/invitation/model';

export type View = { mobile: boolean; demo: boolean; page: Page };
const pages = {
  home: 'Home',
  events: 'Events',
  rsvp: 'RSVP',
  gifts: 'Gifts',
  faq: 'FAQ',
} satisfies Record<Page, string>;
const toggle =
  'flex h-9 items-center justify-center gap-2 px-2 text-sm hover:bg-muted data-pressed:bg-secondary data-pressed:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring';
export function PreviewControls({
  view,
  demoOnly,
  onChange,
}: {
  view: View;
  demoOnly?: boolean;
  onChange: (next: View) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b p-1 lg:gap-x-8">
      <ToggleGroup
        className="flex"
        aria-label="Viewport"
        value={[view.mobile ? 'Mobile' : 'Desktop']}
        deselectable={false}
        onValueChange={([value]) =>
          onChange({ ...view, mobile: value === 'Mobile' })
        }>
        <Toggle className={toggle} aria-label="Desktop" value="Desktop">
          <Monitor aria-hidden size={16} />
          <span className="hidden lg:inline">Desktop</span>
        </Toggle>
        <Toggle className={toggle} aria-label="Mobile" value="Mobile">
          <Smartphone aria-hidden size={16} />
          <span className="hidden lg:inline">Mobile</span>
        </Toggle>
      </ToggleGroup>
      <ToggleGroup
        className="order-last flex lg:order-0"
        aria-label="Invitation page"
        value={[view.page]}
        deselectable={false}
        onValueChange={([page]) => onChange({ ...view, page: page as Page })}>
        {Object.entries(pages).map(([page, label]) => (
          <Toggle key={page} value={page} className={toggle}>
            {label}
          </Toggle>
        ))}
      </ToggleGroup>
      <ToggleGroup
        className="flex"
        aria-label="Preview content"
        value={[view.demo ? 'demo' : 'real']}
        deselectable={false}
        onValueChange={([value]) =>
          onChange({ ...view, demo: value === 'demo' })
        }>
        <Toggle disabled={demoOnly} className={toggle} value="real">
          My Wedding
        </Toggle>
        <Toggle className={toggle} value="demo">
          Gallery Demo
        </Toggle>
      </ToggleGroup>
    </div>
  );
}
