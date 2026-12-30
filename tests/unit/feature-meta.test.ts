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
  FEATURE_PAGE_NAMES,
  NAV_PATH_TO_FEATURE_KEY,
  PAID_FEATURE_ICONS,
  getFeatureBannerState,
  getFeatureNavPresentation,
  hasSubpageBanner,
} from '@/lib/content/feature-meta';

describe('feature metadata & canonical icons (#114, #176)', () => {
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

  it('maps all toggleable free and paid sidebar routes to feature keys and uses canonical page names', () => {
    expect(NAV_PATH_TO_FEATURE_KEY).toEqual({
      partners: 'couple_intro',
      entourage: 'entourage',
      'love-story': 'love_story',
      events: 'occasions',
      gallery: 'photo_gallery',
      video: 'video_embed',
      gifts: 'cash_fund_registry',
      faqs: 'faq',
      guests: 'smart_rsvp',
      wishes: 'wishes',
    });
    expect(FEATURE_PAGE_NAMES.cash_fund_registry).toBe('Cash Fund & Registry');
    expect(FEATURE_PAGE_NAMES.faq).toBe('FAQ');
  });

  it('derives navigation presentation for free, disabled, unpaid, paid, and pending items with disabled precedence', () => {
    expect(
      getFeatureNavPresentation({
        feature_key: 'couple_intro',
        enabled: false,
        billing_status: 'free',
        is_paid_feature: false,
      }),
    ).toEqual({
      status: 'disabled',
      tooltip: 'Disabled — open to turn on or review draft',
    });

    expect(
      getFeatureNavPresentation({
        feature_key: 'couple_intro',
        enabled: true,
        billing_status: 'free',
        is_paid_feature: false,
      }),
    ).toEqual({ status: 'normal' });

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
        enabled: false,
        billing_status: 'paid',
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
