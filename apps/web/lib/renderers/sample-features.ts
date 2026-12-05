import type { EventFacts } from "../invitation-features/event-facts.ts";
import { eventFactsFor } from "../invitation-features/event-facts.ts";
import type { GiftRegistry } from "../invitation-features/gift-registry.ts";
import type { ItineraryMoment } from "../invitation-features/itinerary.ts";
import type { InvitationFeatures } from "../invitation-features/invitation-features.ts";
import type { Lodging, LodgingHotel } from "../invitation-features/lodging.ts";
import type { MusicLink } from "../invitation-features/music.ts";
import { SAMPLE_IMAGE_PATHS, sampleContentFor } from "./samples.ts";

/**
 * The example invitation of the chooser (S5, T2): a real renderer of the chosen design and theme, filled with one
 * fixed, neutral Spanish sample per occasion, so a visitor sees every guest-visible feature the product has and — with
 * the marks of `lib/customer/feature-plans.ts` — which plan includes each one.
 *
 * Three rules decide what a sample may contain:
 *
 * - **The same celebration the miniatures show.** The facts come from `samples.ts` through the layout's own content
 *   parser (`eventFactsFor`), so the date, the time, and the places are exactly the ones the chooser already
 *   previews. No second, drifting copy of the sample content lives here.
 * - **No visitor leaves the page and no form posts anywhere.** The features carry `preview: true`, which the shared
 *   block reads to draw every outbound action inert and every form disabled under a «Vista de ejemplo» note. The one
 *   real link of the example is the plan's own unlock action, which the marks add.
 * - **No remote media.** The photos are the original SVG illustrations under `public/samples/`, served from the same
 *   origin; the playlist carries no cover from a provider CDN; and the livestream carries no video id, so the card
 *   offers its action and frames no player. A sample never loads a third-party document, a cookie, or a font.
 *
 * The sample shows the guest-visible sections at once, which a real page never does — a personal link shows a guest's
 * own answer card instead of the public form. It carries no `guest.rsvp` for that reason: the public answer card is the
 * one the plan marks, and two answer cards side by side would be a sample artifact, not a feature.
 */

/** The renderer key whose parser reads each occasion's fixed sample content, so its facts are the layout's own. */
export const SAMPLE_FEATURE_COMPONENT_KEYS: Readonly<Record<string, string>> = {
  birthday: "birthday-map-01",
  "baby-shower": "baby-shower-classic-01",
  baptism: "baptism-classic-01",
  quinceanera: "xv-stationery-01",
  wedding: "wedding-stationery-01",
};
/** The dimensions of each sample illustration, read from the `viewBox` of the file under `public/samples/`. */
const SAMPLE_IMAGE_SIZES: Readonly<
  Record<string, { readonly width: number; readonly height: number }>
> = {
  birthday: { width: 800, height: 800 },
  "baby-shower": { width: 800, height: 600 },
  baptism: { width: 600, height: 800 },
  quinceanera: { width: 600, height: 800 },
  wedding: { width: 600, height: 800 },
};

/** The zone every fixed sample is set in: Mexico City, which is also Querétaro's. */
const SAMPLE_TIME_ZONE = "America/Mexico_City";

/** The creator's WhatsApp contact of the sample, stored in E.164 like a real one. */
const SAMPLE_WHATSAPP = "+525512345678";

/**
 * The playlist of the sample. The id is a run of zeroes on purpose: the link names the service the card draws and
 * points at no real playlist, and a preview never renders its address anyway.
 */
const SAMPLE_PLAYLIST: MusicLink = {
  url: "https://open.spotify.com/playlist/0000000000000000000000",
  provider: "spotify",
  title: "La lista de canciones de la celebración",
};

/**
 * The livestream of the sample. It carries no video id, so the shared block draws the action and no player: a preview
 * frames nothing from YouTube and loads no third-party document.
 */
const SAMPLE_LIVESTREAM = {
  url: "https://example.com/transmision-en-vivo",
  videoId: null,
  note: "La transmisión empieza a la misma hora que la ceremonia.",
} as const;

/** One moment of the sample's plan of the day: a wall clock, its words, and the place it happens at, if any. */
interface SampleMoment {
  readonly time: string;
  readonly title: string;
  /** The index of the occasion's own place from the sample content: the ceremony first, the reception second. */
  readonly at?: 0 | 1;
}

/** What one occasion adds to the sample a shared shape provides. */
interface OccasionSample {
  /** The slug the sample-only cards carry; it names no stored invitation. */
  readonly slug: string;
  /** The city the sample's hotels are in, matching the places the content names. */
  readonly city: string;
  /** The guest the example personal page greets, in neutral Spanish. */
  readonly guest: string;
  /** The party the public answer card offers, from 1 to 10. */
  readonly partyLimit: number;
  /** The table the example pass prints. */
  readonly tableLabel: string;
  /** The description of the sample photo in the gallery. */
  readonly galleryAlt: string;
  /** The store and its reference, as the sample content's own gift registry line names them. */
  readonly giftStore: string;
  readonly giftReference: string;
  readonly moments: readonly SampleMoment[];
}

const OCCASIONS: Readonly<Record<string, OccasionSample>> = {
  birthday: {
    slug: "cumple-mateo",
    city: "Ciudad de México",
    guest: "Ana",
    partyLimit: 3,
    tableLabel: "Mesa 1",
    galleryAlt: "Mesa dulce de la fiesta",
    giftStore: "Mesa de regalos",
    giftReference: "Código 3305 1180",
    moments: [
      { time: "16:30", title: "Fiesta y juegos", at: 0 },
      { time: "17:30", title: "Piñata" },
      { time: "18:00", title: "Pastel y sorpresas" },
    ],
  },
  "baby-shower": {
    slug: "baby-shower-sofia",
    city: "Ciudad de México",
    guest: "Ana",
    partyLimit: 3,
    tableLabel: "Mesa 2",
    galleryAlt: "Mesa de bienvenida del baby shower",
    giftStore: "Mesa de regalos",
    giftReference: "Código 5123 4471",
    moments: [
      { time: "12:00", title: "Bienvenida y comida", at: 0 },
      { time: "13:30", title: "Juegos y sorpresas" },
      { time: "14:30", title: "Pastel" },
    ],
  },
  baptism: {
    slug: "bautizo-emilia",
    city: "Querétaro",
    guest: "Ana",
    partyLimit: 3,
    tableLabel: "Mesa 5",
    galleryAlt: "Mesa de la comida familiar",
    giftStore: "Mesa de regalos",
    giftReference: "Código 7781 2205",
    moments: [
      { time: "11:00", title: "Bautizo", at: 0 },
      { time: "13:30", title: "Comida familiar", at: 1 },
      { time: "15:30", title: "Pastel" },
    ],
  },
  quinceanera: {
    slug: "xv-valentina",
    city: "Ciudad de México",
    guest: "Ana",
    partyLimit: 4,
    tableLabel: "Mesa 7",
    galleryAlt: "Mesa principal de los XV años",
    giftStore: "Mesa de regalos",
    giftReference: "Código 5089 4421",
    moments: [
      { time: "18:00", title: "Misa de acción de gracias", at: 0 },
      { time: "20:30", title: "Recepción y cena", at: 1 },
      { time: "22:00", title: "Vals de XV años" },
      { time: "22:30", title: "Brindis y fiesta" },
    ],
  },
  wedding: {
    slug: "boda-ana-sofia-daniel",
    city: "Querétaro",
    guest: "Ana",
    partyLimit: 2,
    tableLabel: "Mesa 3",
    galleryAlt: "Mesa de la recepción",
    giftStore: "Mesa de regalos",
    giftReference: "Código 4471 2205",
    moments: [
      { time: "17:00", title: "Ceremonia religiosa", at: 0 },
      { time: "19:30", title: "Cóctel y cena", at: 1 },
      { time: "21:30", title: "Primer baile" },
    ],
  },
};

/** Everything one preview render needs: the features of the example and the celebration they describe. */
export interface SampleFeatureBlock {
  /** The features of the example invitation: every one of them on, and inert. */
  readonly features: InvitationFeatures;
  /** The celebration the layout shows, read from the same fixed sample content the miniatures use. */
  readonly facts: EventFacts;
}

/** Why a photo, a playlist, and a link of the sample point at no real service, in one sentence per case. */
const SAMPLE_NOTE = "Contenido de ejemplo: la invitación publicada muestra lo que tú escribas.";

/**
 * The origin a preview may build its photo addresses from, or undefined when the value is not a bare http(s) origin:
 * a path, a query, or another scheme is not an origin this page can serve an image from.
 */
function previewOrigin(origin: string): string | undefined {
  try {
    const parsed = new URL(origin);
    const bare =
      (parsed.protocol === "http:" || parsed.protocol === "https:") && parsed.origin === origin;

    return bare ? origin : undefined;
  } catch {
    return undefined;
  }
}

/** The plan of the day: the ceremony, the reception when the occasion has one, and the moment that closes it. */
function sampleItinerary(
  facts: EventFacts,
  moments: readonly SampleMoment[],
): readonly ItineraryMoment[] {
  return moments.flatMap((moment) => {
    const place = moment.at === undefined ? undefined : facts.places[moment.at];

    return [
      {
        time: moment.time,
        title: moment.title,
        ...(place === undefined ? {} : { place: place.name, address: place.address }),
      },
    ];
  });
}

/** The two hotel cards and the transport line: where to sleep and how to move, once a guest knows the day. */
function sampleLodging(plan: OccasionSample): Lodging {
  const hotels: readonly LodgingHotel[] = [
    {
      name: "Hotel Casa Real",
      distance: "5 min del evento",
      price: "$1,850 la noche",
      groupCode: "INVITAME",
      bookingUrl: "https://example.com/reservas/casa-real",
      address: `Av. de los Fresnos 210, ${plan.city}`,
    },
    {
      name: "Hotel Jardín",
      distance: "10 min del evento",
      price: "$1,420 la noche",
      address: `Calle Hidalgo 45, ${plan.city}`,
    },
  ];

  return {
    hotels,
    transport: `Hay transporte del hotel al evento y de regreso al terminar, en ${plan.city}.`,
  };
}

/** The gift registry: the store of the sample content's own line, its reference, and one transfer block. */
function sampleGiftRegistry(plan: OccasionSample): GiftRegistry {
  return {
    stores: [
      {
        name: plan.giftStore,
        reference: plan.giftReference,
        url: "https://example.com/mesa-de-regalos",
      },
    ],
    transfer: {
      bank: "Banco de ejemplo",
      holder: "Familia de la celebración",
      // Eighteen zeroes: an obviously empty CLABE, so nobody transfers money to the sample.
      clabe: "000000000000000000",
    },
    envelopes: true,
    note: SAMPLE_NOTE,
  };
}

/** The celebration one sample content snapshot names, read through a layout's own parser, or undefined when that
 * parser refuses it — a drifted sample then answers no example instead of half of one. The design on screen is
 * tried first, so a wedding or XV años spread previews its own layout's facts; the occasion's reference layout
 * answers when the design has no facts function of its own. */
function sampleFacts(componentKeys: readonly string[], content: unknown): EventFacts | undefined {
  for (const componentKey of componentKeys) {
    try {
      const facts = eventFactsFor(componentKey, content);

      if (facts !== undefined) {
        return facts;
      }
    } catch {
      // The next candidate, exactly as a drifted sample answers no example rather than breaking the page.
    }
  }
  return undefined;
}

/**
 * The example invitation of one occasion, or undefined when this deployment has no fixed sample for that key or the
 * page has no trustworthy origin to serve the sample photos from (S5). The key is compared by equality and never used
 * as a path, and a content snapshot its own layout would refuse answers undefined instead of a half-filled example.
 *
 * `designKey` is the `componentKey` of the design the page is showing. The facts then come from that design's own
 * parser when it has one, and from the occasion's reference layout otherwise — so «Editorial de lujo» previews with
 * its own layout's reading of the sample and «Papelería en capas» with its own, even though both occasions publish
 * two designs over one content contract.
 */
export function sampleFeaturesFor(
  categoryKey: string,
  origin: string,
  designKey?: string,
): SampleFeatureBlock | undefined {
  const componentKey = Object.hasOwn(SAMPLE_FEATURE_COMPONENT_KEYS, categoryKey)
    ? SAMPLE_FEATURE_COMPONENT_KEYS[categoryKey]
    : undefined;
  const plan = Object.hasOwn(OCCASIONS, categoryKey) ? OCCASIONS[categoryKey] : undefined;
  const image = Object.hasOwn(SAMPLE_IMAGE_PATHS, categoryKey)
    ? SAMPLE_IMAGE_PATHS[categoryKey as keyof typeof SAMPLE_IMAGE_PATHS]
    : undefined;
  const size = Object.hasOwn(SAMPLE_IMAGE_SIZES, categoryKey)
    ? SAMPLE_IMAGE_SIZES[categoryKey]
    : undefined;
  const base = previewOrigin(origin);

  if (
    componentKey === undefined ||
    plan === undefined ||
    image === undefined ||
    size === undefined
  ) {
    return undefined;
  }
  if (base === undefined) {
    return undefined;
  }

  const content = sampleContentFor(categoryKey, base);

  if (content === undefined) {
    return undefined;
  }

  const facts = sampleFacts(
    designKey === undefined || designKey === componentKey
      ? [componentKey]
      : [designKey, componentKey],
    content,
  );

  if (facts === undefined) {
    return undefined;
  }

  const photo = {
    url: `${base}${image}`,
    width: size.width,
    height: size.height,
    alt: plan.galleryAlt,
  };
  const features: InvitationFeatures = {
    timeZone: SAMPLE_TIME_ZONE,
    preview: true,
    countdown: true,
    map: true,
    calendar: true,
    whatsapp: { phone: SAMPLE_WHATSAPP },
    music: SAMPLE_PLAYLIST,
    giftRegistry: true,
    giftRegistryDetails: sampleGiftRegistry(plan),
    gallery: [photo],
    itinerary: sampleItinerary(facts, plan.moments),
    lodging: sampleLodging(plan),
    livestream: SAMPLE_LIVESTREAM,
    rsvp: {
      // The sample names no stored invitation, and its form posts nowhere: the preview mode of the block draws it
      // disabled under its own note.
      slug: plan.slug,
      partyLimit: plan.partyLimit,
      deadline: null,
      closed: false,
    },
    guestbook: {
      slug: plan.slug,
      entries: [
        {
          authorName: "Familia Ruiz",
          message: "¡Con muchas ganas de celebrar con ustedes!",
        },
        {
          authorName: "Mariana y Diego",
          message: "Gracias por la invitación. Ahí estaremos.",
        },
      ],
      closed: false,
    },
    guestAlbum: {
      slug: plan.slug,
      photos: [{ url: photo.url, uploaderName: "Mariana" }],
      count: 1,
      closed: false,
    },
    guest: {
      greeting: `Hola, ${plan.guest}`,
      seats: "Tienes 2 lugares reservados a tu nombre.",
      pass: {
        checkInUrl: `${base}/i/${plan.slug}/pase?token=vista-previa`,
        name: plan.guest,
        tableLabel: plan.tableLabel,
        people: 2,
      },
    },
  };

  return { features, facts };
}
