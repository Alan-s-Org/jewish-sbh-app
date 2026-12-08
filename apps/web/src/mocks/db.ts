import type {
  Announcement,
  AuditEntry,
  CallAnswer,
  CallStatus,
  EventAnswer,
  Lang,
  Page,
  Prayer,
  RavRequest,
  RequestDetails,
  Role,
} from "@sbh/shared";

/**
 * Base en mémoire du faux serveur (MSW). Elle imite les tables de l'API,
 * avec des exemples proches de la maquette. `resetMockDb()` la remet à zéro.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** UUID v7 fixe et lisible pour les exemples : fixtureId(1) → 00000000-0000-7000-8000-000000000001. */
export const fixtureId = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;

export const newId = () => crypto.randomUUID();

export interface MockUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  lang: Lang;
  role: Role;
  resident: boolean;
  neighborhood: string | null;
  directoryConsent: boolean;
  onIslandUntil: number | null;
  arrivalAt: number | null;
  departureAt: number | null;
  needsOnboarding: boolean;
  createdAt: number;
}

export interface MockCall {
  id: string;
  prayer: Prayer;
  prayerLabel: string | null;
  startsAt: number;
  place: string;
  note: string;
  kaddish: boolean;
  status: CallStatus;
  createdById: string;
  requestId: string | null;
  responses: { userId: string; answer: CallAnswer; at: number }[];
  confirmedAt: number | null;
  createdAt: number;
}

export interface MockEvent {
  id: string;
  title: { fr: string; en: string };
  body: { fr: string; en: string };
  startsAt: number;
  endsAt: number | null;
  place: string;
  imageKey: string | null;
  responses: { userId: string; answer: EventAnswer }[];
  dedication: { text: string; status: "pending" | "approved"; byId: string } | null;
  requestId: string | null;
  createdById: string;
  createdAt: number;
  updatedAt: number;
}

export type MockRequest = Omit<RavRequest, "requester" | "requesterPhone" | "handledBy"> & {
  requesterId: string;
  handledById: string | null;
};

export interface MockRelay {
  id: string;
  userId: string;
  startsAt: number;
  endsAt: number;
  createdById: string;
  createdAt: number;
}

export interface MockNote {
  id: string;
  userId: string;
  body: string;
  authorId: string;
  createdAt: number;
  updatedAt: number;
}

export interface MockDevice {
  token: string;
  userId: string;
  platform: "ios" | "android" | "web";
}

export type MockAnnouncement = Omit<Announcement, "author"> & { authorId: string };
export type MockPage = Omit<Page, "updatedBy"> & { updatedById: string | null };
export type MockAudit = Omit<AuditEntry, "actor"> & { actorId: string };

export interface MockDb {
  users: MockUser[];
  calls: MockCall[];
  events: MockEvent[];
  requests: MockRequest[];
  announcements: MockAnnouncement[];
  pages: MockPage[];
  relays: MockRelay[];
  notes: MockNote[];
  devices: MockDevice[];
  audit: MockAudit[];
  /** Photos envoyées : clé → type MIME. */
  media: Map<string, string>;
}

/** Identifiants des membres d'exemple, pour les tests. */
export const ids = {
  rav: fixtureId(1),
  admin: fixtureId(2),
  relay: fixtureId(3),
  david: fixtureId(4),
  michel: fixtureId(5),
  sam: fixtureId(6),
  ariel: fixtureId(7),
  jacob: fixtureId(8),
  marc: fixtureId(9),
  visitor: fixtureId(10),
  call: fixtureId(101),
  eventShabbat: fixtureId(201),
  eventKiddush: fixtureId(202),
  eventChanukah: fixtureId(203),
  requestKaddish: fixtureId(301),
} as const;

/** Début de la journée locale (St Barth, UTC-4) contenant `now`, plus `h` heures. */
function localAt(now: number, dayOffset: number, h: number, m = 0) {
  const local = now - 4 * HOUR;
  const midnight = local - (local % DAY) + 4 * HOUR;
  return midnight + dayOffset * DAY + h * HOUR + m * 60 * 1000;
}

function daysUntil(now: number, weekday: number) {
  const dow = new Date(now - 4 * HOUR).getUTCDay();
  return (weekday - dow + 7) % 7;
}

function user(id: string, name: string, role: Role, extra: Partial<MockUser> = {}, now = 0): MockUser {
  return {
    id,
    name,
    email: null,
    phone: null,
    lang: "fr",
    role,
    resident: false,
    neighborhood: null,
    directoryConsent: false,
    onIslandUntil: null,
    arrivalAt: null,
    departureAt: null,
    needsOnboarding: false,
    createdAt: now - 200 * DAY,
    ...extra,
  };
}

const t = (fr: string, en: string) => ({ fr, en });

function seedPages(now: number): MockPage[] {
  const base = { hebrew: null, phonetic: null, updatedAt: now - 10 * DAY, updatedById: ids.rav };
  return [
    {
      ...base,
      slug: "rav",
      kind: "info",
      position: 1,
      title: t("Le Rav et Mushkie", "The Rabbi and Mushkie"),
      body: t(
        "**Rav Yitzchok et Mushkie Gurewitch** sont sur l'île depuis février 2015, avec leurs trois filles.\n\nUn foyer juif chaleureux pour tous ceux qui passent par St Barth.",
        "**Rabbi Yitzchok and Mushkie Gurewitch** have lived on the island since February 2015 with their three daughters.\n\nA warm Jewish home for everyone visiting St Barth.",
      ),
      reviewStatus: "reviewed",
    },
    {
      ...base,
      slug: "lounge",
      kind: "info",
      position: 2,
      title: t("Chabad Lounge", "Chabad Lounge"),
      body: t(
        "Tefilines, livres, café, thé et snacks casher près des boutiques de Gustavia.\n\n- Sandwichs sur commande\n- Ouvert tous les jours sauf Shabbat",
        "Tefillin, books, coffee, tea and kosher snacks near the Gustavia shops.\n\n- Sandwiches to order\n- Open every day except Shabbat",
      ),
      reviewStatus: "reviewed",
    },
    {
      ...base,
      slug: "kosher",
      kind: "info",
      position: 3,
      title: t("Où trouver du casher", "Where to find kosher food"),
      body: t(
        "## Épiceries\n\n- **American Gourmet** : épicerie, viande crue, vins\n- **AMC Gustavia** : produits américains\n\n## Caves à vin\n\nMarché U, Port Franc, Le Goût du Vin.",
        "## Groceries\n\n- **American Gourmet**: groceries, raw meat, wine\n- **AMC Gustavia**: American products\n\n## Wine shops\n\nMarché U, Port Franc, Le Goût du Vin.",
      ),
      reviewStatus: "to_review",
    },
    {
      ...base,
      slug: "villa-kitchen",
      kind: "info",
      position: 4,
      title: t("Cuisine de villa", "Villa kitchen"),
      body: t(
        "Le centre peut rendre la cuisine de votre villa casher avant votre arrivée. [Faire une demande](/requests).",
        "The center can kasher your villa kitchen before you arrive. [Make a request](/requests).",
      ),
      reviewStatus: "reviewed",
    },
    {
      ...base,
      slug: "candle-blessing",
      kind: "text",
      position: 1,
      title: t("Allumage des bougies de Shabbat", "Shabbat candle lighting"),
      body: t(
        "Béni sois-Tu, Éternel notre Dieu, Roi du monde, qui nous as sanctifiés par Ses commandements et nous as ordonné d'allumer la lumière du saint Shabbat.",
        "Blessed are You, Lord our God, King of the universe, who has sanctified us with His commandments and commanded us to kindle the light of the holy Shabbat.",
      ),
      hebrew: "בָּרוּךְ אַתָּה אֲ-דֹנָי אֱ-לֹהֵינוּ מֶלֶךְ הָעוֹלָם, אֲשֶׁר קִדְּשָׁנוּ בְּמִצְוֹתָיו וְצִוָּנוּ לְהַדְלִיק נֵר שֶׁל שַׁבָּת קֹדֶשׁ",
      phonetic:
        "Baroukh ata Ado-naï Elo-hénou mélekh haolam, achèr kidechanou bemitsvotav vetsivanou lehadlik ner chel Chabbat kodech.",
      reviewStatus: "to_review",
    },
    {
      ...base,
      slug: "kaddish",
      kind: "text",
      position: 2,
      title: t("Kaddish des endeuillés", "Mourner's Kaddish"),
      body: t(
        "Que Son grand Nom soit exalté et sanctifié dans le monde qu'Il a créé selon Sa volonté…",
        "Magnified and sanctified be His great Name in the world which He created according to His will…",
      ),
      hebrew: "יִתְגַּדַּל וְיִתְקַדַּשׁ שְׁמֵהּ רַבָּא",
      phonetic: "Yitgadal veyitkadach chemé raba.",
      reviewStatus: "to_review",
    },
  ];
}

export function createMockDb(now = Date.now()): MockDb {
  const onIsland = { onIslandUntil: now + 2 * DAY };
  const users: MockUser[] = [
    user(ids.rav, "Rav Gurewitch", "rav", { resident: true, phone: "+590 690 71 21 37", ...onIsland }, now),
    user(ids.admin, "Mushkie", "admin", { resident: true, ...onIsland }, now),
    user(ids.relay, "Yoni", "member", { ...onIsland, phone: "+33 6 12 34 56 78" }, now),
    user(
      ids.david,
      "David",
      "member",
      {
        resident: true,
        directoryConsent: true,
        phone: "+590 690 11 22 33",
        neighborhood: "Lorient",
        ...onIsland,
      },
      now,
    ),
    user(ids.michel, "Michel", "member", { resident: true, directoryConsent: true, ...onIsland }, now),
    user(ids.sam, "Sam", "member", { ...onIsland }, now),
    user(ids.ariel, "Ariel", "member", { directoryConsent: true, resident: true }, now),
    user(ids.jacob, "Jacob", "member", { ...onIsland, lang: "en" }, now),
    user(ids.marc, "Marc", "member", { ...onIsland }, now),
    user(ids.visitor, "Léa", "member", { arrivalAt: now + 3 * DAY, departureAt: now + 10 * DAY }, now),
  ];

  const yes = (userId: string, i: number) => ({
    userId,
    answer: "yes" as const,
    at: now - (10 - i) * 60_000,
  });
  const calls: MockCall[] = [
    {
      id: ids.call,
      prayer: "mincha",
      prayerLabel: null,
      startsAt: localAt(now, 0, 17, 15) > now ? localAt(now, 0, 17, 15) : now + 3 * HOUR,
      place: "Villa Les Palmiers, Lorient",
      note: "",
      kaddish: true,
      status: "open",
      createdById: ids.rav,
      requestId: null,
      responses: [
        yes(ids.rav, 0),
        yes(ids.david, 1),
        yes(ids.michel, 2),
        yes(ids.sam, 3),
        yes(ids.ariel, 4),
        yes(ids.jacob, 5),
        { userId: ids.marc, answer: "no", at: now - 60_000 },
      ],
      confirmedAt: null,
      createdAt: now - HOUR,
    },
  ];

  const friday = daysUntil(now, 5);
  const ev = (
    id: string,
    title: { fr: string; en: string },
    startsAt: number,
    place: string,
    counts: [number, number, number],
  ): MockEvent => {
    const others = users.slice(3);
    const responses: MockEvent["responses"] = [];
    let i = 0;
    for (const [answer, n] of [
      ["yes", counts[0]],
      ["maybe", counts[1]],
      ["no", counts[2]],
    ] as const) {
      for (let k = 0; k < n && i < others.length; k++, i++) {
        const u = others[i];
        if (u) responses.push({ userId: u.id, answer });
      }
    }
    return {
      id,
      title,
      body: t("", ""),
      startsAt,
      endsAt: null,
      place,
      imageKey: null,
      responses,
      dedication: null,
      requestId: null,
      createdById: ids.rav,
      createdAt: now - 5 * DAY,
      updatedAt: now - 5 * DAY,
    };
  };
  const events: MockEvent[] = [
    ev(
      ids.eventShabbat,
      t("Dîner de Shabbat", "Shabbat dinner"),
      localAt(now, friday, 19),
      "Chabad, Gustavia",
      [4, 2, 1],
    ),
    {
      ...ev(
        ids.eventKiddush,
        t("Office du Shabbat matin et Kiddouch", "Shabbat morning service and Kiddush"),
        localAt(now, friday + 1, 10, 30),
        "Chabad, Gustavia",
        [3, 1, 0],
      ),
      dedication: { text: "En mémoire de Rachel bat Sarah", status: "pending", byId: ids.david },
    },
    ev(
      ids.eventChanukah,
      t("Hanoucca sur le port", "Chanukah on the harbor"),
      localAt(now, 9, 18),
      "Quai de Gustavia",
      [5, 1, 0],
    ),
  ];

  const kaddishDetails: RequestDetails = {
    type: "kaddish",
    deceasedName: "Rachel bat Sarah",
    parentName: null,
    relation: "Grand-mère",
    dateOfDeath: null,
    occasion: "yahrzeit",
    prayer: "mincha",
  };
  const requests: MockRequest[] = [
    {
      id: ids.requestKaddish,
      type: "kaddish",
      details: kaddishDetails,
      message: "Pour la hazkara de ma grand-mère, si possible jeudi.",
      preferredAt: localAt(now, 2, 17, 30),
      status: "pending",
      reply: null,
      requesterId: ids.david,
      handledById: null,
      linked: null,
      yahrzeitHebrew: "12 Kislev",
      createdAt: now - 3 * HOUR,
      updatedAt: now - 3 * HOUR,
    },
  ];

  const announcements: MockAnnouncement[] = [
    {
      id: fixtureId(401),
      body: t(
        "Allumage géant de la ménorah sur le port dimanche à 18h. Venez nombreux !",
        "Giant menorah lighting on the harbor Sunday at 6pm. Everyone welcome!",
      ),
      audience: "all",
      authorId: ids.rav,
      createdAt: now - DAY,
    },
  ];

  return {
    users,
    calls,
    events,
    requests,
    announcements,
    pages: seedPages(now),
    relays: [
      {
        id: fixtureId(501),
        userId: ids.relay,
        startsAt: now - 2 * DAY,
        endsAt: now + 5 * DAY,
        createdById: ids.rav,
        createdAt: now - 3 * DAY,
      },
    ],
    notes: [
      {
        id: fixtureId(601),
        userId: ids.david,
        body: "Vient souvent le vendredi soir. Yahrzeit de sa grand-mère en kislev.",
        authorId: ids.rav,
        createdAt: now - 30 * DAY,
        updatedAt: now - 30 * DAY,
      },
    ],
    devices: [],
    audit: [
      {
        id: fixtureId(701),
        actorId: ids.rav,
        action: "calls.create",
        target: ids.call,
        createdAt: now - HOUR,
      },
    ],
    media: new Map(),
  };
}

let current: MockDb = createMockDb();

/** La base du faux serveur. */
export const mockDb = () => current;

/** Remet la base à son état initial (entre deux tests). */
export function resetMockDb(now = Date.now()) {
  current = createMockDb(now);
  return current;
}
