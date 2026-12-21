export interface OccasionSummary {
  id: string;
  title: string;
  visibility: string;
  sort_order: number;
}

export interface MealOptionSummary {
  id: string;
  occasion_id: string;
  label: string;
  is_active: boolean;
  sort_order: number;
}

export interface GuestMealSelection {
  meal_option_id: string;
  quantity: number;
}

export interface GuestRsvpRecord {
  id: string;
  occasion_id: string;
  max_pax: number;
  status: 'pending' | 'attending' | 'declined';
  attending_pax: number | null;
  dietary_notes: string | null;
  responded_at: string | null;
  meals: GuestMealSelection[];
}

export interface GuestRecord {
  id: string;
  display_name: string;
  phone: string | null;
  group_label: string | null;
  rsvp_token: string;
  invitation_sent_at: string | null;
  created_at: string;
  rsvps: GuestRsvpRecord[];
}

export interface GuestFilters {
  search: string;
  group: string;
  occasionId: string;
  status: 'all' | 'pending' | 'attending' | 'declined';
  sent: 'all' | 'sent' | 'unsent';
}

export interface GuestOccasionAssignment {
  occasion_id: string;
  max_pax: number;
}
