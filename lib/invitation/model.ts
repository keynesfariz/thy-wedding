import type { Tables } from '@/lib/supabase/database.types';
import type { z } from 'zod';
import type * as content from '@/lib/content/schema';
import type { video } from '@/lib/content/video';
export type Page = 'home' | 'events' | 'rsvp' | 'gifts' | 'faq';
export type Wish = Pick<
  Tables<'wishes'>,
  'id' | 'author_name' | 'message' | 'couple_reply'
>;
type Feature = z.infer<typeof content.featureMetadata> & {
  feature_key: string;
};
export type WeddingInvitationViewModel = Pick<
  Tables<'weddings'>,
  | 'id'
  | 'slug'
  | 'default_timezone'
  | 'hero_media_id'
  | 'logo_media_id'
  | 'og_image_media_id'
  | 'opening_cover_enabled'
  | 'logo_adapt_monochrome'
  | 'primary_countdown_occasion_id'
  | 'default_dress_code'
  | 'occasion_labels'
  | 'rsvp_deadline'
> & {
  locale: 'en' | 'id';
  published_design_version_id?: string;
  fonts: string[];
  features: Partial<Record<string, Feature>>;
  media: Record<string, string>;
  partners: z.infer<typeof content.partners>;
  entourage: z.infer<typeof content.entourage>;
  gallery_items: z.infer<typeof content.gallery>;
  love_story_items: z.infer<typeof content.loveStory>;
  quote: z.infer<typeof content.quote>;
  video_embed: z.infer<typeof video>;
  gifts_config: z.infer<typeof content.gifts>;
  occasions: Tables<'occasions'>[];
  faqs: Pick<
    Tables<'faqs'>,
    'id' | 'question' | 'answer' | 'occasion_id' | 'category' | 'sort_order'
  >[];
};
export type GuestPersonalizationContext = {
  name: string;
  invalid: boolean;
  query: string;
  rsvps:
    | Pick<
        Tables<'guest_occasion_rsvps'>,
        'occasion_id' | 'status' | 'attending_pax' | 'max_pax'
      >[]
    | null;
};

export type InvitationView = {
  wedding: WeddingInvitationViewModel;
  guest: GuestPersonalizationContext | null;
};
