import { Toggle, ToggleGroup } from '@ui-sdk/react/toggle';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Monitor, Smartphone, RotateCcw, ExternalLink } from 'lucide-react';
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
  'flex h-8 rounded-full items-center justify-center px-2 text-xs font-medium hover:bg-muted data-pressed:bg-primary data-pressed:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring';
export function PreviewControls({
  view,
  demoOnly,
  children,
  actions,
  onChange,
}: {
  view: View;
  demoOnly?: boolean;
  children?: ReactNode;
  actions?: ReactNode;
  onChange: (next: View) => void;
}) {
  return (
    <>
      <ToggleGroup
        className="bg-background flex rounded-full border p-1 shadow-sm"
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
      {children}
      <div className="bg-background flex flex-wrap items-center justify-center gap-x-1 rounded-full border p-1 shadow-md">
        <ToggleGroup
          className="flex"
          aria-label="Viewport"
          value={[view.mobile ? 'Mobile' : 'Desktop']}
          deselectable={false}
          onValueChange={([value]) =>
            onChange({ ...view, mobile: value === 'Mobile' })
          }>
          <Toggle
            className={toggle}
            title="Desktop"
            aria-label="Desktop"
            value="Desktop">
            <Monitor aria-hidden size={16} />
          </Toggle>
          <Toggle
            className={toggle}
            title="Mobile"
            aria-label="Mobile"
            value="Mobile">
            <Smartphone aria-hidden size={16} />
          </Toggle>
        </ToggleGroup>
        {actions}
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
            Demo
          </Toggle>
        </ToggleGroup>
      </div>
    </>
  );
}

export function PreviewActions({
  href,
  version,
  unsaved,
  canReplayMotion,
  onReplayMotion,
}: {
  href: string;
  version: number;
  unsaved: boolean;
  canReplayMotion: boolean;
  onReplayMotion: () => void;
}) {
  const label = `Open Full Preview (v${version}${unsaved ? ' · saved' : ''})`;
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        title={label}
        render={<a target="_blank" rel="noopener noreferrer" href={href} />}>
        <ExternalLink />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={!canReplayMotion}
        onClick={onReplayMotion}
        aria-label="Replay motion"
        title="Replay motion">
        <RotateCcw />
      </Button>
    </>
  );
}
