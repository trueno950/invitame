/**
 * Spanish product copy of the launch landing (odd/tasks/launch-landing.md; S1-S6), addressed with
 * "tú" in neutral Mexican Spanish. The page sells the product that already exists:
 *
 * - the main action is «Crear mi invitación», a real link to the public chooser `/crear` (S2);
 * - every gallery card starts the chooser at its own occasion, because each card is a way to start;
 * - the gallery names the published occasion lines and their theme counts (S3);
 * - the pricing shows the three seeded packages and the MXN prices the catalog answers live, reading no
 *   amount from this file (S4);
 * - the steps are written in the present tense because choosing, filling, paying, and sharing all
 *   work today (S5);
 * - the FAQ answers the duration, RSVP, payment, and refund questions (S6).
 *
 * The footer also links the three draft legal pages (odd/tasks/launch-readiness.md; S3), which live at
 * `/privacidad`, `/terminos`, and `/reembolsos`.
 *
 * Keep every landing string here; `copy.test.ts` checks the rules above. When a claim changes, it
 * changes here first, after the owner reviews it.
 */

/** «Ingresar»: the way into an existing account. */
export interface SignInAction {
  readonly kind: "sign-in";
  readonly label: "Ingresar";
  readonly href: "/ingresar";
}

/** What a signed-in customer sees instead of «Ingresar»: the way back to their account. */
export interface AccountAction {
  readonly kind: "account";
  readonly label: "Mi cuenta";
  readonly href: "/cuenta";
}

/** The primary product action of the landing: it starts a new invitation (S2). */
export interface CreateInvitationAction {
  readonly kind: "create-invitation";
  readonly label: string;
  /** The public chooser, with no choice or with the occasion its card names. */
  readonly href: string;
}

export type ProductAction = SignInAction | CreateInvitationAction;

/** The ids of the sections that anchors may scroll to; the page renders each one. */
export const LANDING_SECTION_IDS = [
  "contenido",
  "disenos",
  "precios",
  "como-funciona",
  "faq",
] as const;
export type LandingSectionId = (typeof LANDING_SECTION_IDS)[number];

/** A link that only scrolls to a section of the landing. */
export interface PageAnchor {
  readonly kind: "anchor";
  readonly label: string;
  readonly href: `#${LandingSectionId}`;
}

/**
 * A site page the footer links to, such as a legal document (odd/tasks/launch-readiness.md; S3). Unlike an
 * anchor it leaves the landing, so it names a path instead of a section, and the path is a real App Router
 * route (`app/privacidad`, `app/terminos`, `app/reembolsos`).
 */
export interface SitePageLink {
  readonly kind: "page";
  readonly label: string;
  readonly href: "/privacidad" | "/terminos" | "/reembolsos";
}

/** The three draft legal pages the footer links to, in reading order (S3). */
export const LEGAL_PAGE_LINKS: readonly SitePageLink[] = [
  { kind: "page", label: "Privacidad", href: "/privacidad" },
  { kind: "page", label: "Términos", href: "/terminos" },
  { kind: "page", label: "Reembolsos", href: "/reembolsos" },
];

/** A heading with one accented phrase, set in the wine italic. */
export interface Heading {
  readonly before: string;
  readonly accent: string;
  readonly after?: string;
}

export function headingText({ before, accent, after = "" }: Heading): string {
  return `${before}${accent}${after}`;
}

const SIGN_IN: SignInAction = { kind: "sign-in", label: "Ingresar", href: "/ingresar" };
const ACCOUNT: AccountAction = { kind: "account", label: "Mi cuenta", href: "/cuenta" };

/** «Crear mi invitación»: the main action of the hero, the gallery, the closing band, and the packages. */
export const CREATE_INVITATION: CreateInvitationAction = {
  kind: "create-invitation",
  label: "Crear mi invitación",
  href: "/crear",
};

/** The label of a single package card, where each plan invites the same first step. */
export const START_PLAN: CreateInvitationAction = {
  kind: "create-invitation",
  label: "Empezar",
  href: "/crear",
};

/** The catalog categories the five gallery cards name, as the chooser's `ocasion` parameter reads one. */
export type GalleryOccasionKey = "quinceanera" | "wedding" | "birthday" | "baby-shower" | "baptism";

/**
 * «Ver diseños» of one gallery card: it opens the chooser with that occasion already chosen, so a card is a way to start
 * instead of a badge. The value is a catalog key; a chooser that no longer publishes it falls back to the first
 * occasion it has, never to an error.
 */
export function startForOccasion(occasionKey: GalleryOccasionKey): CreateInvitationAction {
  return {
    kind: "create-invitation",
    label: "Ver diseños",
    href: `${START_PLAN.href}?ocasion=${occasionKey}`,
  };
}

/**
 * The landing's account button: «Ingresar» without a session, «Mi cuenta» with one. It only picks a link;
 * `/cuenta` still checks the session on the server and sends an expired one back to `/ingresar`.
 */
export function accountAction(signedIn: boolean): SignInAction | AccountAction {
  return signedIn ? ACCOUNT : SIGN_IN;
}

const TO_DESIGNS: PageAnchor = { kind: "anchor", label: "Diseños", href: "#disenos" };
const TO_PRICING: PageAnchor = { kind: "anchor", label: "Precios", href: "#precios" };
const TO_FAQ: PageAnchor = { kind: "anchor", label: "Dudas", href: "#faq" };
const TO_GALLERY: PageAnchor = { kind: "anchor", label: "Ver diseños", href: "#disenos" };

/** Text printed on the sample stationery; it describes no feature. */
export interface SampleCard {
  readonly kicker?: string;
  readonly name: string;
  readonly date: string;
}

/** The four mini stationery layouts of `stationery.tsx`, one per kind of celebration. */
export type GalleryThumbnail = "garden" | "xv" | "wine" | "party";

/** One occasion card of the gallery: the published line and how many themes it holds (S3). */
export interface GalleryDesign {
  readonly occasion: string;
  /** The catalog category key the card starts: the chooser's `ocasion` parameter. */
  readonly occasionKey: GalleryOccasionKey;
  readonly name: string;
  readonly detail: string;
  readonly themeCount: number;
  readonly thumbnail: GalleryThumbnail;
  readonly sample: SampleCard;
  readonly action: CreateInvitationAction;
  readonly monogram?: string;
  readonly turns?: string;
  readonly age?: string;
}

/**
 * One testimonial on the landing (odd/tasks/launch-readiness.md; S10). Only a real customer's words, given with their
 * permission, belong here: the list ships empty and the section renders nothing until one is added.
 */
export interface Testimonial {
  /** The customer's own words, quoted as they gave them. */
  readonly quote: string;
  /** The name the customer agreed to show, such as «Mariana L.». */
  readonly name: string;
  /** The celebration their invitation was for, such as «XV años» or «Boda». */
  readonly occasion: string;
}

/** Real testimonials, added only with the customer's permission. Empty until the first one arrives. */
const TESTIMONIALS: readonly Testimonial[] = [];

/** Whether the landing shows the testimonials section: never with an empty list, so nothing is ever invented. */
export function shouldShowTestimonials(items: readonly Testimonial[]): boolean {
  return items.length > 0;
}

/** The key of a seeded package; the ids of the three price cards, matched against the catalog by key (S4). */
export type PackageKey = "basic" | "premium" | "deluxe";

/** One package card: the seeded feature set and the action that starts an invitation (S4). */
export interface PricingPackage {
  readonly key: PackageKey;
  readonly name: string;
  readonly summary: string;
  readonly features: readonly string[];
  readonly action: CreateInvitationAction;
  readonly featured: boolean;
  readonly badge?: string;
}

const GALLERY_DESIGNS: readonly GalleryDesign[] = [
  {
    occasion: "XV años",
    occasionKey: "quinceanera",
    name: "Línea elegante",
    detail: "8 temas",
    themeCount: 8,
    thumbnail: "xv",
    sample: { kicker: "Mis XV años", name: "Valeria", date: "Sábado 14 de marzo · 19:00 h" },
    action: startForOccasion("quinceanera"),
  },
  {
    occasion: "Boda",
    occasionKey: "wedding",
    name: "Línea elegante",
    detail: "8 temas",
    themeCount: 8,
    thumbnail: "garden",
    sample: { kicker: "Nuestra boda", name: "Ana & Luis", date: "21 de noviembre" },
    action: startForOccasion("wedding"),
  },
  {
    occasion: "Cumpleaños",
    occasionKey: "birthday",
    name: "Temas infantiles",
    detail: "8 temas",
    themeCount: 8,
    thumbnail: "party",
    sample: { name: "Mateo", date: "¡Ven a celebrar!" },
    turns: "cumple",
    age: "5",
    action: startForOccasion("birthday"),
  },
  {
    occasion: "Baby shower",
    occasionKey: "baby-shower",
    name: "Línea clásica",
    detail: "8 temas",
    themeCount: 8,
    thumbnail: "garden",
    sample: { kicker: "Baby shower", name: "Sofía", date: "Domingo 12 de abril · 12:00 h" },
    action: startForOccasion("baby-shower"),
  },
  {
    occasion: "Bautizo",
    occasionKey: "baptism",
    name: "Línea clásica",
    detail: "6 temas",
    themeCount: 6,
    thumbnail: "wine",
    sample: { kicker: "Bautizo", name: "Mateo", date: "Sábado 6 de junio · 13:00 h" },
    monogram: "MB",
    action: startForOccasion("baptism"),
  },
];

const PRICING_PACKAGES: readonly PricingPackage[] = [
  {
    key: "basic",
    name: "Basic",
    summary: "La invitación esencial: fecha, ubicación y un enlace para compartir.",
    features: ["Cuenta regresiva", "Mapa", "Enlace de WhatsApp"],
    action: START_PLAN,
    featured: false,
  },
  {
    key: "premium",
    name: "Premium",
    summary: "Suma música, fotos y confirmación de asistencia para celebrar sin preguntas.",
    features: ["Todo lo de Basic", "Música", "Galería de fotos", "Confirmar asistencia (RSVP)"],
    action: START_PLAN,
    featured: true,
    badge: "El más elegido",
  },
  {
    key: "deluxe",
    name: "Deluxe",
    summary: "Todo el catálogo, con mesa de regalos, lista de invitados y pase con código QR.",
    features: ["Todo lo de Premium", "Mesa de regalos", "Lista de invitados", "Pase con código QR"],
    action: START_PLAN,
    featured: false,
  },
];

export const LANDING_COPY = {
  metadata: {
    title: "InvitaMe | Invitaciones digitales para tu celebración",
    description:
      "Elige un diseño para XV años, boda, cumpleaños, baby shower o bautizo, personalízalo con tus datos y comparte tu invitación en minutos.",
  },
  skipLink: { kind: "anchor", label: "Saltar al contenido", href: "#contenido" } as PageAnchor,
  nav: {
    label: "Principal",
    links: [TO_DESIGNS, TO_PRICING, TO_FAQ],
    signIn: SIGN_IN,
  },
  hero: {
    eyebrow: "XV años · Bodas · Cumpleaños · Baby shower · Bautizo",
    heading: {
      before: "Tu invitación digital, ",
      accent: "lista hoy",
      after: " y en el WhatsApp de todos",
    } as Heading,
    lead: "Elige un diseño, escribe tus datos y compártela con un enlace. Tus invitados la abren sin instalar nada, y desde Premium confirman su asistencia ahí mismo.",
    /**
     * Feature notes floating over the illustration, each in its own position `slot`. They name real features and
     * the package that includes them, never a pretend guest; the drawing's label names them for assistive technology.
     */
    toasts: [
      { slot: 1, icon: "✓", title: "Confirmar asistencia", detail: "Incluida desde Premium" },
      {
        slot: 2,
        icon: "♪",
        title: "Tu canción",
        detail: "Enlace a Spotify o YouTube, desde Premium",
      },
      { slot: 3, icon: "⌖", title: "Cómo llegar", detail: "Abre el mapa con un toque" },
    ] as const,
    primary: CREATE_INVITATION,
    secondary: TO_GALLERY,
    notes: ["Sin contraseñas", "Pagas en pesos (MXN)", "Lista hoy mismo"],
    illustrationLabel:
      "Ilustración de muestra: invitaciones de XV años, boda y cumpleaños que salen de un sobre con sello de cera, junto a un celular con una invitación abierta y tres notas: Confirmar asistencia, Tu canción y Cómo llegar.",
    monogram: "IM",
    xv: {
      kicker: "Mis XV años",
      name: "Valeria",
      date: "Sábado 14 de marzo · 19:00 h",
    } as SampleCard,
    wedding: { kicker: "Nuestra boda", name: "Ana & Luis", date: "21 de noviembre" } as SampleCard,
    birthday: { name: "Mateo", date: "¡Ven a celebrar!", turns: "cumple", age: "5" },
    phone: {
      kicker: "Mis XV años",
      name: "Valeria",
      date: "Sábado 14 de marzo · 19:00 h",
      countdownLabel: "Faltan 23 días",
      countdown: [
        { value: "23", unit: "días" },
        { value: "08", unit: "horas" },
        { value: "45", unit: "min" },
      ],
      reply: "Confirmar asistencia",
    },
  },
  trust: {
    label: "Lo que incluye InvitaMe",
    items: [
      {
        title: `${GALLERY_DESIGNS.reduce((total, design) => total + design.themeCount, 0)} temas`,
        detail: "para cinco tipos de celebración",
      },
      { title: "Confirmación en línea", detail: "desde Premium, sin llamadas ni listas en papel" },
      { title: "Pase con código QR", detail: "en Deluxe, para recibir a tus invitados" },
      { title: "Pago seguro", detail: "con Mercado Pago, en pesos mexicanos" },
    ],
  },
  gallery: {
    eyebrow: "Galería",
    heading: { before: "Diseños para cada ", accent: "celebración" } as Heading,
    intro:
      "Cada ocasión tiene su propia línea de temas, elegidos uno a uno. Empieza por la que vas a celebrar.",
    designs: GALLERY_DESIGNS,
  },
  pricing: {
    eyebrow: "Paquetes",
    heading: { before: "Elige tu ", accent: "paquete" } as Heading,
    intro:
      "Un solo pago por invitación. Cada paquete incluye cuenta regresiva, mapa y enlace de WhatsApp; los demás suman funciones.",
    note: "Precios en pesos mexicanos (MXN), por invitación.",
    /** The line of a card whose package the administration has not priced yet, or whose read failed (S4). */
    unknownPrice: "Precio por definir",
    /** The line over a card's list when it shows only what the package adds to the previous one. */
    includesBase: (base: string | number) => `Todo lo de ${base}, más:`,
    packages: PRICING_PACKAGES,
  },
  steps: {
    eyebrow: "Cuatro pasos",
    heading: { before: "Cómo ", accent: "funciona" } as Heading,
    intro: "De cero a compartida en cuatro pasos.",
    action: { ...CREATE_INVITATION, label: "Empezar ahora" } as CreateInvitationAction,
    items: [
      {
        title: "Elige un diseño",
        body: "Filtra por ocasión y quédate con el tema que más te guste.",
      },
      {
        title: "Llena tus datos",
        body: "Escribe nombres, fecha, lugar y los detalles que quieras compartir.",
      },
      {
        title: "Paga y publica",
        body: "Paga con tarjeta en pesos mexicanos y publica tu invitación al instante.",
      },
      {
        title: "Comparte el enlace",
        body: "Manda el enlace por WhatsApp o por donde prefieras; tus invitados la abren sin instalar nada.",
      },
    ],
  },
  faq: {
    eyebrow: "Dudas",
    heading: { before: "Preguntas ", accent: "frecuentes" } as Heading,
    intro: "Lo que más nos preguntan antes de empezar.",
    items: [
      {
        question: "¿Cuánto tiempo dura mi invitación?",
        answer:
          "Según tu paquete: Basic 30 días, Premium 90 días y Deluxe 180 días desde que la publicas. Después sigue visible, pero se cierra la confirmación de asistencia.",
      },
      {
        question: "¿Cómo confirman mis invitados?",
        answer:
          "Con el RSVP, incluido en Premium y Deluxe. Reciben tu enlace y confirman sin crear cuenta.",
      },
      {
        question: "¿Cómo pago?",
        answer:
          "Con tarjeta a través de Mercado Pago, en pesos mexicanos. No guardamos los datos de tu tarjeta.",
      },
      {
        question: "¿Puedo pedir un reembolso?",
        answer:
          "Una vez publicada, la invitación no es reembolsable. Antes de publicar puedes editarla o archivarla sin costo.",
      },
    ],
  },
  closing: {
    heading: "Tu celebración merece una invitación inolvidable",
    body: "Elige el diseño, llena tus datos y comparte el enlace. En minutos tienes tu invitación lista para enviar.",
    create: CREATE_INVITATION,
    account: SIGN_IN,
  },
  testimonials: {
    eyebrow: "Opiniones",
    heading: { before: "Lo que dicen quienes ya ", accent: "celebraron" } as Heading,
    items: TESTIMONIALS,
  },
  /** The bar fixed to the bottom of narrow screens, so the main action is always one tap away. */
  stickyAction: CREATE_INVITATION,
  footer: {
    label: "Pie de página",
    links: [TO_DESIGNS, TO_PRICING, TO_FAQ],
    /** The legal pages, which a visitor reaches from the footer and not from the header (S3). */
    legal: LEGAL_PAGE_LINKS,
    signIn: SIGN_IN,
    copyright: (year: number) => `© ${year} InvitaMe · Hecho con cariño`,
  },
} as const;
