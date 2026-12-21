// @vitest-environment jsdom
import { PreviewInteractions } from '@/components/invitation/preview-interactions';
import { expect, it } from 'vitest';
import { Activity } from 'react';
import { createAgent } from '@ui-sdk/react/agent';
import { act, render, screen, fireEvent } from '@testing-library/react';
import {
  Navigation,
  Cover,
  OpenInvitation,
} from '@/components/invitation/overlays';
it('opens the menu by name and resets it when Activity restores the page', async () => {
  Element.prototype.checkVisibility = () => true;
  const view = (mode: 'hidden' | 'visible') => (
    <Activity mode={mode}>
      <Navigation
        locale="en"
        links={[
          {
            page: 'home',
            href: '/wedding/mia-lee',
            label: 'Home',
            active: true,
          },
        ]}>
        Mia and Lee
      </Navigation>
    </Activity>
  );
  const page = render(view('visible'));
  const agent = createAgent();
  await act(async () => {
    expect(
      await agent.act({ steps: [{ ref: 'Menu', action: 'press' }] }),
    ).toMatchObject({ ok: true });
  });
  expect(
    screen.getByRole('button', { name: 'Close' }).getAttribute('aria-expanded'),
  ).toBe('true');
  page.rerender(view('hidden'));
  page.rerender(view('visible'));
  expect(
    screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded'),
  ).toBe('false');
  page.unmount();
});
it('dismisses an interactive cover only for this wedding in this session', () => {
  HTMLElement.prototype.showPopover = function () {};
  HTMLElement.prototype.hidePopover = function () {};
  Element.prototype.getAnimations = () => [];
  Element.prototype.scrollIntoView = function () {};
  Element.prototype.checkVisibility = () => true;
  const cover = (id: string) => (
    <Cover key={id} weddingId={id} title="Wedding">
      <OpenInvitation locale="en" />
    </Cover>
  );
  const page = render(cover('one'));
  fireEvent.click(screen.getByText('Open Invitation'));
  expect(screen.queryByText('Open Invitation')).toBeNull();
  page.rerender(cover('two'));
  expect(screen.getByText('Open Invitation')).toBeDefined();
  page.rerender(cover('one'));
  expect(screen.queryByText('Open Invitation')).toBeNull();
  page.unmount();
});

it('clears the standalone preview notice when returning via Back', () => {
  const view = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <PreviewInteractions>
        <form aria-label="Preview" />
      </PreviewInteractions>
    </Activity>
  );
  const page = render(view('visible'));
  fireEvent.submit(screen.getByRole('form', { name: 'Preview' }));
  expect(screen.getByText(/Preview only/)).toBeDefined();
  page.rerender(view('hidden'));
  page.rerender(view('visible'));
  expect(screen.queryByText(/Preview only/)).toBeNull();
  page.unmount();
});
