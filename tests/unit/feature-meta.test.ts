import { describe, expect, it } from 'vitest';
import {
  Gift,
  Heart,
  Images,
  MessageSquareHeart,
  Users,
  Video,
} from 'lucide-react';
import {
  PAID_FEATURE_ICONS,
  getFeatureBannerState,
  getFeatureNavPresentation,
  hasSubpageBanner,
} from '@/lib/content/feature-meta';

describe('feature metadata & canonical icons (#114)', () => {
  it('maps all six optional paid features to their canonical Lucide icons', () => {
    expect(PAID_FEATURE_ICONS).toEqual({
      smart_rsvp: Users,
      love_story: Heart,
      photo_gallery: Images,
      video_embed: Video,
      cash_fund_registry: Gift,
      wishes: MessageSquareHeart,
    });
  });

  it('derives navigation presentation for disabled, unpaid, paid, and pending items', () => {
    expect(
      getFeatureNavPresentation({
        feature_key: 'love_story',
        enabled: false,
        billing_status: 'unpaid',
        is_paid_feature: true,
      }),
    ).toEqual({
      status: 'disabled',
      tooltip: 'Disabled — open to turn on or review draft',
    });

    expect(
      getFeatureNavPresentation({
        feature_key: 'love_story',
        enabled: true,
        billing_status: 'unpaid',
        is_paid_feature: true,
      }),
    ).toEqual({
      status: 'unpaid',
      tooltip: 'Unpaid draft — pay before publishing',
    });

    expect(
      getFeatureNavPresentation({
        feature_key: 'love_story',
        enabled: true,
        billing_status: 'paid',
        is_paid_feature: true,
      }),
    ).toEqual({ status: 'normal' });

    expect(
      getFeatureNavPresentation({
        feature_key: 'love_story',
        enabled: true,
        billing_status: 'pending_verification',
        is_paid_feature: true,
      }),
    ).toEqual({ status: 'normal' });
  });

  it('derives compact banner state for disabled, unpaid, pending, and active features', () => {
    expect(
      getFeatureBannerState(
        {
          enabled: false,
          billing_status: 'unpaid',
          is_paid_feature: true,
        },
        true,
      ),
    ).toMatchObject({
      kind: 'disabled',
      showBillingLink: true,
    });

    expect(
      getFeatureBannerState(
        {
          enabled: false,
          billing_status: 'unpaid',
          is_paid_feature: true,
        },
        false,
      ),
    ).toMatchObject({
      kind: 'disabled',
      showBillingLink: true,
    });

    expect(
      getFeatureBannerState(
        {
          enabled: true,
          billing_status: 'unpaid',
          is_paid_feature: true,
        },
        true,
      ),
    ).toMatchObject({
      kind: 'unpaid',
      showBillingLink: true,
    });

    expect(
      getFeatureBannerState(
        {
          enabled: true,
          billing_status: 'pending_verification',
          is_paid_feature: true,
        },
        true,
      ),
    ).toMatchObject({
      kind: 'pending_verification',
      showBillingLink: true,
    });

    expect(
      getFeatureBannerState(
        {
          enabled: true,
          billing_status: 'paid',
          is_paid_feature: true,
        },
        true,
      ),
    ).toBeNull();

    expect(
      getFeatureBannerState(
        {
          enabled: true,
          billing_status: 'free',
          is_paid_feature: false,
        },
        false,
      ),
    ).toBeNull();
  });

  it('identifies which features support subpage banners', () => {
    expect(hasSubpageBanner('occasions')).toBe(true);
    expect(hasSubpageBanner('smart_rsvp')).toBe(true);
    expect(hasSubpageBanner('cash_fund_registry')).toBe(true);
    expect(hasSubpageBanner('faq')).toBe(true);
    expect(hasSubpageBanner('hero')).toBe(false);
    expect(hasSubpageBanner('love_story')).toBe(false);
  });
});
