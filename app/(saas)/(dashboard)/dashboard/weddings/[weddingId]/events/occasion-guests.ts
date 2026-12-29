export type EventGuestRow = {
  id: string;
  display_name: string;
  group_label: string | null;
  status: 'pending' | 'attending' | 'declined';
  max_pax: number;
  attending_pax: number | null;
};

type RawGuest = {
  id: string;
  display_name: string;
  group_label: string | null;
};

type RawOccasionRsvp = {
  guest_id: string;
  occasion_id: string;
  status: string;
  max_pax: number;
  attending_pax: number | null;
};

export function groupOccasionGuests(
  guests: RawGuest[],
  rsvps: RawOccasionRsvp[],
): Record<string, EventGuestRow[]> {
  const guestById = new Map(guests.map((g) => [g.id, g]));
  const byOccasion: Record<string, EventGuestRow[]> = {};
  for (const rsvp of rsvps) {
    const guest = guestById.get(rsvp.guest_id);
    if (!guest) continue;
    const list = (byOccasion[rsvp.occasion_id] ??= []);
    list.push({
      id: guest.id,
      display_name: guest.display_name,
      group_label: guest.group_label,
      status: rsvp.status as EventGuestRow['status'],
      max_pax: rsvp.max_pax,
      attending_pax: rsvp.attending_pax,
    });
  }
  for (const list of Object.values(byOccasion)) {
    list.sort((a, b) => a.display_name.localeCompare(b.display_name));
  }
  return byOccasion;
}
