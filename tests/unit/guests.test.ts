import { describe, expect, it } from 'vitest';
import { generateRsvpToken, RSVP_TOKEN_REGEX } from '@/lib/guests/token';
import {
  buildBaseToUrl,
  buildInviteUrl,
  buildWhatsappUrl,
  defaultWhatsappTemplate,
  formatCoupleNames,
  interpolateWhatsappTemplate,
  normalizeWhatsappPhone,
  sanitizeToName,
} from '@/lib/guests/links';
import {
  buildCsvTemplate,
  buildGuestsExportCsv,
  escapeCsvCell,
  validateCsvImport,
} from '@/lib/guests/csv';
import {
  computeGuestKpis,
  computeOccasionBreakdown,
  filterGuests,
  formatGuestStatusLabel,
  formatRsvpStatusLabel,
  resolveGuestStatus,
} from '@/lib/guests/summary';
import {
  guestInputSchema,
  importBatchSchema,
  whatsappTemplateSchema,
} from '@/lib/guests/schema';
import {
  rsvpStatusOptions,
  type GuestRecord,
  type MealOptionSummary,
  type OccasionSummary,
} from '@/lib/guests/types';

describe('RSVP Token generation', () => {
  it('generates unique 12-character base62 tokens matching ^[A-Za-z0-9]{12}$', () => {
    const tokens = new Set(
      Array.from({ length: 50 }, () => generateRsvpToken()),
    );
    expect(tokens.size).toBe(50);
    for (const token of tokens) {
      expect(token).toMatch(RSVP_TOKEN_REGEX);
      expect(token).toHaveLength(12);
    }
  });

  it('uses unbiased rejection sampling by skipping bytes >= 248', () => {
    // 248..255 must be rejected; 0 -> '0', 10 -> 'A', 36 -> 'a', 61 -> 'z', 62 -> '0'
    const chunks = [
      new Uint8Array([248, 249, 250, 251, 252, 253, 254, 255, 0, 10, 36, 61]),
      new Uint8Array([62, 72, 98, 123, 124, 186, 247, 1, 2, 3, 4, 5]),
    ];
    let index = 0;
    const token = generateRsvpToken(
      () => chunks[index++] ?? new Uint8Array(12),
    );
    // Valid bytes in order: 0 ('0'), 10 ('A'), 36 ('a'), 61 ('z'),
    // 62%62=0 ('0'), 72%62=10 ('A'), 98%62=36 ('a'), 123%62=61 ('z'),
    // 124%62=0 ('0'), 186%62=0 ('0'), 247%62=61 ('z'), 1 ('1')
    expect(token).toBe('0Aaz0Aaz00z1');
  });
});

describe('Invitation links and WhatsApp template interpolation', () => {
  it('sanitizes ?to= guest names by stripping control/zero-width chars and capping at 80 code points', () => {
    expect(sanitizeToName('  Budi\u200B & \u202ESiti\n\t ')).toBe(
      'Budi & Siti',
    );
    const longName = '🎉'.repeat(90);
    expect(Array.from(sanitizeToName(longName))).toHaveLength(80);
    expect(sanitizeToName('  \u200B\uFEFF  ')).toBe('');
  });

  it('builds personalized ?invite= and Base ?to= URLs cleanly', () => {
    expect(buildInviteUrl('https://thy.id', 'ayu-budi', 'Ab12Cd34Ef56')).toBe(
      'https://thy.id/wedding/ayu-budi?invite=Ab12Cd34Ef56',
    );
    expect(buildBaseToUrl('https://thy.id', 'ayu-budi', 'Budi & Family')).toBe(
      'https://thy.id/wedding/ayu-budi?to=Budi%20%26%20Family',
    );
    expect(buildBaseToUrl('https://thy.id', 'ayu-budi', '   ')).toBe(
      'https://thy.id/wedding/ayu-budi',
    );
  });

  it('formats couple names from partners JSON with slug fallback', () => {
    expect(
      formatCoupleNames(
        [
          { nickname: 'Ayu', full_name: 'Ayu Lestari' },
          { nickname: 'Budi', full_name: 'Budi Santoso' },
        ],
        'ayu-budi',
      ),
    ).toBe('Ayu & Budi');
    expect(formatCoupleNames([], 'ayu-budi')).toBe('ayu-budi');
  });

  it('interpolates WhatsApp templates and normalizes phone numbers for wa.me', () => {
    const message = interpolateWhatsappTemplate(
      'Hi {guest_name}, welcome to {couple_name}! {link}',
      {
        guestName: 'Rina',
        coupleName: 'Ayu & Budi',
        link: 'https://thy.id/wedding/ayu-budi?invite=Ab12Cd34Ef56',
      },
      'en',
    );
    expect(message).toBe(
      'Hi Rina, welcome to Ayu & Budi! https://thy.id/wedding/ayu-budi?invite=Ab12Cd34Ef56',
    );
    expect(defaultWhatsappTemplate('id')).toContain('{guest_name}');
    expect(normalizeWhatsappPhone('0812-3456-7890')).toBe('6281234567890');
    expect(normalizeWhatsappPhone('+65 9123 4567')).toBe('6591234567');
    expect(normalizeWhatsappPhone('')).toBe('');

    expect(buildWhatsappUrl('0812 3456', 'Hello!')).toBe(
      'https://wa.me/628123456?text=Hello!',
    );
    expect(buildWhatsappUrl(null, 'Hello!')).toBe('https://wa.me/?text=Hello!');
  });
});

describe('CSV import validation and formula-safe CSV export', () => {
  const occasions: OccasionSummary[] = [
    {
      id: 'occ-1',
      title: 'Holy Matrimony',
      visibility: 'invite_only',
      sort_order: 0,
    },
    { id: 'occ-2', title: 'Reception', visibility: 'public', sort_order: 1 },
  ];
  const meals: MealOptionSummary[] = [
    {
      id: 'meal-1',
      occasion_id: 'occ-2',
      label: 'Beef',
      is_active: true,
      sort_order: 0,
    },
    {
      id: 'meal-2',
      occasion_id: 'occ-2',
      label: 'Vegan',
      is_active: true,
      sort_order: 1,
    },
  ];

  it('escapes spreadsheet formula prefixes (=, +, -, @, tab, CR) and quotes special chars', () => {
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('-1+1')).toBe("'-1+1");
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(escapeCsvCell('\tmalicious')).toBe("'\tmalicious");
    expect(escapeCsvCell('\rmalicious')).toBe('"\'\rmalicious"');
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell('Normal Name')).toBe('Normal Name');
  });

  it('generates a CSV template aligned with current Occasions and default_max_pax', () => {
    const csv = buildCsvTemplate(occasions, 2);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe(
      'display_name,phone,group_label,Holy Matrimony,Reception',
    );
    expect(lines[1]).toContain('2');
  });

  it('parses CSV rows with quoted commas, validates max_pax and fields, and reports errors/warnings', () => {
    const raw = [
      '\uFEFFdisplay_name,phone,group_label,Holy Matrimony,Reception',
      '"Budi, S.T.",+628123456,Family,2,yes',
      'Siti,,Friends,,',
      ',0812,,1,2',
      'Over Pax,0813,VIP,25,1',
    ].join('\r\n');

    const result = validateCsvImport(raw, occasions, 3);
    expect(result.rows).toHaveLength(4);
    expect(result.validRows).toHaveLength(2);
    expect(result.errorCount).toBe(2);
    expect(result.warningCount).toBe(1);

    expect(result.rows[0]?.display_name).toBe('Budi, S.T.');
    expect(result.rows[0]?.occasions).toEqual([
      { occasion_id: 'occ-1', max_pax: 2 },
      { occasion_id: 'occ-2', max_pax: 3 },
    ]);
    expect(result.rows[1]?.warnings.length).toBeGreaterThan(0);
    expect(result.rows[2]?.errors.length).toBeGreaterThan(0);
    expect(result.rows[3]?.errors.length).toBeGreaterThan(0);
  });

  it('exports guests with per-Occasion attendance, meals, dietary notes, and formula-safe escaping', () => {
    const guests: GuestRecord[] = [
      {
        id: 'g-1',
        display_name: '=Evil Guest',
        phone: '+628123456',
        group_label: '@VIP',
        rsvp_token: 'Ab12Cd34Ef56',
        invitation_sent_at: '2026-05-01T10:00:00Z',
        created_at: '2026-04-01T10:00:00Z',
        rsvps: [
          {
            id: 'r-1',
            occasion_id: 'occ-2',
            max_pax: 3,
            status: 'attending',
            attending_pax: 2,
            dietary_notes: '-No peanuts',
            responded_at: '2026-05-02T10:00:00Z',
            meals: [
              { meal_option_id: 'meal-1', quantity: 1 },
              { meal_option_id: 'meal-2', quantity: 1 },
            ],
          },
        ],
      },
    ];

    const csv = buildGuestsExportCsv(guests, occasions, meals);
    expect(csv).toContain("'=Evil Guest");
    expect(csv).toContain("'+628123456");
    expect(csv).toContain("'@VIP");
    expect(csv).toContain("'-No peanuts");
    expect(csv).toContain('Beef: 1; Vegan: 1');
    expect(csv).toContain('attending,2,3');
  });
});

describe('Guest KPIs, breakdown, filtering, and validation schemas', () => {
  const occasions: OccasionSummary[] = [
    {
      id: 'occ-1',
      title: 'Holy Matrimony',
      visibility: 'invite_only',
      sort_order: 0,
    },
    { id: 'occ-2', title: 'Reception', visibility: 'public', sort_order: 1 },
  ];
  const meals: MealOptionSummary[] = [
    {
      id: 'meal-1',
      occasion_id: 'occ-2',
      label: 'Beef',
      is_active: true,
      sort_order: 0,
    },
    {
      id: 'meal-2',
      occasion_id: 'occ-2',
      label: 'Vegan',
      is_active: true,
      sort_order: 1,
    },
  ];
  const guests: GuestRecord[] = [
    {
      id: 'g-1',
      display_name: 'Ayu Family',
      phone: '0812111111',
      group_label: 'Family',
      rsvp_token: 'Ab12Cd34Ef56',
      invitation_sent_at: '2026-05-01T10:00:00Z',
      created_at: '2026-04-01T10:00:00Z',
      rsvps: [
        {
          id: 'r-1',
          occasion_id: 'occ-1',
          max_pax: 2,
          status: 'attending',
          attending_pax: 2,
          dietary_notes: null,
          responded_at: '2026-05-02T10:00:00Z',
          meals: [],
        },
        {
          id: 'r-2',
          occasion_id: 'occ-2',
          max_pax: 3,
          status: 'attending',
          attending_pax: 3,
          dietary_notes: null,
          responded_at: '2026-05-02T10:00:00Z',
          meals: [
            { meal_option_id: 'meal-1', quantity: 2 },
            { meal_option_id: 'meal-2', quantity: 1 },
          ],
        },
      ],
    },
    {
      id: 'g-2',
      display_name: 'Budi Colleague',
      phone: '0812222222',
      group_label: 'Office',
      rsvp_token: 'Gh78Ij90Kl12',
      invitation_sent_at: null,
      created_at: '2026-04-02T10:00:00Z',
      rsvps: [
        {
          id: 'r-3',
          occasion_id: 'occ-2',
          max_pax: 2,
          status: 'declined',
          attending_pax: null,
          dietary_notes: null,
          responded_at: '2026-05-03T10:00:00Z',
          meals: [],
        },
      ],
    },
    {
      id: 'g-3',
      display_name: 'Citra Pending',
      phone: null,
      group_label: 'Family',
      rsvp_token: 'Mn34Op56Qr78',
      invitation_sent_at: null,
      created_at: '2026-04-03T10:00:00Z',
      rsvps: [
        {
          id: 'r-4',
          occasion_id: 'occ-2',
          max_pax: 2,
          status: 'pending',
          attending_pax: null,
          dietary_notes: null,
          responded_at: null,
          meals: [],
        },
      ],
    },
  ];

  it('computes accurate top-level KPIs and per-Occasion / per-Meal breakdowns', () => {
    expect(computeGuestKpis(guests)).toEqual({
      invitedParties: 3,
      attendingPax: 3,
      declinedParties: 1,
      pendingParties: 1,
    });

    const breakdown = computeOccasionBreakdown(guests, occasions, meals);
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0]).toMatchObject({
      occasionId: 'occ-1',
      invitedParties: 1,
      attendingParties: 1,
      attendingPax: 2,
      declinedParties: 0,
      pendingParties: 0,
    });
    expect(breakdown[1]).toMatchObject({
      occasionId: 'occ-2',
      invitedParties: 3,
      attendingParties: 1,
      attendingPax: 3,
      declinedParties: 1,
      pendingParties: 1,
      meals: [
        { mealOptionId: 'meal-1', label: 'Beef', quantity: 2 },
        { mealOptionId: 'meal-2', label: 'Vegan', quantity: 1 },
      ],
    });
  });

  it('orders breakdown summaries, CSV template, and export columns chronologically by start_at while preserving ID-keyed values', () => {
    const datedOccasions: OccasionSummary[] = [
      {
        id: 'occ-2',
        title: 'Reception',
        visibility: 'public',
        start_at: '2030-05-01T12:00:00Z',
        sort_order: 0,
      },
      {
        id: 'occ-1',
        title: 'Holy Matrimony',
        visibility: 'invite_only',
        start_at: '2030-05-01T08:00:00Z',
        sort_order: 1,
      },
    ];

    const breakdown = computeOccasionBreakdown(guests, datedOccasions, meals);
    expect(breakdown.map((item) => item.occasionId)).toEqual([
      'occ-1',
      'occ-2',
    ]);
    expect(breakdown[0]?.attendingPax).toBe(2);
    expect(breakdown[1]?.attendingPax).toBe(3);

    const template = buildCsvTemplate(datedOccasions, 2);
    expect(template.split('\n')[0]).toBe(
      'display_name,phone,group_label,Holy Matrimony,Reception',
    );

    const exported = buildGuestsExportCsv(guests, datedOccasions, meals);
    const header = exported.replace(/^\uFEFF/, '').split('\n')[0]!;
    expect(header.indexOf('Holy Matrimony - Status')).toBeLessThan(
      header.indexOf('Reception - Status'),
    );
  });

  it('filters guests by search (name/phone), group, occasion, status, and sent state', () => {
    expect(
      filterGuests(guests, {
        search: '081222',
        group: '',
        occasionId: 'all',
        status: 'all',
        sent: 'all',
      }).map((g) => g.id),
    ).toEqual(['g-2']);

    expect(
      filterGuests(guests, {
        search: '',
        group: 'Family',
        occasionId: 'occ-2',
        status: 'pending',
        sent: 'unsent',
      }).map((g) => g.id),
    ).toEqual(['g-3']);

    expect(
      filterGuests(guests, {
        search: '',
        group: '',
        occasionId: 'occ-1',
        status: 'attending',
        sent: 'sent',
      }).map((g) => g.id),
    ).toEqual(['g-1']);
  });

  it('validates guest input, batch import, and whatsapp template schemas', () => {
    const occId = crypto.randomUUID();
    expect(
      guestInputSchema.parse({
        display_name: '  Ayu Lestari  ',
        phone: ' 0812 ',
        group_label: '',
        occasions: [{ occasion_id: occId, max_pax: 4 }],
      }),
    ).toEqual({
      display_name: 'Ayu Lestari',
      phone: '0812',
      group_label: null,
      occasions: [{ occasion_id: occId, max_pax: 4 }],
    });

    expect(
      guestInputSchema.safeParse({
        display_name: 'Dup',
        phone: '',
        group_label: '',
        occasions: [
          { occasion_id: occId, max_pax: 2 },
          { occasion_id: occId, max_pax: 3 },
        ],
      }).success,
    ).toBe(false);

    expect(importBatchSchema.safeParse([]).success).toBe(false);
    expect(whatsappTemplateSchema.parse('Hi {guest_name}')).toBe(
      'Hi {guest_name}',
    );
  });
});

describe('Awaiting RSVP and partial response resolution (#131)', () => {
  it('uses Awaiting RSVP labels and resolves partial, all-declined, unassigned, and Event-filtered statuses', () => {
    expect(rsvpStatusOptions.find((o) => o.value === 'pending')?.label).toBe(
      'Awaiting RSVP',
    );
    expect(formatRsvpStatusLabel('attending')).toBe('Attending');
    expect(formatRsvpStatusLabel('declined')).toBe('Declined');
    expect(formatRsvpStatusLabel('pending')).toBe('Awaiting RSVP');

    const partialAttending: GuestRecord = {
      id: 'g-partial-attending',
      display_name: 'Dewi Partial',
      phone: null,
      group_label: 'Family',
      rsvp_token: 'Aa11Bb22Cc33',
      invitation_sent_at: null,
      created_at: '2026-04-04T10:00:00Z',
      rsvps: [
        {
          id: 'rp-1',
          occasion_id: 'occ-1',
          max_pax: 3,
          status: 'attending',
          attending_pax: 2,
          dietary_notes: null,
          responded_at: '2026-05-02T10:00:00Z',
          meals: [],
        },
        {
          id: 'rp-2',
          occasion_id: 'occ-2',
          max_pax: 3,
          status: 'pending',
          attending_pax: null,
          dietary_notes: null,
          responded_at: null,
          meals: [],
        },
      ],
    };

    const partialDeclined: GuestRecord = {
      id: 'g-partial-declined',
      display_name: 'Eko Partial Decline',
      phone: null,
      group_label: 'Office',
      rsvp_token: 'Dd44Ee55Ff66',
      invitation_sent_at: '2026-05-01T10:00:00Z',
      created_at: '2026-04-05T10:00:00Z',
      rsvps: [
        {
          id: 'rp-3',
          occasion_id: 'occ-1',
          max_pax: 2,
          status: 'declined',
          attending_pax: null,
          dietary_notes: null,
          responded_at: '2026-05-02T10:00:00Z',
          meals: [],
        },
        {
          id: 'rp-4',
          occasion_id: 'occ-2',
          max_pax: 2,
          status: 'pending',
          attending_pax: null,
          dietary_notes: null,
          responded_at: null,
          meals: [],
        },
      ],
    };

    const unassigned: GuestRecord = {
      id: 'g-unassigned',
      display_name: 'Fajar Unassigned',
      phone: null,
      group_label: null,
      rsvp_token: 'Gg77Hh88Ii99',
      invitation_sent_at: '2026-05-01T10:00:00Z',
      created_at: '2026-04-06T10:00:00Z',
      rsvps: [],
    };

    const allDeclined: GuestRecord = {
      id: 'g-all-declined',
      display_name: 'Gita Declined',
      phone: null,
      group_label: 'Friends',
      rsvp_token: 'Jj00Kk11Ll22',
      invitation_sent_at: '2026-05-01T10:00:00Z',
      created_at: '2026-04-07T10:00:00Z',
      rsvps: [
        {
          id: 'rp-5',
          occasion_id: 'occ-1',
          max_pax: 2,
          status: 'declined',
          attending_pax: null,
          dietary_notes: null,
          responded_at: '2026-05-02T10:00:00Z',
          meals: [],
        },
      ],
    };

    // Overall statuses and unanswered counts
    expect(resolveGuestStatus(partialAttending)).toEqual({
      status: 'attending',
      unansweredCount: 1,
      isPartial: true,
    });
    expect(formatGuestStatusLabel(resolveGuestStatus(partialAttending))).toBe(
      'Attending · 1 Event unanswered',
    );

    expect(resolveGuestStatus(partialDeclined)).toEqual({
      status: 'pending',
      unansweredCount: 1,
      isPartial: true,
    });
    expect(formatGuestStatusLabel(resolveGuestStatus(partialDeclined))).toBe(
      'Awaiting RSVP · 1 Event unanswered',
    );

    expect(resolveGuestStatus(unassigned)).toEqual({
      status: 'pending',
      unansweredCount: 0,
      isPartial: false,
    });
    expect(formatGuestStatusLabel(resolveGuestStatus(unassigned))).toBe(
      'Awaiting RSVP',
    );

    expect(resolveGuestStatus(allDeclined)).toEqual({
      status: 'declined',
      unansweredCount: 0,
      isPartial: false,
    });
    expect(formatGuestStatusLabel(resolveGuestStatus(allDeclined))).toBe(
      'Declined',
    );

    // Plural unanswered events
    const twoUnanswered: GuestRecord = {
      ...partialAttending,
      rsvps: [
        ...partialAttending.rsvps,
        {
          id: 'rp-6',
          occasion_id: 'occ-3',
          max_pax: 2,
          status: 'pending',
          attending_pax: null,
          dietary_notes: null,
          responded_at: null,
          meals: [],
        },
      ],
    };
    expect(formatGuestStatusLabel(resolveGuestStatus(twoUnanswered))).toBe(
      'Attending · 2 Events unanswered',
    );

    // Filtered status uses that Event's own response
    expect(resolveGuestStatus(partialAttending, 'occ-1')).toEqual({
      status: 'attending',
      unansweredCount: 0,
      isPartial: false,
    });
    expect(
      formatGuestStatusLabel(resolveGuestStatus(partialAttending, 'occ-2')),
    ).toBe('Awaiting RSVP');
    expect(
      formatGuestStatusLabel(resolveGuestStatus(partialDeclined, 'occ-1')),
    ).toBe('Declined');
    expect(
      formatGuestStatusLabel(resolveGuestStatus(partialDeclined, 'occ-2')),
    ).toBe('Awaiting RSVP');

    // KPI consistency: parties separated from attending headcount, delivery independent
    const batch = [partialAttending, partialDeclined, unassigned, allDeclined];
    expect(computeGuestKpis(batch)).toEqual({
      invitedParties: 4,
      attendingPax: 2,
      declinedParties: 1,
      pendingParties: 2,
    });

    // Filtering consistency across overall and per-Event views
    expect(
      filterGuests(batch, {
        search: '',
        group: '',
        occasionId: 'all',
        status: 'pending',
        sent: 'all',
      }).map((g) => g.id),
    ).toEqual(['g-partial-declined', 'g-unassigned']);

    expect(
      filterGuests(batch, {
        search: '',
        group: '',
        occasionId: 'occ-1',
        status: 'declined',
        sent: 'all',
      }).map((g) => g.id),
    ).toEqual(['g-partial-declined', 'g-all-declined']);

    expect(
      filterGuests(batch, {
        search: '',
        group: '',
        occasionId: 'occ-2',
        status: 'pending',
        sent: 'all',
      }).map((g) => g.id),
    ).toEqual(['g-partial-attending', 'g-partial-declined']);
  });
});
