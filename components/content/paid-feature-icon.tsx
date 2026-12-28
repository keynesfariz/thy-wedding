import {
  Gift,
  Heart,
  Images,
  MessageSquareHeart,
  Users,
  Video,
} from 'lucide-react';
import { cn } from 'cn';

export function PaidFeatureIcon({
  featureKey,
  className,
}: {
  featureKey: string;
  className?: string;
}) {
  const iconClass = cn('size-4', className);
  switch (featureKey) {
    case 'smart_rsvp':
      return <Users className={iconClass} aria-hidden="true" />;
    case 'love_story':
      return <Heart className={iconClass} aria-hidden="true" />;
    case 'photo_gallery':
      return <Images className={iconClass} aria-hidden="true" />;
    case 'video_embed':
      return <Video className={iconClass} aria-hidden="true" />;
    case 'cash_fund_registry':
      return <Gift className={iconClass} aria-hidden="true" />;
    case 'wishes':
      return <MessageSquareHeart className={iconClass} aria-hidden="true" />;
    default:
      return null;
  }
}
