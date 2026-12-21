// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { PreviewInteractions } from '@/components/invitation/preview-interactions';
import { createAgent } from '@ui-sdk/react/agent';
import { useState } from 'react';
import { PreviewControls, type View } from '@/components/canvas/controls';

it('intercepts Guest form submissions locally in Preview', () => {
  const send = vi.fn();
  const { container } = render(
    <PreviewInteractions>
      <form onSubmit={send}>
        <button>Send</button>
      </form>
    </PreviewInteractions>,
  );
  fireEvent.submit(container.querySelector('form')!);
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole('status').textContent).toContain('Preview');
});
it('names the preview controls and switches to Mobile and Gallery Demo', async () => {
  Element.prototype.checkVisibility = () => true;
  function Controls() {
    const [view, setView] = useState<View>({
      mobile: false,
      demo: false,
      page: 'home',
    });
    return <PreviewControls view={view} onChange={setView} />;
  }
  const { unmount } = render(<Controls />);
  const agent = createAgent();
  const labels = agent.snapshot().map((c) => c.label);
  expect(labels).toEqual(
    expect.arrayContaining(['Viewport', 'Preview content', 'Invitation page']),
  );
  expect(
    await agent.act({
      steps: [{ ref: 'Viewport', action: 'setValue', args: [['Mobile']] }],
    }),
  ).toMatchObject({ ok: true });
  expect(
    screen.getByRole('button', { name: 'Mobile' }).getAttribute('aria-pressed'),
  ).toBe('true');
  fireEvent.click(screen.getByText('Gallery Demo'));
  expect(
    screen
      .getByRole('button', { name: 'Gallery Demo' })
      .getAttribute('aria-pressed'),
  ).toBe('true');
  unmount();
});
