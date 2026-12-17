export type WeddingPageKey = "home" | "events" | "rsvp" | "gifts" | "faq";
export type LogoMode = "monochrome" | "original" | "none";

export interface RundownItem {
  id: string;
  time: string;
  title: string;
  description?: string;
}

export interface InfoNote {
  id: string;
  title: string;
  body: string;
}

export interface ColorSwatch {
  name: string;
  hex: string;
}

export interface DressCodePhoto {
  src: string;
  caption: string;
}

export interface DressCodeGuide {
  description: string;
  photos: DressCodePhoto[];
}

export interface DressCodeSpec {
  summary: string;
  palette: ColorSwatch[];
  women?: DressCodeGuide;
  men?: DressCodeGuide;
}

export interface TravelBlock {
  id: string;
  category:
    | "Parking"
    | "Shuttle"
    | "Public Transit"
    | "Airport & Flight"
    | "Nearby Stay";
  title: string;
  description: string;
  linkUrl?: string;
  linkLabel?: string;
}

export interface OccasionData {
  id: string;
  visibility: "public" | "invite_only";
  badge: string;
  title: string;
  subtitle: string;
  shortMeta: string;
  dateLabel: string;
  timeLabel: string;
  timeNote: string;
  venueName: string;
  venueAddress: string;
  coordinates?: { lat: number; lng: number };
  mapsUrl: string;
  maxPax: number;
  rundown: RundownItem[];
  information: InfoNote[];
  /** Optional per-occasion override; falls back to WEDDING_DEFAULT_DRESS_CODE when omitted */
  dressCode?: DressCodeSpec;
  travel: TravelBlock[];
}

export interface FaqItemData {
  id: string;
  category: string;
  question: string;
  answer: string;
  occasionId?: string;
  occasionScope?: string;
}

export type WishlistCategory =
  | "Kitchen & Dining"
  | "Coffee & Tea"
  | "Bedroom & Living"
  | "Home Essentials";

export interface WishlistItemData {
  id: string;
  category: WishlistCategory;
  store: string;
  title: string;
  note: string;
  priceHint?: string;
  image: string;
  url: string;
}

export const MAIN_HERO_PHOTO =
  "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1400&q=85";

export const SUBPAGE_BANNERS: Record<
  Exclude<WeddingPageKey, "home">,
  { src: string; alt: string; caption?: string }
> = {
  events: {
    src: MAIN_HERO_PHOTO,
    alt: "Moudy and Trevin wedding portrait",
    caption: "October 15–16, 2027 · Jakarta",
  },
  rsvp: {
    src: MAIN_HERO_PHOTO,
    alt: "Moudy and Trevin portrait",
    caption: "Kindly reply by September 16, 2027",
  },
  gifts: {
    src: MAIN_HERO_PHOTO,
    alt: "Moudy and Trevin portrait",
    caption: "With gratitude as we build our first home",
  },
  faq: {
    src: MAIN_HERO_PHOTO,
    alt: "Moudy and Trevin portrait",
    caption: "Our wedding weekend in Jakarta",
  },
};

// Wedding-level default Dress Code (inherited seamlessly by any Occasion without its own override)
export const WEDDING_DEFAULT_DRESS_CODE: DressCodeSpec = {
  summary:
    "Formal earth tones, soft sage, champagne, or heritage Batik. Kindly reserve pure white for the couple and avoid neon hues.",
  palette: [
    { name: "Sage Mist", hex: "#8EA393" },
    { name: "Warm Champagne", hex: "#E5D3B3" },
    { name: "Soft Ecru", hex: "#E7DFD3" },
    { name: "Warm Taupe", hex: "#A89B8C" },
    { name: "Deep Forest", hex: "#394D3E" },
  ],
  women: {
    description:
      "Knee-to-floor formal dress, modest modern Kebaya, or silk wrap gown in muted earth, sage, or champagne hues.",
    photos: [
      {
        src: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=480&q=80",
        caption: "Modest Midi Dress",
      },
      {
        src: "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=480&q=80",
        caption: "Pastel Pleated Gown",
      },
      {
        src: "https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=480&q=80",
        caption: "Soft Neutral Draping",
      },
    ],
  },
  men: {
    description:
      "Tailored suit, structured blazer with dress trousers, or long-sleeved formal Batik shirt in earth, charcoal, or slate tones.",
    photos: [
      {
        src: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=480&q=80",
        caption: "Classic Suit & Tie",
      },
      {
        src: "https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=480&q=80",
        caption: "Muted Earth Blazer",
      },
      {
        src: "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=480&q=80",
        caption: "Formal Collar Styling",
      },
    ],
  },
};

// Editable Wedding-level labels (warm, human wedding copy)
export const FEATURE_LABELS = {
  nav: {
    home: "Home",
    events: "Events",
    rsvp: "RSVP",
    gifts: "Gifts",
    faq: "FAQ",
  },
  homeEvent: {
    displayTitle: "The Celebration",
    subtitle: "Join us as we gather with family and friends in Jakarta.",
  },
  events: {
    displayTitle: "The Wedding Weekend",
    subtitle:
      "Everything you need for our celebrations in Jakarta — where to gather, when to arrive, what to wear, and how to get there.",
  },
  occasionSubBlocks: {
    venue: "The Venue",
    rundown: "Rundown",
    information: "Good to Know",
    dressCode: "Dress Code",
    forWomen: "For Women",
    forMen: "For Men",
    howToTravel: "Getting There",
  },
  rsvp: {
    displayTitle: "Kindly Reply",
    subtitle:
      "Please let us know if you will be joining us by September 16, 2027, along with your meal preferences.",
  },
  gifts: {
    displayTitle: "Wedding Gifts",
    introMessage:
      "Your presence and prayers are the greatest gift we could ask for. Should you wish to honor us with a token of love as we begin building our first home together, we share a few thoughtful ways below.",
  },
  faq: {
    displayTitle: "Questions & Answers",
    subtitle:
      "A few helpful notes on attire, seating, and getting around Jakarta for our wedding weekend.",
  },
};

export const STORY_MILESTONES = [
  {
    year: "2019",
    tag: "Fellowship",
    title: "The First Encounter",
    text: "Our paths crossed through mutual community and music in Central Jakarta. What began as shared rehearsals quickly grew into quiet late-night conversations about purpose, family, and home.",
    image:
      "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80",
  },
  {
    year: "2022",
    tag: "Devotion",
    title: "A Promise Made",
    text: "Years of shared laughter, quiet walks, and learning each other’s hearts through every season. With our families’ heartfelt blessings, we chose to walk forward together.",
    image:
      "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=800&q=80",
  },
  {
    year: "2025",
    tag: "Betrothal",
    title: "The Proposal",
    text: "At sunset overlooking the misty pine hills of Bandung, Trevin knelt with a ring engraved with our verse. Under golden skies, Moudy whispered yes with tears of gratitude.",
    image:
      "https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=800&q=80",
  },
  {
    year: "2027",
    tag: "Covenant",
    title: "Beginning of Forever",
    text: "Standing hand-in-hand before our families and dearest friends in Jakarta, sealing our sacred vows of lifelong companionship and steadfast love.",
    image:
      "https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=800&q=80",
  },
];

export const GALLERY_PHOTOS = [
  {
    src: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1000&q=80",
    title: "Under the Morning Sun",
    caption: "Jakarta Heritage Estate",
  },
  {
    src: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=900&q=80",
    title: "In Quiet Serenity",
    caption: "Whispers of gentle grace",
  },
  {
    src: "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=80",
    title: "The Bandung Hills",
    caption: "Where the promise was sealed",
  },
  {
    src: "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=900&q=80",
    title: "Eternal Grace",
    caption: "Anchored in love and truth",
  },
  {
    src: "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=900&q=80",
    title: "Laughter & Light",
    caption: "Golden hour portraits",
  },
];

export const OCCASIONS: OccasionData[] = [
  {
    id: "sangjit",
    visibility: "invite_only",
    badge: "Family Tradition",
    title: "Sangjit Ceremony",
    subtitle: "Intimate betrothal procession and tea blessing with close family",
    shortMeta: "Fri, 15 Oct · 10:00",
    dateLabel: "Friday, October 15, 2027",
    timeLabel: "10:00 – 12:30 WIB",
    timeNote: "Procession begins promptly at 10:15 WIB",
    venueName: "The Hermitage, Menteng — Courtyard Salon",
    venueAddress: "Jl. Cilacap No. 1, Menteng, Jakarta Pusat 10310",
    coordinates: { lat: -6.1982, lng: 106.8378 },
    mapsUrl: "https://maps.google.com/?q=The+Hermitage+Menteng+Jakarta",
    maxPax: 2,
    rundown: [
      {
        id: "sr1",
        time: "10:00 – 10:15",
        title: "Family Arrival & Tray Arrangement",
        description: "The groom’s procession gathers in the main lobby.",
      },
      {
        id: "sr2",
        time: "10:15 – 11:00",
        title: "Sangjit Procession & Gift Exchange",
        description: "Traditional greeting and symbolic tray presentation.",
      },
      {
        id: "sr3",
        time: "11:00 – 11:45",
        title: "Family Portraits & Blessing Toast",
      },
      {
        id: "sr4",
        time: "11:45 – 12:30",
        title: "Peranakan Family Luncheon",
        description: "Served family-style at the Courtyard Salon.",
      },
    ],
    information: [
      {
        id: "si1",
        title: "Intimate Family Gathering",
        body: "This tradition is reserved for immediate family and close elders. Place cards will be set at each table.",
      },
      {
        id: "si2",
        title: "Auspicious Colors",
        body: "Warm rose, crimson, and champagne tones are warmly welcomed to honor family tradition.",
      },
    ],
    dressCode: {
      summary:
        "Modern Cheongsam, Heritage Batik, or semi-formal attire in warm crimson, blush, or champagne tones.",
      palette: [
        { name: "Crimson Silk", hex: "#8E2B2B" },
        { name: "Champagne", hex: "#D8BE9B" },
        { name: "Blush Rose", hex: "#CFA29B" },
        { name: "Antique Gold", hex: "#B8924A" },
      ],
      women: {
        description:
          "Modern cheongsam, midi silk dress, or refined kebaya in blush, champagne, or warm rose. Kindly avoid stark black.",
        photos: [
          {
            src: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=480&q=80",
            caption: "Silk Midi Silhouette",
          },
          {
            src: "https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=480&q=80",
            caption: "Warm Champagne Gown",
          },
          {
            src: "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=480&q=80",
            caption: "Soft Rose Draping",
          },
        ],
      },
      men: {
        description:
          "Mandarin-collar shirt, long-sleeved traditional Batik, or lightweight lounge suit in warm neutrals.",
        photos: [
          {
            src: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=480&q=80",
            caption: "Tailored Lounge Suit",
          },
          {
            src: "https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=480&q=80",
            caption: "Warm Neutral Jacket",
          },
          {
            src: "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=480&q=80",
            caption: "Crisp Formal Shirt",
          },
        ],
      },
    },
    travel: [
      {
        id: "st1",
        category: "Parking",
        title: "Complimentary Hotel Valet",
        description:
          "Drop off directly at the Jl. Cilacap entrance and mention the Moudy & Trevin Sangjit.",
      },
      {
        id: "st2",
        category: "Public Transit",
        title: "MRT Bundaran HI (10 min ride)",
        description:
          "A short taxi or ride-hail eastward along Jl. Imam Bonjol into Menteng.",
      },
    ],
  },
  {
    id: "matrimony",
    visibility: "public",
    badge: "Sacred Covenant",
    title: "Holy Matrimony",
    subtitle: "Exchange of vows and sanctuary blessing",
    shortMeta: "Sat, 16 Oct · 07:30",
    dateLabel: "Saturday, October 16, 2027",
    timeLabel: "07:30 – 09:30 WIB",
    timeNote: "Sanctuary doors open at 07:00 WIB for seating",
    venueName: "Indonesian Christian Church (GKI) Kwitang",
    venueAddress: "Jl. Kwitang No. 28, Senen, Jakarta Pusat 10420",
    coordinates: { lat: -6.1818, lng: 106.8424 },
    mapsUrl: "https://maps.google.com/?q=GKI+Kwitang+Jakarta",
    maxPax: 2,
    rundown: [
      {
        id: "mr1",
        time: "07:00 – 07:30",
        title: "Guest Arrival & Prelude Organ",
        description: "Ushers will guide family and friends to their seats.",
      },
      {
        id: "mr2",
        time: "07:30 – 07:45",
        title: "Bridal Processional",
      },
      {
        id: "mr3",
        time: "07:45 – 09:00",
        title: "Liturgy, Vows & Ring Blessing",
        description: "Officiated by Rev. Hendra Wijaya with chamber choir.",
      },
      {
        id: "mr4",
        time: "09:00 – 09:30",
        title: "Recessional & Family Portraits",
        description:
          "Light morning pastries served in the heritage courtyard.",
      },
    ],
    information: [
      {
        id: "mi1",
        title: "Unplugged Sanctuary",
        body: "Kindly silence phones and stay seated during the vows so everyone can be present in the moment.",
      },
      {
        id: "mi2",
        title: "Morning Refreshments",
        body: "Coffee, tea, and traditional snacks will be served in the East Courtyard right after the service.",
      },
    ],
    // Inherits WEDDING_DEFAULT_DRESS_CODE seamlessly
    travel: [
      {
        id: "mt1",
        category: "Parking",
        title: "Church Compound & Annex Lot",
        description:
          "Parking is available inside the GKI Kwitang gate, with overflow parking at Kwitang Square a two-minute walk away.",
      },
      {
        id: "mt2",
        category: "Shuttle",
        title: "Morning Shuttle from Kebayoran",
        description:
          "Two vans depart The Dharmawangsa Lobby at 06:30 WIB sharp for out-of-town guests.",
      },
      {
        id: "mt3",
        category: "Public Transit",
        title: "TransJakarta Koridor 2 — Kwitang",
        description:
          "Alight at Halte Kwitang, just 180 meters west of the sanctuary main entrance.",
      },
    ],
  },
  {
    id: "reception",
    visibility: "public",
    badge: "Evening Celebration",
    title: "Wedding Reception",
    subtitle: "Seated family dinner, toasts and live chamber music",
    shortMeta: "Sat, 16 Oct · 18:30",
    dateLabel: "Saturday, October 16, 2027",
    timeLabel: "18:30 WIB – Until Finish",
    timeNote: "Cocktail foyer opens at 18:00 WIB",
    venueName: "The Dharmawangsa Jakarta — Nusantara Ballroom",
    venueAddress:
      "Jl. Brawijaya Raya No. 26, Kebayoran Baru, Jakarta Selatan 12160",
    coordinates: { lat: -6.2528, lng: 106.8012 },
    mapsUrl: "https://maps.google.com/?q=The+Dharmawangsa+Jakarta",
    maxPax: 2,
    rundown: [
      {
        id: "rr1",
        time: "18:00 – 18:45",
        title: "Foyer Cocktails & Guestbook",
        description: "Welcome mocktails, canapés, and live string quartet.",
      },
      {
        id: "rr2",
        time: "18:45 – 19:15",
        title: "Grand Entrance & Champagne Pour",
      },
      {
        id: "rr3",
        time: "19:15 – 20:30",
        title: "Dinner & Family Toasts",
        description:
          "Four-course seated dinner with blessings from both families.",
      },
      {
        id: "rr4",
        time: "20:30 – Finish",
        title: "First Dance, Music & Mingling",
        description: "Table visits, dessert bar, and celebratory toasts.",
      },
    ],
    information: [
      {
        id: "ri1",
        title: "Dining & Dietary Care",
        body: "Please let us know of any halal, vegetarian, or allergy needs when you reply so our kitchen can prepare for you.",
      },
      {
        id: "ri2",
        title: "Children & Nursing Room",
        body: "Our evening dinner is best suited for guests aged 10 and above. A quiet nursing room is available near the Nusantara Foyer.",
      },
      {
        id: "ri3",
        title: "Wedding Gifts",
        body: "For guests who prefer to send a blessing digitally, account details and QRIS are shared on our Gifts page.",
      },
    ],
    dressCode: {
      summary:
        "Black-tie optional, formal evening gown, or heritage Sogan Batik in rich evening earth, champagne, or midnight tones.",
      palette: [
        { name: "Champagne", hex: "#E5D3B3" },
        { name: "Olive Velvet", hex: "#4A5D4E" },
        { name: "Espresso", hex: "#3A2B22" },
        { name: "Antique Gold", hex: "#B8924A" },
        { name: "Midnight Navy", hex: "#1A2639" },
        { name: "Warm Clay", hex: "#9E7662" },
      ],
      women: {
        description:
          "Floor-length evening gown, silk slip dress with shawl, or formal modern Kebaya. Comfortable heels are lovely for the garden foyer.",
        photos: [
          {
            src: "https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=480&q=80",
            caption: "Satin Evening Gown",
          },
          {
            src: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=480&q=80",
            caption: "Draped Earth Silhouette",
          },
          {
            src: "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=480&q=80",
            caption: "Structured Cocktail Midi",
          },
        ],
      },
      men: {
        description:
          "Dark formal suit, tuxedo, or tailored long-sleeved Sogan Batik with dress shoes.",
        photos: [
          {
            src: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=480&q=80",
            caption: "Midnight Formal Suit",
          },
          {
            src: "https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?auto=format&fit=crop&w=480&q=80",
            caption: "Classic Tailored Blazer",
          },
          {
            src: "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=480&q=80",
            caption: "Evening Tuxedo Detail",
          },
        ],
      },
    },
    travel: [
      {
        id: "rt1",
        category: "Parking",
        title: "Ballroom Basement & Valet",
        description:
          "Ballroom valet begins at 17:30 WIB at the South Wing entrance.",
      },
      {
        id: "rt2",
        category: "Nearby Stay",
        title: "The Dharmawangsa Jakarta",
        description:
          "Mention “Moudy & Trevin Wedding” before September 30 for preferred guest rates.",
        linkUrl: "https://www.the-dharmawangsa.com/",
        linkLabel: "Hotel Details",
      },
      {
        id: "rt3",
        category: "Airport & Flight",
        title: "Soekarno-Hatta Airport (CGK)",
        description:
          "45–60 minutes by car via the inner ring road; hotel airport transfers are available on request.",
        linkUrl:
          "https://maps.google.com/?q=Soekarno+Hatta+Airport+to+The+Dharmawangsa+Jakarta",
        linkLabel: "View Route",
      },
    ],
  },
];

export const MEAL_OPTIONS = [
  { value: "standard", label: "Indonesian Banquet" },
  { value: "halal", label: "Halal Menu" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "no-seafood", label: "No Seafood" },
];

export const WISHLIST_ITEMS: WishlistItemData[] = [
  {
    id: "wl-01",
    category: "Kitchen & Dining",
    store: "Crate & Barrel",
    title: "Artisan Stoneware Dinner Set (12-Piece)",
    note: "Warm oat matte glaze for family Sunday dinners.",
    priceHint: "Rp 2.450.000",
    image:
      "https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=640&q=80",
    url: "https://www.crateandbarrel.com/",
  },
  {
    id: "wl-02",
    category: "Coffee & Tea",
    store: "Fellow Coffee",
    title: "Stagg EKG Electric Pour-Over Kettle",
    note: "Matte warm white — for quiet morning coffee rituals.",
    priceHint: "Rp 2.950.000",
    image:
      "https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?auto=format&fit=crop&w=640&q=80",
    url: "https://fellowproducts.com/",
  },
  {
    id: "wl-03",
    category: "Bedroom & Living",
    store: "Sogo Home",
    title: "Egyptian Cotton Percale Bedding Bundle (King)",
    note: "Crisp ivory or soft sage weave for our master bedroom.",
    priceHint: "Rp 3.200.000",
    image:
      "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=640&q=80",
    url: "https://www.sogo.co.id/",
  },
  {
    id: "wl-04",
    category: "Kitchen & Dining",
    store: "Le Creuset",
    title: "Signature Round Dutch Oven 24cm — Meringue",
    note: "An heirloom pot for soups, stews, and hosting friends.",
    priceHint: "Rp 5.800.000",
    image:
      "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=640&q=80",
    url: "https://www.lecreuset.com/",
  },
  {
    id: "wl-05",
    category: "Coffee & Tea",
    store: "Kinto Japan",
    title: "SCS Slow Coffee Glass Carafe & Brass Brewer",
    note: "Pairs with our morning pour-over corner.",
    priceHint: "Rp 1.650.000",
    image:
      "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=640&q=80",
    url: "https://kinto-usa.com/",
  },
  {
    id: "wl-06",
    category: "Home Essentials",
    store: "Dyson Indonesia",
    title: "Cordless Stick Vacuum V12 Detect Slim",
    note: "Keeping our new home tidy with minimal fuss.",
    priceHint: "Rp 9.490.000",
    image:
      "https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=640&q=80",
    url: "https://www.dyson.co.id/",
  },
  {
    id: "wl-07",
    category: "Kitchen & Dining",
    store: "ZWILLING",
    title: "Four Star 7-Piece Hardwood Knife Block Set",
    note: "Everyday chef knives for cooking together at home.",
    priceHint: "Rp 4.100.000",
    image:
      "https://images.unsplash.com/photo-1593618998160-e34014e67546?auto=format&fit=crop&w=640&q=80",
    url: "https://www.zwilling.com/",
  },
  {
    id: "wl-08",
    category: "Bedroom & Living",
    store: "Muji Indonesia",
    title: "Ultrasonic Aroma Diffuser & Essential Oils Set",
    note: "Hinoki and lavender notes for peaceful evenings.",
    priceHint: "Rp 1.150.000",
    image:
      "https://images.unsplash.com/photo-1602928321679-560bb453f190?auto=format&fit=crop&w=640&q=80",
    url: "https://www.muji.com/",
  },
  {
    id: "wl-09",
    category: "Kitchen & Dining",
    store: "Riedel",
    title: "Crystal Stemless Water & Wine Glasses (Set of 8)",
    note: "Light, balanced glassware for hosting family and friends.",
    priceHint: "Rp 1.980.000",
    image:
      "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=640&q=80",
    url: "https://www.riedel.com/",
  },
  {
    id: "wl-10",
    category: "Home Essentials",
    store: "Balmuda",
    title: "The Toaster Steam Oven — Warm Beige",
    note: "Crisp sourdough toast every weekend morning.",
    priceHint: "Rp 4.650.000",
    image:
      "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=640&q=80",
    url: "https://us.balmuda.com/",
  },
  {
    id: "wl-11",
    category: "Bedroom & Living",
    store: "Zara Home",
    title: "Belgian Washed Linen Tablecloth & Napkins",
    note: "Natural sand linen for milestone family dinners.",
    priceHint: "Rp 1.750.000",
    image:
      "https://images.unsplash.com/photo-1517705008128-361805f42e86?auto=format&fit=crop&w=640&q=80",
    url: "https://www.zarahome.com/",
  },
  {
    id: "wl-12",
    category: "Coffee & Tea",
    store: "TWG Tea",
    title: "Heirloom Porcelain Teapot & Two Cups",
    note: "Warm afternoon tea whenever parents and friends visit.",
    priceHint: "Rp 1.850.000",
    image:
      "https://images.unsplash.com/photo-1563822249366-3efb23b8e0c9?auto=format&fit=crop&w=640&q=80",
    url: "https://twgtea.com/",
  },
];

export const FAQ_ITEMS: FaqItemData[] = [
  {
    id: "faq-1",
    category: "Attire & Etiquette",
    question: "What colors should we wear or avoid?",
    answer:
      "We warmly encourage soft earth tones, sage, champagne, antique gold, or midnight navy depending on the event. Kindly reserve pure white for the couple and avoid neon hues.",
  },
  {
    id: "faq-2",
    category: "Attire & Etiquette",
    question: "May I take photos during the Holy Matrimony ceremony?",
    answer:
      "We invite you to enjoy an unplugged ceremony during the vows. Please keep phones silenced — we will gladly share our photographers’ full gallery with everyone afterward.",
  },
  {
    id: "faq-3",
    category: "Ceremony & Reception",
    question: "How do I know which events I am invited to?",
    answer:
      "Your personal invitation link automatically shows every celebration you are invited to on the Events and RSVP pages, along with the number of seats reserved for your party.",
  },
  {
    id: "faq-4",
    category: "Ceremony & Reception",
    question:
      "Where should the groom’s family gather for the Sangjit procession?",
    answer:
      "Immediate family participating in the Sangjit procession may assemble in The Hermitage main lobby by 09:45 WIB. Our family coordinator will be waiting there to assist.",
    occasionId: "sangjit",
    occasionScope: "For Sangjit Guests",
  },
  {
    id: "faq-5",
    category: "Ceremony & Reception",
    question: "May I bring an additional guest or children?",
    answer:
      "Because our venues have intimate seating, we can only welcome the guests named on your invitation. Please reach out to us directly if your family plans change.",
  },
  {
    id: "faq-6",
    category: "Travel & Stay",
    question:
      "Is there a shuttle between the church and the reception hotel?",
    answer:
      "We have arranged a morning shuttle from The Dharmawangsa to GKI Kwitang at 06:30 WIB for out-of-town guests. Between the morning service and evening dinner, there is plenty of time to rest before returning for 18:00 WIB cocktails.",
  },
  {
    id: "faq-7",
    category: "Travel & Stay",
    question: "Are hotel room blocks available nearby?",
    answer:
      "Yes — The Dharmawangsa Jakarta offers a preferred rate for stays between October 15–17, 2027. Mention “Moudy & Trevin Wedding” when reserving directly.",
  },
];
