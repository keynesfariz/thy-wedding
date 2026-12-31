// @vitest-environment jsdom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';
import { CompactReorder } from '@/components/compact-reorder';
import { ReorderList } from '@/components/reorder-list';

type DemoItem = { id: string; title: string; role: string };

const THREE_ITEMS: DemoItem[] = [
  { id: 'item-1', title: 'Alex Rivera', role: 'Best Man' },
  { id: 'item-2', title: 'Jordan Lee', role: 'Maid of Honor' },
  { id: 'item-3', title: 'Sam Taylor', role: 'Groomsman' },
];

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

function ControlledCompactReorder({
  initial,
  draggable = true,
  onOrderChange,
}: {
  initial: DemoItem[];
  draggable?: boolean;
  onOrderChange?: (items: DemoItem[]) => void;
}) {
  const [items, setItems] = useState(initial);
  return (
    <CompactReorder
      title="Entourage members"
      items={items}
      label={(item) => item.title}
      draggable={draggable}
      onChange={(next) => {
        setItems(next);
        onOrderChange?.(next);
      }}
      listClassName="divide-y border-y"
      itemClassName="bg-background"
      contentClassName="flex items-center gap-3 py-2">
      {({ item, handle, arrows }) => (
        <>
          {handle}
          <span className="flex-1">{item.title}</span>
          <span>{item.role}</span>
          {arrows}
        </>
      )}
    </CompactReorder>
  );
}

describe('CompactReorder', () => {
  it('exposes explicit drag handles and up/down arrow buttons with boundary disabled states and button reordering', () => {
    const onOrderChange = vi.fn();
    render(
      <ControlledCompactReorder
        initial={THREE_ITEMS}
        onOrderChange={onOrderChange}
      />,
    );

    const list = screen.getByRole('list', { name: 'Entourage members' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.getAttribute('data-landing'))).toEqual([
      'Position 1 of 3',
      'Position 2 of 3',
      'Position 3 of 3',
    ]);

    // Explicit drag handles for every draggable item
    expect(
      screen.getByRole('button', { name: 'Reorder Alex Rivera' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Reorder Jordan Lee' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Reorder Sam Taylor' }),
    ).toBeTruthy();

    // Boundary disabled states: top item cannot move up, bottom item cannot move down
    const firstUp = screen.getByRole('button', { name: 'Move Alex Rivera up' });
    const firstDown = screen.getByRole('button', {
      name: 'Move Alex Rivera down',
    });
    const middleUp = screen.getByRole('button', { name: 'Move Jordan Lee up' });
    const middleDown = screen.getByRole('button', {
      name: 'Move Jordan Lee down',
    });
    const lastUp = screen.getByRole('button', { name: 'Move Sam Taylor up' });
    const lastDown = screen.getByRole('button', {
      name: 'Move Sam Taylor down',
    });

    expect(firstUp.getAttribute('aria-disabled')).toBe('true');
    expect(firstDown.getAttribute('aria-disabled')).toBeNull();
    expect(middleUp.getAttribute('aria-disabled')).toBeNull();
    expect(middleDown.getAttribute('aria-disabled')).toBeNull();
    expect(lastUp.getAttribute('aria-disabled')).toBeNull();
    expect(lastDown.getAttribute('aria-disabled')).toBe('true');

    // Clicking disabled boundary buttons is a no-op
    fireEvent.click(firstUp);
    fireEvent.click(lastDown);
    expect(onOrderChange).not.toHaveBeenCalled();

    // Move first item down via arrow button
    fireEvent.click(firstDown);
    expect(onOrderChange).toHaveBeenCalledTimes(1);
    expect(onOrderChange).toHaveBeenLastCalledWith([
      THREE_ITEMS[1],
      THREE_ITEMS[0],
      THREE_ITEMS[2],
    ]);

    // Live region announces the new order
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe(
      'New order: Jordan Lee, Alex Rivera, Sam Taylor',
    );

    // Move last item up via arrow button
    fireEvent.click(screen.getByRole('button', { name: 'Move Sam Taylor up' }));
    expect(onOrderChange).toHaveBeenCalledTimes(2);
    expect(onOrderChange).toHaveBeenLastCalledWith([
      THREE_ITEMS[1],
      THREE_ITEMS[2],
      THREE_ITEMS[0],
    ]);

    // Alex Rivera is now at the bottom boundary
    expect(
      screen
        .getByRole('button', { name: 'Move Alex Rivera down' })
        .getAttribute('aria-disabled'),
    ).toBe('true');
  });

  it('disables both move arrows on a single-item draggable list', () => {
    const onOrderChange = vi.fn();
    render(
      <ControlledCompactReorder
        initial={[THREE_ITEMS[0]]}
        onOrderChange={onOrderChange}
      />,
    );

    const up = screen.getByRole('button', { name: 'Move Alex Rivera up' });
    const down = screen.getByRole('button', { name: 'Move Alex Rivera down' });
    expect(up.getAttribute('aria-disabled')).toBe('true');
    expect(down.getAttribute('aria-disabled')).toBe('true');

    fireEvent.click(up);
    fireEvent.click(down);
    expect(onOrderChange).not.toHaveBeenCalled();
  });

  it('supports keyboard drag reordering and Escape cancellation', () => {
    const onOrderChange = vi.fn();
    render(
      <ControlledCompactReorder
        initial={THREE_ITEMS}
        onOrderChange={onOrderChange}
      />,
    );

    const handle = screen.getByRole('button', { name: 'Reorder Alex Rivera' });
    handle.focus();

    // Pick up, move down, then cancel with Escape -> no change
    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(onOrderChange).not.toHaveBeenCalled();

    // Pick up, move down twice, drop with Space -> commits new order
    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    fireEvent.keyDown(handle, { key: ' ' });

    expect(onOrderChange).toHaveBeenCalledTimes(1);
    expect(onOrderChange).toHaveBeenLastCalledWith([
      THREE_ITEMS[1],
      THREE_ITEMS[2],
      THREE_ITEMS[0],
    ]);
  });

  it('never renders drag handles, move arrows, or reorder chrome for static items', () => {
    const onOrderChange = vi.fn();
    render(
      <ControlledCompactReorder
        initial={THREE_ITEMS}
        draggable={false}
        onOrderChange={onOrderChange}
      />,
    );

    const list = screen.getByRole('list', { name: 'Entourage members' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(screen.getByText('Alex Rivera')).toBeTruthy();
    expect(screen.getByText('Jordan Lee')).toBeTruthy();
    expect(screen.getByText('Sam Taylor')).toBeTruthy();

    // Zero drag handles, zero move arrows, zero reorder chrome
    expect(screen.queryByRole('button', { name: /^Reorder / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Move / })).toBeNull();
    expect(screen.queryByText(/Press Space to pick up/i)).toBeNull();
    for (const row of rows) {
      expect(row.hasAttribute('data-landing')).toBe(false);
      expect(row.hasAttribute('data-moving')).toBe(false);
      expect(row.hasAttribute('data-dragging')).toBe(false);
    }
  });

  it('supports static (non-draggable) mode in ReorderList without reorder chrome', () => {
    render(
      <ReorderList
        title="Pinned info"
        items={THREE_ITEMS}
        label={(item) => item.title}
        draggable={false}>
        {(item) => <span>{item.role}</span>}
      </ReorderList>,
    );

    const list = screen.getByRole('list', { name: 'Pinned info' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(screen.getByText('Best Man')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Reorder / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Move / })).toBeNull();
    expect(screen.queryByText(/Press Space to pick up/i)).toBeNull();
    for (const row of rows) {
      expect(row.hasAttribute('data-landing')).toBe(false);
    }
  });

  it('exposes named controls for agents in draggable mode', () => {
    render(<ControlledCompactReorder initial={THREE_ITEMS} />);
    const agent = createAgent();
    const names = expectNamedControls(agent);
    expect(names).toContain('Reorder Alex Rivera');
    expect(names).toContain('Move Alex Rivera up');
    expect(names).toContain('Move Alex Rivera down');
  });
});
