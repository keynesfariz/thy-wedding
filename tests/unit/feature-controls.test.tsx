// @vitest-environment jsdom
import { Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import type { Tables } from '@/lib/supabase/database.types';
import { expectNamedControls } from './agent-controls';

const { saveContentMock, refreshMock } = vi.hoisted(() => ({
  saveContentMock: vi.fn(),
  refreshMock: vi.fn(),
}));

vi.mock('@/lib/content/actions', () => ({
  saveContent: (...args: unknown[]) => saveContentMock(...args),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

import { Download, Plus, Settings2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FeatureHeader } from '@/components/content/feature-header';

HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent:
      '[popover]:not([hidden]) { display: block !important } [hidden] { display: none !important }',
  }),
);

const WEDDING_ID = '00000000-0000-4000-8000-000000000001';

function makeFeature(
  overrides: Partial<Tables<'wedding_features'>> = {},
): Tables<'wedding_features'> {
  return {
    id: 'feat-love_story',
    wedding_id: WEDDING_ID,
    feature_key: 'love_story',
    is_paid_feature: true,
    enabled: false,
    billing_status: 'unpaid',
    sort_order: 6,
    display_title: 'Our Story',
    subtitle: 'How we met',
    nav_label: '',
    banner_media_id: null,
    show_banner: false,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(cleanup);

describe('FeatureHeader & FeatureVisibilitySwitch (#114)', () => {
  it('renders server-derived disabled banner with billing link and updates in place on toggle', async () => {
    saveContentMock.mockResolvedValue(null);
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        description="Share milestones from your story."
        feature={makeFeature({ enabled: false, billing_status: 'unpaid' })}
        owner
      />,
    );

    expect(screen.getByText('Feature disabled')).toBeTruthy();
    const billingLink = screen.getByRole('link', {
      name: /Billing & Features/i,
    });
    expect(billingLink.getAttribute('href')).toBe(
      `/dashboard/weddings/${WEDDING_ID}/billing`,
    );

    const toggle = screen.getByRole('switch', { name: 'Show Love Story' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(saveContentMock).toHaveBeenCalledWith(WEDDING_ID, {
        feature: 'love_story',
        enabled: true,
      });
    });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Unpaid draft')).toBeTruthy();
    expect(refreshMock).toHaveBeenCalled();

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('rolls back switch and banner state when saveContent fails', async () => {
    saveContentMock.mockResolvedValue('Unable to save. Please try again.');
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: false, billing_status: 'unpaid' })}
        owner
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Show Love Story' });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Unable to save. Please try again.',
      );
    });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Feature disabled')).toBeTruthy();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('locks paid feature switch for Collaborator with Owner only cue', () => {
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: false, billing_status: 'unpaid' })}
        owner={false}
      />,
    );

    const toggle = screen.getByRole('switch', {
      name: 'Show Love Story',
    }) as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(screen.getByText('Owner only')).toBeTruthy();

    fireEvent.click(toggle);
    expect(saveContentMock).not.toHaveBeenCalled();
  });

  it('locks feature switch during pending_verification and shows pending banner', () => {
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({
          enabled: true,
          billing_status: 'pending_verification',
        })}
        owner
      />,
    );

    const toggle = screen.getByRole('switch', {
      name: 'Show Love Story',
    }) as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(screen.getByText('Payment pending verification')).toBeTruthy();

    fireEvent.click(toggle);
    expect(saveContentMock).not.toHaveBeenCalled();
  });

  it('requires AlertDialog confirmation before disabling a paid feature', async () => {
    saveContentMock.mockResolvedValue(null);
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: true, billing_status: 'paid' })}
        owner
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Show Love Story' });
    fireEvent.click(toggle);

    expect(saveContentMock).not.toHaveBeenCalled();
    expect(screen.getByText('Disable Love Story?')).toBeTruthy();

    // Cancel keeps it enabled
    fireEvent.click(
      screen.getByRole('button', { name: 'Cancel', hidden: true }),
    );
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(saveContentMock).not.toHaveBeenCalled();

    // Re-open and confirm
    fireEvent.click(toggle);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Disable Feature (No Refund)',
        hidden: true,
      }),
    );

    await waitFor(() => {
      expect(saveContentMock).toHaveBeenCalledWith(WEDDING_ID, {
        feature: 'love_story',
        enabled: false,
      });
    });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
  });

  it('renders amber warning surface + semantic icon for unpaid and pending_verification banners, and muted dashed surface + EyeOff for disabled banner', () => {
    const { rerender } = render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: false, billing_status: 'unpaid' })}
        owner
      />,
    );

    const disabledBanner = screen.getByRole('status');
    expect(disabledBanner.getAttribute('data-feature-banner')).toBe('disabled');
    expect(disabledBanner.getAttribute('data-banner-tone')).toBe('muted');
    expect(disabledBanner.className).toContain('border-dashed');
    expect(disabledBanner.className).toContain('bg-muted/40');
    expect(
      disabledBanner.querySelector('[data-banner-icon="disabled"]'),
    ).toBeTruthy();

    rerender(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: true, billing_status: 'unpaid' })}
        owner
      />,
    );

    const unpaidBanner = screen.getByRole('status');
    expect(unpaidBanner.getAttribute('data-feature-banner')).toBe('unpaid');
    expect(unpaidBanner.getAttribute('data-banner-tone')).toBe('warning');
    expect(unpaidBanner.className).toContain('border-warning/40');
    expect(unpaidBanner.className).toContain('bg-warning/10');
    expect(
      unpaidBanner.querySelector('[data-banner-icon="unpaid"]'),
    ).toBeTruthy();

    rerender(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({
          enabled: true,
          billing_status: 'pending_verification',
        })}
        owner
      />,
    );

    const pendingBanner = screen.getByRole('status');
    expect(pendingBanner.getAttribute('data-feature-banner')).toBe(
      'pending_verification',
    );
    expect(pendingBanner.getAttribute('data-banner-tone')).toBe('warning');
    expect(pendingBanner.className).toContain('border-warning/40');
    expect(pendingBanner.className).toContain('bg-warning/10');
    expect(
      pendingBanner.querySelector('[data-banner-icon="pending_verification"]'),
    ).toBeTruthy();
  });
});

describe('FeatureHeader canonical action order (#178)', () => {
  it('enforces canonical top-right action order with MoreHorizontal dropdown for 2+ secondary actions and unlabeled visibility switch with tooltip', async () => {
    const onImport = vi.fn();
    const onExport = vi.fn();
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Guests & RSVP"
        feature={makeFeature({
          feature_key: 'smart_rsvp',
          enabled: true,
          billing_status: 'paid',
        })}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
        primaryAction={
          <Button type="button" size="sm">
            <Plus data-icon="inline-start" aria-hidden="true" />
            Add Guest
          </Button>
        }
        secondaryActions={[
          { label: 'Import CSV', icon: Upload, onSelect: onImport },
          {
            label: 'Export CSV',
            icon: Download,
            onSelect: onExport,
            disabled: true,
          },
        ]}
      />,
    );

    const primary = screen.getByRole('button', { name: 'Add Guest' });
    const more = screen.getByRole('button', { name: 'More actions' });
    const settings = screen.getByRole('button', {
      name: 'Display & page settings',
    });
    const toggle = screen.getByRole('switch', { name: 'Show Smart RSVP' });

    // Canonical left-to-right DOM order: primary -> MoreHorizontal -> SlidersHorizontal -> Switch
    expect(
      primary.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      more.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      settings.compareDocumentPosition(toggle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Header switch is visually unlabeled (no visible <label> text) and explains state in a Tooltip
    expect(screen.queryByText('Show Smart RSVP')).toBeNull();
    const settingsTooltip = document.getElementById(
      settings.getAttribute('aria-describedby')!,
    );
    expect(settingsTooltip?.textContent).toBe('Display & page settings');

    const switchTrigger = toggle.closest('[data-slot="tooltip-trigger"]');
    expect(switchTrigger).toBeTruthy();
    const switchTooltip = document.getElementById(
      switchTrigger!.getAttribute('aria-describedby')!,
    );
    expect(switchTooltip?.textContent).toContain('Shown on invitation');

    // Open More actions dropdown and trigger Import CSV; Export CSV stays disabled
    fireEvent.click(more);
    const importItem = screen.getByRole('menuitem', { name: 'Import CSV' });
    const exportItem = screen.getByRole('menuitem', { name: 'Export CSV' });
    expect(exportItem.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(importItem);
    expect(onImport).toHaveBeenCalledTimes(1);

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('renders a single secondary action as a direct icon-only button with tooltip instead of a dropdown', () => {
    const onSettings = vi.fn();
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Events"
        feature={makeFeature({
          feature_key: 'occasions',
          is_paid_feature: false,
          billing_status: 'free',
          enabled: true,
        })}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
        primaryAction={
          <Button id="add-event-btn" type="button" size="sm">
            <Plus data-icon="inline-start" aria-hidden="true" />
            Add event
          </Button>
        }
        secondaryActions={[
          {
            id: 'general-settings-btn',
            label: 'General Settings',
            icon: Settings2,
            onSelect: onSettings,
          },
        ]}
      />,
    );

    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
    const primary = screen.getByRole('button', { name: 'Add event' });
    const secondary = screen.getByRole('button', { name: 'General Settings' });
    const displaySettings = screen.getByRole('button', {
      name: 'Display & page settings',
    });
    const toggle = screen.getByRole('switch', { name: 'Show Events' });

    expect(secondary.id).toBe('general-settings-btn');
    expect(secondary.textContent?.trim()).toBe('');
    const tooltip = document.getElementById(
      secondary.getAttribute('aria-describedby')!,
    );
    expect(tooltip?.textContent).toBe('General Settings');

    expect(
      primary.compareDocumentPosition(secondary) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      secondary.compareDocumentPosition(displaySettings) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      displaySettings.compareDocumentPosition(toggle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(secondary);
    expect(onSettings).toHaveBeenCalledTimes(1);

    const agent = createAgent();
    expectNamedControls(agent);
  });

  it('closes the More actions dropdown when hidden and restored under React <Activity>', () => {
    const view = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <FeatureHeader
          weddingId={WEDDING_ID}
          title="Guests & RSVP"
          feature={makeFeature({
            feature_key: 'smart_rsvp',
            enabled: true,
            billing_status: 'paid',
          })}
          media={{ weddingId: WEDDING_ID, urls: {} }}
          owner
          secondaryActions={[
            { label: 'Import CSV', icon: Upload, onSelect: vi.fn() },
            { label: 'Export CSV', icon: Download, onSelect: vi.fn() },
          ]}
        />
      </Activity>
    );

    const page = render(view('visible'));
    const more = screen.getByRole('button', { name: 'More actions' });
    fireEvent.click(more);
    expect(screen.getByRole('menuitem', { name: 'Import CSV' })).toBeTruthy();

    page.rerender(view('hidden'));
    page.rerender(view('visible'));

    expect(screen.queryByRole('menuitem', { name: 'Import CSV' })).toBeNull();
    expect(
      screen
        .getByRole('button', { name: 'More actions' })
        .getAttribute('aria-expanded'),
    ).toBe('false');
  });
});

describe('DisplaySettingsDrawer (#178)', () => {
  it('opens Display & page settings right-side Sheet with standardized horizontal footer and saves display fields', async () => {
    saveContentMock.mockResolvedValue(null);
    const feature = makeFeature({
      feature_key: 'occasions',
      is_paid_feature: false,
      billing_status: 'free',
      enabled: true,
      display_title: 'Events',
      subtitle: 'Schedule',
      nav_label: 'Events',
      show_banner: false,
      banner_media_id: null,
    });

    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Events"
        feature={feature}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    // Drawer is closed initially
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'Display & page settings' }),
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('data-side')).toBe('right');
    const footer = dialog.querySelector('[data-slot="sheet-footer"]');
    expect(footer).toBeTruthy();
    expect(footer!.className).toContain('flex-row');
    expect(footer!.className).toContain('justify-end');
    expect(footer!.className).toContain('gap-2');
    expect(footer!.className).toContain('border-t');

    fireEvent.change(screen.getByLabelText('Events display title'), {
      target: { value: 'Our Wedding Schedule' },
    });
    fireEvent.change(screen.getByLabelText('Events navigation label'), {
      target: { value: 'Schedule' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Events' }));

    await waitFor(() => {
      expect(screen.getByText('Events saved')).toBeTruthy();
      expect(
        (screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);
    });
    expect(saveContentMock).toHaveBeenCalledWith(WEDDING_ID, {
      feature: 'occasions',
      display_title: 'Our Wedding Schedule',
      subtitle: 'Schedule',
      nav_label: 'Schedule',
      show_banner: false,
      banner_media_id: null,
    });

    const agent = createAgent();
    expectNamedControls(agent);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('syncs visibility between header switch, drawer explained toggle, FeatureStatusBanner, paid confirmation, and locks', async () => {
    saveContentMock.mockResolvedValue(null);
    const { rerender } = render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: true, billing_status: 'paid' })}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    const headerSwitch = screen.getByRole('switch', {
      name: 'Show Love Story',
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Display & page settings' }),
    );

    const drawerSwitch = screen.getByRole('switch', {
      name: 'Show on invitation',
    });
    expect(headerSwitch.getAttribute('aria-checked')).toBe('true');
    expect(drawerSwitch.getAttribute('aria-checked')).toBe('true');

    // Disabling paid feature from inside the drawer requires AlertDialog confirmation
    fireEvent.click(drawerSwitch);
    expect(saveContentMock).not.toHaveBeenCalled();
    expect(screen.getByText('Disable Love Story?')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Disable Feature (No Refund)',
        hidden: true,
      }),
    );

    await waitFor(() => {
      expect(saveContentMock).toHaveBeenCalledWith(WEDDING_ID, {
        feature: 'love_story',
        enabled: false,
      });
      expect((headerSwitch as HTMLButtonElement).disabled).toBe(false);
    });
    expect(headerSwitch.getAttribute('aria-checked')).toBe('false');
    expect(drawerSwitch.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Feature disabled')).toBeTruthy();

    // Re-enabling from the header switch syncs drawer toggle and hides banner
    fireEvent.click(headerSwitch);
    await waitFor(() => {
      expect(saveContentMock).toHaveBeenCalledWith(WEDDING_ID, {
        feature: 'love_story',
        enabled: true,
      });
      expect((headerSwitch as HTMLButtonElement).disabled).toBe(false);
    });
    expect(headerSwitch.getAttribute('aria-checked')).toBe('true');
    expect(drawerSwitch.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByText('Feature disabled')).toBeNull();

    // Pending verification lock disables both header & drawer switches
    rerender(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({
          enabled: true,
          billing_status: 'pending_verification',
        })}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );
    expect(
      (
        screen.getByRole('switch', {
          name: 'Show Love Story',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole('switch', {
          name: 'Show on invitation',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    // Collaborator lock disables both header & drawer switches
    rerender(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: false, billing_status: 'unpaid' })}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner={false}
      />,
    );
    expect(
      (
        screen.getByRole('switch', {
          name: 'Show Love Story',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole('switch', {
          name: 'Show on invitation',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('rolls back both header and drawer switches when toggling from inside the drawer fails', async () => {
    saveContentMock.mockResolvedValue('Visibility save failed.');
    render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Love Story"
        feature={makeFeature({ enabled: false, billing_status: 'unpaid' })}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Display & page settings' }),
    );
    const headerSwitch = screen.getByRole('switch', {
      name: 'Show Love Story',
    });
    const drawerSwitch = screen.getByRole('switch', {
      name: 'Show on invitation',
    });

    fireEvent.click(drawerSwitch);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'Visibility save failed.',
      );
    });
    expect(headerSwitch.getAttribute('aria-checked')).toBe('false');
    expect(drawerSwitch.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Feature disabled')).toBeTruthy();
  });

  function renderEventsDrawer() {
    const initialFeature = makeFeature({
      feature_key: 'occasions',
      is_paid_feature: false,
      billing_status: 'free',
      enabled: true,
      display_title: 'Events',
      subtitle: 'Schedule',
      nav_label: 'Events',
      show_banner: false,
      banner_media_id: null,
    });

    const { rerender } = render(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Events"
        feature={initialFeature}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    const openDrawer = () =>
      fireEvent.click(
        screen.getByRole('button', { name: 'Display & page settings' }),
      );

    return { openDrawer, rerender, initialFeature };
  }

  it('clears saved status when reopening Events settings', async () => {
    saveContentMock.mockResolvedValue(null);
    const { openDrawer } = renderEventsDrawer();
    openDrawer();
    fireEvent.click(screen.getByRole('button', { name: 'Save Events' }));
    await waitFor(() => {
      expect(screen.getByText('Events saved')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty(
        'disabled',
        false,
      );
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(
      () => {
        expect(screen.queryByRole('dialog')).toBeNull();
      },
      { timeout: 5000 },
    );

    openDrawer();
    expect(screen.queryByText('Events saved')).toBeNull();
  });

  it('discards draft fields when cancelling Events settings', async () => {
    const { openDrawer } = renderEventsDrawer();
    openDrawer();
    fireEvent.change(screen.getByLabelText('Events display title'), {
      target: { value: 'Unsaved Draft Title' },
    });
    fireEvent.change(screen.getByLabelText('Events subtitle'), {
      target: { value: 'Unsaved Subtitle' },
    });
    fireEvent.change(screen.getByLabelText('Events navigation label'), {
      target: { value: 'Unsaved Nav' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Show Events banner' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(
      () => {
        expect(screen.queryByRole('dialog')).toBeNull();
      },
      { timeout: 5000 },
    );

    openDrawer();
    expect(
      (screen.getByLabelText('Events display title') as HTMLInputElement).value,
    ).toBe('Events');
    expect(
      (screen.getByLabelText('Events subtitle') as HTMLInputElement).value,
    ).toBe('Schedule');
    expect(
      (screen.getByLabelText('Events navigation label') as HTMLInputElement)
        .value,
    ).toBe('Events');
    expect(
      screen
        .getByRole('switch', { name: 'Show Events banner' })
        .getAttribute('aria-checked'),
    ).toBe('false');
  });

  it('loads updated Events settings after dismissing a draft with Close', async () => {
    const { openDrawer, rerender, initialFeature } = renderEventsDrawer();
    openDrawer();
    fireEvent.change(screen.getByLabelText('Events display title'), {
      target: { value: 'Dismissed Draft Title' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    rerender(
      <FeatureHeader
        weddingId={WEDDING_ID}
        title="Events"
        feature={{
          ...initialFeature,
          display_title: 'Updated Schedule',
          subtitle: 'Updated details',
          nav_label: 'Timetable',
          show_banner: true,
        }}
        media={{ weddingId: WEDDING_ID, urls: {} }}
        owner
      />,
    );

    openDrawer();
    expect(
      (screen.getByLabelText('Events display title') as HTMLInputElement).value,
    ).toBe('Updated Schedule');
    expect(
      (screen.getByLabelText('Events subtitle') as HTMLInputElement).value,
    ).toBe('Updated details');
    expect(
      (screen.getByLabelText('Events navigation label') as HTMLInputElement)
        .value,
    ).toBe('Timetable');
    expect(
      screen
        .getByRole('switch', { name: 'Show Events banner' })
        .getAttribute('aria-checked'),
    ).toBe('true');
  });
});
