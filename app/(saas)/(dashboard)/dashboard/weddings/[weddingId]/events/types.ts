import type { Tables } from '@/lib/supabase/database.types';
import type { sections } from '@/lib/events/schema';
export type Occasion = Tables<'occasions'>;
export type Save = (change: Change) => void;
export type Change = {
  kind:
    | 'create'
    | 'core'
    | 'meal'
    | 'labels'
    | 'dress'
    | keyof typeof sections
    | 'pin'
    | 'delete'
    | 'removeMeal'
    | 'order';
  value?: unknown;
  event?: string;
  option?: string;
  ids?: string[];
};
