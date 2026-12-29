export interface OccasionSummary {
  id: string;
  title: string;
  visibility: string;
  start_at?: string;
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

export const rsvpStatusOptions = [
  { value: 'all', label: 'All statuses' },
  { value: 'attending', label: 'Attending' },
  { value: 'pending', label: 'Awaiting RSVP' },
  { value: 'declined', label: 'Declined' },
] as const;

export const invitationSentOptions = [
  { value: 'all', label: 'All sent states' },
  { value: 'sent', label: 'Sent' },
  { value: 'unsent', label: 'Not sent' },
] as const;

export interface GuestFilters {
  search: string;
  group: string;
  occasionId: string;
  status: (typeof rsvpStatusOptions)[number]['value'];
  sent: (typeof invitationSentOptions)[number]['value'];
}

export interface GuestOccasionAssignment {
  occasion_id: string;
  max_pax: number;
}
