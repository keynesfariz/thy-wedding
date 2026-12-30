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
import { StorageProvider } from '@/components/media-storage';
import { IntegratedPortraitAvatar } from '@/components/content/integrated-portrait-avatar';
import type { LibraryImage, MediaCategory } from '@/lib/media/common';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
);

afterEach(cleanup);

const weddingId = crypto.randomUUID();
const portraitA: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/portrait-a.png',
  label: 'portrait-a.png',
  category: 'partner',
  mime_type: 'image/png',
  uses: [],
};
const portraitB: LibraryImage = {
  id: crypto.randomUUID(),
  url: '/portrait-b.webp',
  label: 'portrait-b.webp',
  category: 'entourage',
  mime_type: 'image/webp',
  uses: [],
};

function ControlledAvatar({
  initialValue = null,
  urls = {},
  images = [portraitA, portraitB],
  category = 'partner',
  label = 'Bride portrait',
  alt,
  disabled,
  onSelectChange,
}: {
  initialValue?: string | null;
  urls?: Record<string, string>;
  images?: LibraryImage[];
  category?: MediaCategory;
  label?: string;
  alt?: string;
  disabled?: boolean;
  onSelectChange?: (id: string | null) => void;
}) {
  const [value, setValue] = useState<string | null>(initialValue);
  return (
    <StorageProvider full={false} images={images}>
      <IntegratedPortraitAvatar
        media={{ weddingId, urls }}
        value={value}
        category={category}
        label={label}
        alt={alt}
        disabled={disabled}
        onChange={(next) => {
          setValue(next);
          onSelectChange?.(next);
        }}
      />
    </StorageProvider>
  );
}

describe('IntegratedPortraitAvatar', () => {
  it('selects a portrait from the Media Library picker, previews it, replaces it, and removes it with accessible labels', () => {
    const onSelectChange = vi.fn();
    render(
      <ControlledAvatar
        urls={{ [portraitA.id]: portraitA.url }}
        onSelectChange={onSelectChange}
      />,
    );

    // Empty state: choose trigger, no remove button, dashed empty indicator
    const chooseBtn = screen.getByRole('button', {
      name: 'Choose or upload Bride portrait',
    });
    expect(chooseBtn.getAttribute('data-has-photo')).toBe('false');
    expect(screen.getByText('Add photo')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Remove Bride portrait' }),
    ).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();

    // Open Media Library picker and select portraitA
    fireEvent.click(chooseBtn);
    const dialog = screen.getByRole('dialog', {
      name: 'Select Bride portrait',
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /portrait-a/i }),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use image' }));

    expect(onSelectChange).toHaveBeenCalledTimes(1);
    expect(onSelectChange).toHaveBeenLastCalledWith(portraitA.id);

    // Populated state: live preview, replace label, floating remove button
    const replaceBtn = screen.getByRole('button', {
      name: 'Replace Bride portrait',
    });
    expect(replaceBtn.getAttribute('data-has-photo')).toBe('true');
    const preview = screen.getByRole('img', { name: 'Bride portrait' });
    expect(preview.getAttribute('src')).toBe(portraitA.url);
    expect(screen.queryByText('Add photo')).toBeNull();

    // Replace excludes already-selected portraitA and resolves portraitB from StorageProvider
    fireEvent.click(replaceBtn);
    const replaceDialog = screen.getByRole('dialog', {
      name: 'Select Bride portrait',
    });
    expect(
      within(replaceDialog).queryByRole('button', { name: /portrait-a/i }),
    ).toBeNull();
    fireEvent.click(
      within(replaceDialog).getByRole('button', { name: /portrait-b/i }),
    );
    fireEvent.click(
      within(replaceDialog).getByRole('button', { name: 'Use image' }),
    );

    expect(onSelectChange).toHaveBeenCalledTimes(2);
    expect(onSelectChange).toHaveBeenLastCalledWith(portraitB.id);
    expect(
      screen.getByRole('img', { name: 'Bride portrait' }).getAttribute('src'),
    ).toBe(portraitB.url);

    // Remove clears portrait and hides remove button
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Bride portrait' }),
    );
    expect(onSelectChange).toHaveBeenCalledTimes(3);
    expect(onSelectChange).toHaveBeenLastCalledWith(null);
    expect(
      screen.queryByRole('button', { name: 'Remove Bride portrait' }),
    ).toBeNull();
    expect(
      screen
        .getByRole('button', { name: 'Choose or upload Bride portrait' })
        .getAttribute('data-has-photo'),
    ).toBe('false');
  });

  it('supports custom alt text and entourage category', () => {
    render(
      <ControlledAvatar
        initialValue={portraitB.id}
        urls={{ [portraitB.id]: portraitB.url }}
        category="entourage"
        label="member portrait"
        alt="Alex Rivera"
      />,
    );

    const img = screen.getByRole('img', { name: 'Alex Rivera' });
    expect(img.getAttribute('src')).toBe(portraitB.url);
    expect(
      screen.getByRole('button', { name: 'Replace member portrait' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Remove member portrait' }),
    ).toBeTruthy();
  });

  it('renders a graceful fallback when value is set without a resolved URL', () => {
    const missingId = crypto.randomUUID();
    render(<ControlledAvatar initialValue={missingId} urls={{}} images={[]} />);

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Selected')).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Replace Bride portrait' })
        .getAttribute('data-has-photo'),
    ).toBe('true');
    expect(
      screen.getByRole('button', { name: 'Remove Bride portrait' }),
    ).toBeTruthy();
  });

  it('disables trigger and remove controls when disabled is true', () => {
    const onSelectChange = vi.fn();
    render(
      <ControlledAvatar
        initialValue={portraitA.id}
        urls={{ [portraitA.id]: portraitA.url }}
        disabled
        onSelectChange={onSelectChange}
      />,
    );

    const replaceBtn = screen.getByRole('button', {
      name: 'Replace Bride portrait',
    });
    const removeBtn = screen.getByRole('button', {
      name: 'Remove Bride portrait',
    });
    expect(replaceBtn.hasAttribute('disabled')).toBe(true);
    expect(removeBtn.hasAttribute('disabled')).toBe(true);

    fireEvent.click(replaceBtn);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(removeBtn);
    expect(onSelectChange).not.toHaveBeenCalled();
  });

  it('exposes named controls for agents in empty and populated states', () => {
    const { rerender } = render(
      <StorageProvider full={false} images={[portraitA]}>
        <IntegratedPortraitAvatar
          media={{ weddingId, urls: { [portraitA.id]: portraitA.url } }}
          value={null}
          category="partner"
          label="Bride portrait"
          onChange={vi.fn()}
        />
      </StorageProvider>,
    );

    const agent = createAgent();
    expect(expectNamedControls(agent)).toContain(
      'Choose or upload Bride portrait',
    );

    rerender(
      <StorageProvider full={false} images={[portraitA]}>
        <IntegratedPortraitAvatar
          media={{ weddingId, urls: { [portraitA.id]: portraitA.url } }}
          value={portraitA.id}
          category="partner"
          label="Bride portrait"
          onChange={vi.fn()}
        />
      </StorageProvider>,
    );

    const populatedNames = expectNamedControls(agent);
    expect(populatedNames).toContain('Replace Bride portrait');
    expect(populatedNames).toContain('Remove Bride portrait');
  });
});
