import {
  Gift,
  Heart,
  Images,
  MessageSquareHeart,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react';
import type { PAID_FEATURE_KEYS } from '@/lib/billing/payment-instructions';

type PaidFeatureKey = (typeof PAID_FEATURE_KEYS)[number];

export const PAID_FEATURE_ICONS: Record<PaidFeatureKey, LucideIcon> = {
  smart_rsvp: Users,
  love_story: Heart,
  photo_gallery: Images,
  video_embed: Video,
  cash_fund_registry: Gift,
  wishes: MessageSquareHeart,
};

export const FEATURE_PAGE_NAMES: Record<string, string> = {
  hero: 'Home',
  occasions: 'Events',
  smart_rsvp: 'RSVP',
  cash_fund_registry: 'Cash Fund & Registry',
  faq: 'FAQ',
};

export const FEATURE_NAMES: Record<string, string> = {
  ...FEATURE_PAGE_NAMES,
  hero: 'Hero',
  opening_cover: 'Opening cover',
  couple_intro: 'Couple introduction',
  entourage: 'Entourage',
  countdown: 'Countdown',
  footer: 'Footer',
  love_story: 'Love Story',
  photo_gallery: 'Photo Gallery',
  video_embed: 'Video Embed',
  smart_rsvp: 'Smart RSVP',
  cash_fund_registry: 'Cash Fund & Registry',
  wishes: 'Wishes',
};

export const NAV_PATH_TO_FEATURE_KEY: Record<string, string> = {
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
};

export function hasSubpageBanner(featureKey: string): boolean {
  return Boolean(FEATURE_PAGE_NAMES[featureKey] && featureKey !== 'hero');
}

export type FeatureNavState = {
  feature_key: string;
  enabled: boolean;
  billing_status: string;
  is_paid_feature: boolean;
};

type FeatureNavStatus = 'disabled' | 'unpaid' | 'normal';

type FeatureNavPresentation = {
  status: FeatureNavStatus;
  tooltip?: string;
};

export function getFeatureNavPresentation(
  state: FeatureNavState | undefined,
): FeatureNavPresentation {
  if (!state) return { status: 'normal' };
  if (!state.enabled) {
    return {
      status: 'disabled',
      tooltip: 'Disabled — open to turn on or review draft',
    };
  }
  if (state.is_paid_feature && state.billing_status === 'unpaid') {
    return {
      status: 'unpaid',
      tooltip: 'Unpaid draft — pay before publishing',
    };
  }
  return { status: 'normal' };
}

type FeatureBannerKind = 'disabled' | 'unpaid' | 'pending_verification';

export type FeatureBannerState = {
  kind: FeatureBannerKind;
  title: string;
  description: string;
  showBillingLink: boolean;
};

function getDisabledDescription(
  isPaidFeature: boolean,
  billingStatus: string,
  owner: boolean,
): string {
  if (!isPaidFeature) {
    return 'Turn the switch on above to show this section on your invitation.';
  }
  if (!owner) {
    return 'Only the wedding owner can enable paid features.';
  }
  if (billingStatus === 'paid') {
    return 'Paid status is preserved. Turn it back on anytime without paying again.';
  }
  return 'You can draft content now and enable or pay for this feature before publishing.';
}

export function getFeatureBannerState(
  feature: Pick<
    FeatureNavState,
    'enabled' | 'billing_status' | 'is_paid_feature'
  >,
  owner: boolean,
): FeatureBannerState | null {
  if (feature.billing_status === 'pending_verification') {
    return {
      kind: 'pending_verification',
      title: 'Payment pending verification',
      description:
        'Visibility is locked until the pending billing order is verified or cancelled.',
      showBillingLink: true,
    };
  }
  if (!feature.enabled) {
    return {
      kind: 'disabled',
      title: 'Feature disabled',
      description: getDisabledDescription(
        feature.is_paid_feature,
        feature.billing_status,
        owner,
      ),
      showBillingLink: feature.is_paid_feature,
    };
  }
  if (feature.is_paid_feature && feature.billing_status === 'unpaid') {
    return {
      kind: 'unpaid',
      title: 'Unpaid draft',
      description: owner
        ? 'Guests will not see this feature until payment is completed in Billing & Features.'
        : 'The wedding owner must pay for this feature in Billing & Features before guests can see it.',
      showBillingLink: true,
    };
  }
  return null;
}
