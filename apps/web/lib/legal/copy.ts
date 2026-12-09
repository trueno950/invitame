/**
 * Spanish copy of the three legal pages (odd/tasks/launch-readiness.md; S3): the privacy notice
 * (`/privacidad`), the terms and conditions (`/terminos`), and the refund policy (`/reembolsos`). The
 * owner asked to keep them simple ("no quiero agrgear nada de eso es una pagina sencilla"): each page is
 * a short document, the responsible party is the brand InvitaMe only (no person, legal entity, or
 * address), and the only contact is hola@invitame.com. Every claim here describes what the repository
 * does today:
 *
 * - accounts are created and opened with a one-time code sent by email, and the sign-in session stores
 *   the address and the browser it was opened from (`apps/api/prisma/schema.prisma`, `Session`);
 * - an invitation holds the content the owner types, the guest list, the RSVP answers with their
 *   companions and dietary notes, the guestbook, and the guest album;
 * - cards are charged through Mercado Pago and InvitaMe stores only the amount, the currency, the
 *   status, and the provider's reference (`Payment`), never card data;
 * - email leaves through Resend, photos live in an S3-compatible object storage, and the address search
 *   asks a geocoder; the openings of an invitation are counted with nothing that identifies a visitor
 *   (`docs/development/analytics-retention.md`);
 * - the durations, the package-gated features, and the refund rule repeat the landing FAQ
 *   (`lib/landing/copy.ts`), because both pages answer the same questions.
 *
 * No real-world fact is left as a placeholder anymore: the owner decided the brand and one address
 * (launch-readiness.md, L6), so `copy.test.ts` checks that no bracket placeholder remains, that
 * hola@invitame.com is the only address, and that InvitaMe is named as the responsible party. The owner
 * also dropped the draft note, so no page calls itself a draft or announces a pending legal review.
 */

/** The line above the date, so a reader knows what the date means. */
export const LEGAL_LAST_UPDATED_LABEL = "Última actualización";

/** The date the whole legal text was written; every page answers the same one. */
export const LEGAL_LAST_UPDATED = "8 de diciembre de 2026";

/** The same date for `<time dateTime>`: it is what a reader's tool reads, not what the page shows. */
export const LEGAL_LAST_UPDATED_ISO = "2026-12-08";

/** The public path of each legal page. */
export type LegalPageSlug = "/privacidad" | "/terminos" | "/reembolsos";

/** The key of one legal page, so the navigation and the copy never name a path twice. */
export type LegalPageKey = "privacy" | "terms" | "refund";

/** One term and what it means, rendered as a description list inside a section. */
export interface LegalItem {
  readonly term: string;
  readonly description: string;
}

/** One heading of a page: its paragraphs, an optional highlighted rule, and an optional list. */
export interface LegalSection {
  readonly heading: string;
  readonly paragraphs?: readonly string[];
  /** The rule the page repeats word for word, such as the landing FAQ's refund answer. */
  readonly callout?: string;
  readonly items?: readonly LegalItem[];
}

/** One page of the legal text: its route, its head, its draft note and date, and its sections. */
export interface LegalPageCopy {
  readonly slug: LegalPageSlug;
  /** The label the footer and the legal navigation use: «Privacidad», «Términos», «Reembolsos». */
  readonly navLabel: string;
  readonly metadata: {
    readonly title: string;
    readonly description: string;
  };
  readonly eyebrow: string;
  readonly heading: string;
  readonly intro: string;
  readonly lastUpdatedLabel: string;
  readonly lastUpdated: string;
  /** The same date as a machine-readable value, so the page can mark it up with `<time>`. */
  readonly lastUpdatedIso: string;
  readonly sections: readonly LegalSection[];
}

/** One entry of the legal navigation: three labels, three routes. */
export interface LegalPageEntry {
  readonly key: LegalPageKey;
  readonly label: string;
}

/** A link of the legal navigation with the page the reader is on marked. */
export interface LegalNavigationLink {
  readonly label: string;
  readonly href: LegalPageSlug;
  readonly current: boolean;
}

const PRIVACY: LegalPageCopy = {
  slug: "/privacidad",
  navLabel: "Privacidad",
  metadata: {
    title: "Aviso de privacidad | InvitaMe",
    description:
      "Qué datos personales trata InvitaMe, para qué los usa, con quién los comparte y cómo ejercer tus derechos ARCO.",
  },
  eyebrow: "Legal",
  heading: "Aviso de privacidad",
  intro:
    "Este aviso explica qué datos personales tratamos cuando usas InvitaMe, para qué los usamos, con quién los compartimos y cómo puedes ejercer tus derechos. Está escrito en español sencillo.",
  lastUpdatedLabel: LEGAL_LAST_UPDATED_LABEL,
  lastUpdated: LEGAL_LAST_UPDATED,
  lastUpdatedIso: LEGAL_LAST_UPDATED_ISO,
  sections: [
    {
      heading: "Quién es responsable y cómo contactarnos",
      paragraphs: [
        "InvitaMe es el responsable de los datos personales que tratamos cuando usas el servicio.",
        "Para cualquier asunto relacionado con este aviso o con tus datos, escribe a hola@invitame.com.",
      ],
    },
    {
      heading: "Qué datos personales tratamos",
      paragraphs: [
        "Tratamos solo los datos que necesitas para crear tu cuenta, armar tu invitación y recibir las respuestas de tus invitados.",
        "Cuando escribes datos de otras personas, como los de tu lista de invitados, esos datos los proporcionas tú y confirmas que cuentas con su consentimiento.",
      ],
      items: [
        {
          term: "Datos de tu cuenta y de tu sesión",
          description:
            "Tu correo electrónico, tu nombre visible si decides escribirlo y el estado de tu cuenta, que abres con un código de un solo uso. El sistema de sesiones guarda la dirección IP y el navegador para mantenerla segura y cerrarla cuando corresponde.",
        },
        {
          term: "Contenido de tu invitación y de tus invitados",
          description:
            "Los nombres, la fecha, los lugares y direcciones, el itinerario, los datos de la mesa de regalos, los enlaces de música, hospedaje y transmisión y el teléfono de WhatsApp si lo agregas. También la lista de invitados con sus lugares reservados, su teléfono y la nota y la mesa que les asignes.",
        },
        {
          term: "Respuestas de asistencia, libro de mensajes y álbum",
          description:
            "El nombre de quien confirma, si asiste, cuántas personas van, los acompañantes y sus restricciones alimentarias, y el mensaje opcional. El libro de mensajes y las fotos del álbum con el nombre de su autor si lo escribe.",
        },
        {
          term: "Pagos",
          description:
            "El importe, la moneda, el estado del pago y la referencia que devuelve Mercado Pago. Los datos de tu tarjeta los recibe y los guarda Mercado Pago: InvitaMe nunca los ve ni los almacena.",
        },
        {
          term: "Aperturas de la invitación",
          description:
            "Contamos cuántas veces se abre una invitación, por día y por tipo de enlace. No guardamos direcciones IP, navegador, cookies ni nada que permita identificar a quien abrió el enlace.",
        },
        {
          term: "Colaboradores",
          description:
            "El correo electrónico de las personas que invitas a colaborar en una invitación y los permisos que les das.",
        },
      ],
    },
    {
      heading: "Para qué usamos tus datos",
      paragraphs: [
        "Usamos tus datos para las finalidades que necesitas para que el servicio funcione, y no puedes pedir que dejemos de tratarlas mientras uses InvitaMe.",
        "Con ellos creamos tu cuenta y te damos acceso, publicamos y mostramos tu invitación, recibimos las confirmaciones de asistencia, moderamos el libro de mensajes y el álbum, cobramos y reembolsamos con Mercado Pago, cuidamos la seguridad, te damos soporte y cumplimos las obligaciones legales, fiscales y contables que nos aplican.",
      ],
    },
    {
      heading: "Con quién compartimos tus datos",
      paragraphs: [
        "No vendemos tus datos personales ni los transferimos a terceros para fines propios.",
        "Compartimos lo necesario con proveedores que los tratan por nuestra cuenta y con nuestras instrucciones: Mercado Pago para cobrar y reembolsar, Resend para enviar los códigos de acceso y las invitaciones a colaborar, el servicio de almacenamiento de objetos compatible con S3 donde viven las fotos, el buscador de direcciones que sugiere ubicaciones mientras escribes y el proveedor de hospedaje que mantiene la aplicación en línea. Cuando pegas un enlace de música consultamos al proveedor de ese enlace, por ejemplo Spotify o YouTube, para mostrar el título y la portada de la lista.",
        "Tu invitación es pública por diseño: cualquiera que tenga el enlace puede ver el contenido que publicas, el libro de mensajes y el álbum aprobado. También podemos revelar datos cuando una autoridad competente lo solicite conforme a la ley.",
      ],
    },
    {
      heading: "Cuánto tiempo conservamos tus datos",
      paragraphs: [
        "Conservamos cada dato solo el tiempo que necesita la finalidad que lo explica.",
      ],
      items: [
        {
          term: "Invitación publicada",
          description:
            "La duración de tu paquete: Basic 30 días, Premium 90 días y Deluxe 180 días desde que la publicas. Después la invitación sigue visible, pero se cierra la confirmación de asistencia.",
        },
        {
          term: "Aperturas de la invitación",
          description: "Noventa días. Los conteos más antiguos se borran y no se pueden recuperar.",
        },
        {
          term: "Fotos del álbum que no se publican",
          description:
            "Treinta días después de que llegan o de que las ocultas, junto con el archivo guardado.",
        },
        {
          term: "Cuenta y contenido",
          description:
            "Mientras tu cuenta esté activa y el tiempo necesario para cumplir obligaciones legales, fiscales y de seguridad.",
        },
        {
          term: "Pagos",
          description:
            "El tiempo que exigen las obligaciones fiscales y contables aplicables a cada operación.",
        },
      ],
    },
    {
      heading: "Tus derechos ARCO y cómo ejercerlos",
      paragraphs: [
        "Puedes ejercer en cualquier momento tus derechos de acceso, rectificación, cancelación y oposición, además de revocar tu consentimiento y pedir que limitemos el uso o la divulgación de tus datos.",
        "Escribe a hola@invitame.com con tu nombre, un medio para contactarte, el derecho que quieres ejercer y una descripción clara de tu solicitud.",
        "Responderemos en los plazos que marca la ley. Algunos datos no se pueden eliminar de inmediato porque una obligación legal o fiscal nos pide conservarlos, y en ese caso te explicaremos cuáles son y hasta cuándo los guardamos.",
        "Si no estás de acuerdo con nuestra respuesta, puedes acudir a la autoridad mexicana en materia de protección de datos personales.",
      ],
      items: [
        { term: "Acceso", description: "Saber qué datos tenemos de ti y cómo los usamos." },
        {
          term: "Rectificación",
          description: "Corregir los datos que sean inexactos o estén incompletos.",
        },
        {
          term: "Cancelación",
          description:
            "Pedir que eliminemos los datos que ya no necesitamos para ninguna finalidad.",
        },
        {
          term: "Oposición",
          description: "Pedir que dejemos de usar tus datos para una finalidad determinada.",
        },
      ],
    },
  ],
};

const TERMS: LegalPageCopy = {
  slug: "/terminos",
  navLabel: "Términos",
  metadata: {
    title: "Términos y condiciones | InvitaMe",
    description:
      "Las reglas para usar InvitaMe: tu cuenta, tu invitación, los paquetes, el pago, la duración y el contenido de tus invitados.",
  },
  eyebrow: "Legal",
  heading: "Términos y condiciones",
  intro:
    "Estos términos explican cómo funciona InvitaMe, qué puedes esperar del servicio y qué esperamos de ti. Al crear una cuenta y publicar una invitación los aceptas.",
  lastUpdatedLabel: LEGAL_LAST_UPDATED_LABEL,
  lastUpdated: LEGAL_LAST_UPDATED,
  lastUpdatedIso: LEGAL_LAST_UPDATED_ISO,
  sections: [
    {
      heading: "Qué es InvitaMe y cómo abres tu cuenta",
      paragraphs: [
        "InvitaMe es un servicio para crear y publicar invitaciones digitales para celebraciones como XV años, bodas, cumpleaños, baby shower y bautizos. Eliges un diseño, llenas tus datos, pagas y compartes un enlace que tus invitados abren en el navegador, sin instalar nada.",
        "Para crear tu invitación necesitas una cuenta, que se abre con tu correo electrónico y un código de un solo uso, sin contraseñas. Eres responsable de la actividad que ocurra en tu cuenta, así que mantén tu correo protegido y escríbenos a hola@invitame.com si detectas un acceso que no reconoces.",
      ],
    },
    {
      heading: "El contenido de tu invitación",
      paragraphs: [
        "El contenido que escribes sigue siendo tuyo y nos das el permiso necesario para guardarlo, publicarlo en tu enlace y mostrarlo mientras la invitación esté disponible.",
        "Solo puedes publicar contenido que sea tuyo o que puedas usar. Cuando escribes datos de tus invitados, como su nombre, su teléfono o sus restricciones alimentarias, confirmas que cuentas con su consentimiento para compartirlos con InvitaMe y para que los tratemos como describe el aviso de privacidad.",
        "No publiques datos sensibles de otras personas que no necesites para la celebración, ni información que no quieras que vea cualquiera que reciba el enlace.",
      ],
    },
    {
      heading: "Paquetes, pago y duración",
      paragraphs: [
        "Cada invitación se paga una vez y el precio se muestra en pesos mexicanos antes de pagar. El cobro se hace con Mercado Pago y los datos de tu tarjeta no pasan por InvitaMe.",
        "Puedes editar tu invitación después de publicarla y despublicarla para seguir trabajando en ella. Archivar es definitivo: una invitación archivada ya no se publica y se conserva en modo de solo lectura.",
      ],
      items: [
        {
          term: "Duración",
          description:
            "Basic 30 días, Premium 90 días y Deluxe 180 días desde que publicas la invitación. Al terminar ese periodo la invitación sigue visible, pero se cierra la confirmación de asistencia.",
        },
        {
          term: "Funciones por paquete",
          description:
            "La confirmación de asistencia está incluida desde Premium. La mesa de regalos, la lista de invitados y el pase con código QR están incluidos en Deluxe.",
        },
        {
          term: "Publicación y pagos",
          description:
            "La invitación se publica cuando el pago está aprobado. Si quieres publicarla después de un reembolso, necesitas un pago nuevo.",
        },
      ],
    },
    {
      heading: "Colaboradores y el contenido de tus invitados",
      paragraphs: [
        "Puedes invitar hasta cinco personas a colaborar en una invitación, cada una con su propia cuenta y su propio correo. Tú decides qué puede hacer cada una y puedes revocar el acceso cuando quieras.",
        "El libro de mensajes y el álbum reciben lo que tus invitados escriben y suben cuando tu paquete los incluye. Tú moderas: puedes ocultar mensajes y fotos de tu invitación sin que se borren para ti.",
      ],
    },
    {
      heading: "Uso aceptable",
      paragraphs: [
        "No suplantes a otra persona, no envíes spam, no acoses ni amenaces, y no uses la invitación para fraude o para promover actividades ilegales. Tampoco intentes entrar a cuentas ajenas, extraer datos de forma automatizada, eludir los límites de uso ni afectar la seguridad y la disponibilidad del servicio.",
        "No se permite contenido ilegal, ofensivo, discriminatorio, sexual, violento ni de terceros sin permiso. Podemos retirar el contenido que incumpla esta regla y avisarte cuando lo hagamos.",
      ],
    },
    {
      heading: "Disponibilidad, ley aplicable y contacto",
      paragraphs: [
        "Trabajamos para que el servicio esté disponible siempre, pero puede haber interrupciones por mantenimiento, fallas de proveedores o causas fuera de nuestro control.",
        "Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Si eres consumidor, puedes acudir a la Procuraduría Federal del Consumidor para resolver una inconformidad; antes de eso, escríbenos a hola@invitame.com y buscaremos resolverlo contigo.",
      ],
    },
  ],
};

const REFUND: LegalPageCopy = {
  slug: "/reembolsos",
  navLabel: "Reembolsos",
  metadata: {
    title: "Política de reembolsos | InvitaMe",
    description:
      "Cuándo puedes pedir un reembolso de una invitación de InvitaMe, cómo solicitarlo y qué pasa cuando la invitación ya se publicó.",
  },
  eyebrow: "Legal",
  heading: "Política de reembolsos",
  intro:
    "Una celebración cambia de planes, y queremos que sepas con claridad en qué casos devolvemos tu pago y en qué casos no.",
  lastUpdatedLabel: LEGAL_LAST_UPDATED_LABEL,
  lastUpdated: LEGAL_LAST_UPDATED,
  lastUpdatedIso: LEGAL_LAST_UPDATED_ISO,
  sections: [
    {
      heading: "La regla principal",
      callout:
        "Una vez publicada, la invitación no es reembolsable. Antes de publicar puedes editarla o archivarla sin costo.",
      paragraphs: [
        "Es la misma respuesta que damos en las preguntas frecuentes de la página principal: publicar es lo que cierra el reembolso.",
      ],
    },
    {
      heading: "Cuándo sí hay reembolso",
      paragraphs: [
        "Si pagaste una invitación y nunca la publicaste, puedes pedir el reembolso completo del importe que pagaste.",
      ],
      items: [
        {
          term: "El importe",
          description:
            "Devolvemos el total del pago, en pesos mexicanos, a la misma forma de pago que usaste.",
        },
        {
          term: "La invitación",
          description:
            "Queda sin publicar y sin acceso a publicar. Si más adelante quieres publicarla, necesitas un pago nuevo.",
        },
        {
          term: "El plazo",
          description:
            "Depende de Mercado Pago y de tu banco. Te confirmamos en cuanto el reembolso sale de nuestra cuenta, y el abono puede tardar algunos días hábiles en aparecer en tu estado de cuenta.",
        },
      ],
    },
    {
      heading: "Cuándo no hay reembolso",
      paragraphs: [
        "Una vez publicada, la invitación no es reembolsable, aunque después la despublices, la archives o dejes de compartir el enlace. Publicar entrega el servicio: la invitación queda en línea para tus invitados y la confirmación de asistencia se abre desde el primer momento.",
        "Tampoco hay reembolso por una invitación que ya cumplió la duración de su paquete, porque el servicio se entregó durante todo ese periodo.",
        "Antes de publicar puedes editar o archivar tu invitación sin costo, y no pierdes el pago: sigues pudiendo publicarla cuando estés listo.",
        "Si tu pago fue rechazado o el proceso de pago expiró, no se cobró nada y puedes intentarlo de nuevo desde tu invitación.",
      ],
    },
    {
      heading: "Cómo pedir un reembolso",
      paragraphs: [
        "Escríbenos a hola@invitame.com desde el correo de tu cuenta y dinos cuál invitación es: incluye el enlace o el nombre de la invitación y la fecha del pago.",
        "Revisamos que el pago esté aprobado y que la invitación nunca se haya publicado. Si el caso cumple la regla principal, pedimos a Mercado Pago el reembolso completo y te avisamos por correo cuando la solicitud sale.",
        "Si tu banco abrió un contracargo, escríbenos antes de iniciarlo: un reembolso y un contracargo sobre el mismo pago pueden duplicar el movimiento y tardar más en resolverse.",
      ],
    },
  ],
};

/** The three pages, by key: the routes, the document component, and their navigation read them. */
export const LEGAL_COPY = {
  privacy: PRIVACY,
  terms: TERMS,
  refund: REFUND,
} as const;

/** The legal pages in the order the footer and the legal navigation show them. */
export const LEGAL_PAGES: readonly LegalPageEntry[] = [
  { key: "privacy", label: LEGAL_COPY.privacy.navLabel },
  { key: "terms", label: LEGAL_COPY.terms.navLabel },
  { key: "refund", label: LEGAL_COPY.refund.navLabel },
];

/** The three legal links, with the page the reader is on marked as `current`. */
export function legalNavigation(current: LegalPageKey): readonly LegalNavigationLink[] {
  return LEGAL_PAGES.map((entry) => ({
    label: entry.label,
    href: LEGAL_COPY[entry.key].slug,
    current: entry.key === current,
  }));
}
