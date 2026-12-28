// @vitest-environment jsdom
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

import { FeatureHeader } from '@/components/content/feature-header';
import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';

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
});

describe('FeatureDisplaySettings (#114)', () => {
  it('saves collapsible display title, subtitle, nav label, and banner controls', async () => {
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
      <FeatureDisplaySettings
        item={feature}
        media={{ weddingId: WEDDING_ID, urls: {} }}
      />,
    );

    const trigger = screen.getByRole('button', {
      name: /Display & page settings/i,
    });
    fireEvent.click(trigger);

    fireEvent.change(screen.getByLabelText('Events display title'), {
      target: { value: 'Our Wedding Schedule' },
    });
    fireEvent.change(screen.getByLabelText('Events navigation label'), {
      target: { value: 'Schedule' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Events' }));

    await waitFor(() => {
      expect(saveContentMock).toHaveBeenCalledWith(WEDDING_ID, {
        feature: 'occasions',
        display_title: 'Our Wedding Schedule',
        subtitle: 'Schedule',
        nav_label: 'Schedule',
        show_banner: false,
        banner_media_id: null,
      });
    });
  });
});
