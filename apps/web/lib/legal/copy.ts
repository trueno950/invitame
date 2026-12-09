/**
 * Spanish copy of the three draft legal pages (odd/tasks/launch-readiness.md; S3): the privacy notice
 * (`/privacidad`), the terms and conditions (`/terminos`), and the refund policy (`/reembolsos`). The
 * owner asked for the version each page should have ("haz un oque consideres"), so every claim here
 * describes what the repository does today:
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
 * A real-world fact the repository cannot answer (the legal entity, its address, the contact address)
 * stays a clearly marked placeholder: `[Razón social pendiente]`, `[Domicilio pendiente]`,
 * `[Correo de contacto pendiente]`. Inventing one would be worse than showing the gap, and every
 * placeholder is listed for the owner to fill before the text leaves draft. `copy.test.ts` checks the
 * draft note, the date, the style rules, the placeholders, and the refund rule.
 */

/** The note every page shows: it is a draft, not reviewed legal text. */
export const LEGAL_DRAFT_NOTE = "Borrador: este texto está pendiente de revisión legal.";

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
  readonly draftNote: string;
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
    "Este aviso explica qué datos personales tratamos cuando usas InvitaMe, para qué los usamos, con quién los compartimos y cómo puedes ejercer tus derechos. Está escrito en español sencillo y sigue la estructura de un aviso de privacidad mexicano.",
  draftNote: LEGAL_DRAFT_NOTE,
  lastUpdatedLabel: LEGAL_LAST_UPDATED_LABEL,
  lastUpdated: LEGAL_LAST_UPDATED,
  lastUpdatedIso: LEGAL_LAST_UPDATED_ISO,
  sections: [
    {
      heading: "Responsable de tus datos personales",
      paragraphs: [
        "El responsable del tratamiento de tus datos personales es [Razón social pendiente], que opera InvitaMe desde su domicilio en [Domicilio pendiente].",
        "Para cualquier asunto relacionado con este aviso puedes escribir a [Correo de contacto pendiente].",
      ],
    },
    {
      heading: "Datos personales que tratamos",
      paragraphs: [
        "Tratamos solo los datos que necesitas para crear tu cuenta, armar tu invitación y recibir las respuestas de tus invitados.",
        "Cuando escribes datos de otras personas, como los de tu lista de invitados, esos datos los proporcionas tú. Al hacerlo confirmas que cuentas con su consentimiento para que los tratemos con las finalidades de este aviso.",
      ],
      items: [
        {
          term: "Datos de tu cuenta",
          description:
            "Tu correo electrónico, tu nombre visible si decides escribirlo y el estado de tu cuenta. Entras con un código de un solo uso que enviamos a tu correo.",
        },
        {
          term: "Datos de tu sesión",
          description:
            "La dirección IP y el navegador con el que abres tu cuenta, que el sistema de sesiones guarda para mantenerla segura y cerrarla cuando corresponde.",
        },
        {
          term: "Contenido de tu invitación",
          description:
            "Los nombres, la fecha, los lugares y direcciones, el itinerario, los datos de la mesa de regalos que decidas publicar, los enlaces de música, hospedaje y transmisión, y el teléfono de WhatsApp si lo agregas.",
        },
        {
          term: "Datos de tus invitados",
          description:
            "El nombre, los lugares reservados, el teléfono y la nota que escribas de cada invitado, y la mesa que le asignes. La lista de invitados es tuya y tú decides qué contiene.",
        },
        {
          term: "Respuestas de asistencia",
          description:
            "El nombre de quien confirma, si asiste, cuántas personas van, el nombre de cada acompañante y si es menor de edad, las restricciones alimentarias y el mensaje opcional. Un invitado confirma sin crear cuenta.",
        },
        {
          term: "Libro de mensajes y álbum",
          description:
            "El nombre y el mensaje que un invitado firma en el libro, las fotos que sube al álbum y el nombre del autor si decide escribirlo.",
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
        "Usamos tus datos para las finalidades que necesitas para que el servicio funcione. Estas finalidades son necesarias y no puedes pedir que dejemos de tratarlas mientras uses InvitaMe.",
      ],
      items: [
        {
          term: "Crear tu cuenta y darte acceso",
          description:
            "Enviamos un código a tu correo con Resend, verificamos que eres tú y mantenemos tu sesión abierta mientras la uses.",
        },
        {
          term: "Publicar y mostrar tu invitación",
          description:
            "Guardamos el contenido que escribes y lo mostramos a quien abra el enlace, con el diseño y el paquete que elegiste.",
        },
        {
          term: "Recibir confirmaciones y administrar la lista",
          description:
            "Registramos las respuestas de asistencia, los acompañantes, las restricciones alimentarias, las mesas y los pases con código QR.",
        },
        {
          term: "Publicar el libro de mensajes y el álbum",
          description:
            "Mostramos los mensajes y las fotos que autorizas, y te damos la moderación para ocultar lo que no quieras en tu invitación.",
        },
        {
          term: "Cobrar y reembolsar",
          description:
            "Procesamos el pago con Mercado Pago, habilitamos la publicación cuando el pago se aprueba y atendemos los reembolsos que cumplen la política.",
        },
        {
          term: "Cuidar la seguridad y darte soporte",
          description:
            "Prevenimos el abuso, protegemos los accesos de administración, registramos las acciones de soporte y respondemos tus solicitudes.",
        },
        {
          term: "Cumplir obligaciones",
          description:
            "Conservamos la información fiscal, contable y legal que la ley nos pide mantener por un tiempo determinado.",
        },
      ],
    },
    {
      heading: "Transferencias y encargados",
      paragraphs: [
        "No vendemos tus datos personales ni los transferimos a terceros para fines propios.",
        "Para operar el servicio compartimos lo necesario con proveedores que tratan los datos por nuestra cuenta y con nuestras instrucciones: Mercado Pago para cobrar y reembolsar; Resend para enviar los códigos de acceso y las invitaciones a colaborar; el servicio de almacenamiento de objetos, compatible con S3, donde viven las fotos; el buscador de direcciones que sugiere ubicaciones mientras escribes; y el proveedor de hospedaje que mantiene la aplicación en línea.",
        "Cuando pegas un enlace de música consultamos al proveedor de ese enlace, por ejemplo Spotify o YouTube, para mostrar el título y la portada de la lista.",
        "Además, tu invitación es pública por diseño: cualquiera que tenga el enlace puede ver el contenido que publicas, el libro de mensajes y el álbum aprobado. No incluyas en la invitación datos que no quieras que vea quien reciba el enlace.",
        "Podemos revelar datos cuando una autoridad competente lo solicite conforme a la ley.",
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
      heading: "Tus derechos ARCO",
      paragraphs: [
        "Puedes ejercer en cualquier momento tus derechos de acceso, rectificación, cancelación y oposición, además de revocar tu consentimiento y pedir que limitemos el uso o la divulgación de tus datos.",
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
    {
      heading: "Cómo ejercer tus derechos",
      paragraphs: [
        "Escribe a [Correo de contacto pendiente] con tu nombre, un medio para contactarte, el derecho que quieres ejercer y una descripción clara de tu solicitud. Si pides acceso o rectificación, señala los datos de tu cuenta para que podamos localizarla.",
        "Responderemos en los plazos que marca la ley. Si tu solicitud procede, haremos el cambio en los días siguientes y te lo confirmaremos por el mismo medio.",
        "Algunos datos no se pueden eliminar de inmediato porque una obligación legal o fiscal nos pide conservarlos. En ese caso te explicaremos cuáles son y hasta cuándo los guardamos.",
        "También puedes pedir la desactivación de tu cuenta con el mismo correo. Te diremos qué datos se conservan y por qué antes de hacer el cambio.",
        "Si no estás de acuerdo con nuestra respuesta, puedes acudir a la autoridad mexicana en materia de protección de datos personales.",
      ],
    },
    {
      heading: "Menores de edad",
      paragraphs: [
        "InvitaMe no crea cuentas para menores de edad. Un anfitrión puede anotar el nombre de un acompañante menor de edad para contar los lugares de su celebración, y ese dato lo proporciona el anfitrión bajo su responsabilidad.",
      ],
    },
    {
      heading: "Cambios a este aviso",
      paragraphs: [
        "Podemos actualizar este aviso cuando cambie la forma en que tratamos tus datos. Publicaremos la nueva versión en esta página con su fecha de última actualización y, si el cambio es relevante, te avisaremos por correo antes de que empiece a aplicar.",
      ],
    },
    {
      heading: "Contacto",
      paragraphs: [
        "Para dudas sobre este aviso o sobre tus datos personales, escribe a [Correo de contacto pendiente].",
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
  draftNote: LEGAL_DRAFT_NOTE,
  lastUpdatedLabel: LEGAL_LAST_UPDATED_LABEL,
  lastUpdated: LEGAL_LAST_UPDATED,
  lastUpdatedIso: LEGAL_LAST_UPDATED_ISO,
  sections: [
    {
      heading: "Qué es InvitaMe",
      paragraphs: [
        "InvitaMe es un servicio para crear y publicar invitaciones digitales para celebraciones como XV años, bodas, cumpleaños, baby shower y bautizos. Eliges un diseño, llenas tus datos, pagas y compartes un enlace. Tus invitados abren la invitación en el navegador, sin instalar nada.",
      ],
    },
    {
      heading: "Tu cuenta",
      paragraphs: [
        "Para crear una invitación necesitas una cuenta, que se abre con tu correo electrónico y un código de un solo uso. No usamos contraseñas: la seguridad de tu cuenta depende de que mantengas tu correo protegido.",
        "Eres responsable de la actividad que ocurra en tu cuenta. Si detectas un acceso que no reconoces, escríbenos a [Correo de contacto pendiente] para revisarlo contigo.",
      ],
    },
    {
      heading: "El contenido de tu invitación",
      paragraphs: [
        "El contenido que escribes sigue siendo tuyo. Nos das el permiso necesario para guardarlo, publicarlo en tu enlace y mostrarlo a quien lo abra mientras la invitación esté disponible.",
        "Solo puedes publicar contenido que sea tuyo o que puedas usar. Cuando escribes datos de tus invitados, como su nombre, su teléfono o sus restricciones alimentarias, confirmas que cuentas con su consentimiento para compartirlos con InvitaMe y para que los tratemos como describe el aviso de privacidad.",
        "No publiques datos sensibles de otras personas que no necesites para la celebración, ni información que no quieras que vea cualquiera que reciba el enlace.",
      ],
    },
    {
      heading: "Paquetes, pago y duración",
      paragraphs: [
        "Cada invitación se paga una vez y el precio se muestra en pesos mexicanos antes de pagar. El cobro se hace con Mercado Pago y los datos de tu tarjeta no pasan por InvitaMe.",
        "Puedes editar tu invitación incluso después de publicarla, y puedes despublicarla para seguir trabajando en ella. Archivar es definitivo: una invitación archivada ya no se publica y se conserva en modo de solo lectura.",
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
      heading: "Colaboradores",
      paragraphs: [
        "Puedes invitar hasta cinco personas a colaborar en una invitación. Tú decides qué puede hacer cada una y puedes revocar el acceso cuando quieras. Cada persona acepta con su propia cuenta y su propio correo.",
      ],
    },
    {
      heading: "El contenido de tus invitados",
      paragraphs: [
        "El libro de mensajes y el álbum reciben lo que tus invitados escriben y suben cuando tu paquete los incluye. Tú moderas: puedes ocultar mensajes y fotos de tu invitación sin que se borren para ti.",
        "No se permite contenido ilegal, ofensivo, discriminatorio, sexual, violento ni de terceros sin permiso. Podemos retirar el contenido que incumpla esta regla y avisarte cuando lo hagamos.",
      ],
    },
    {
      heading: "Uso aceptable",
      items: [
        {
          term: "No suplantes a otra persona",
          description:
            "No crees una cuenta ni publiques una invitación haciéndote pasar por alguien más.",
        },
        {
          term: "No uses el servicio para abusar de otros",
          description:
            "No envíes spam, no acoses, no amenaces y no uses la invitación para fraude o para promover actividades ilegales.",
        },
        {
          term: "No interfieras con la plataforma",
          description:
            "No intentes entrar a cuentas ajenas, extraer datos de forma automatizada, eludir los límites de uso ni afectar la seguridad y la disponibilidad del servicio.",
        },
      ],
    },
    {
      heading: "Propiedad intelectual",
      paragraphs: [
        "La marca InvitaMe, los diseños, los temas, el código y los textos de la plataforma son nuestros o de quienes nos dieron licencia. Te damos una licencia limitada para usar el servicio en tu celebración.",
        "Las fotos, los textos y los mensajes que subes siguen siendo de quien los creó. No usamos tu contenido para otros fines sin tu permiso.",
      ],
    },
    {
      heading: "Disponibilidad y cambios del servicio",
      paragraphs: [
        "Trabajamos para que el servicio esté disponible siempre, pero puede haber interrupciones por mantenimiento, fallas de proveedores o causas fuera de nuestro control. No podemos garantizar que el servicio funcione sin interrupciones.",
        "Podemos mejorar, cambiar o retirar funciones. Si un cambio reduce lo que ya pagaste, te avisaremos y buscaremos contigo una solución razonable.",
      ],
    },
    {
      heading: "Límite de responsabilidad",
      paragraphs: [
        "Respondemos por el servicio con la diligencia que la ley exige. En la medida en que la ley lo permita, no respondemos por daños indirectos, por lucro cesante ni por el uso que tus invitados hagan del enlace o del contenido que publiques.",
        "Nada en estos términos limita los derechos que la ley otorga a las personas consumidoras.",
      ],
    },
    {
      heading: "Terminación",
      paragraphs: [
        "Puedes dejar de usar InvitaMe cuando quieras y pedir la desactivación de tu cuenta. Podemos suspender o cerrar una cuenta que incumpla estos términos, que ponga en riesgo a otras personas o que use el servicio para fines ilegales.",
        "Cuando sea posible te explicaremos la razón de la suspensión y qué puedes hacer para recuperar el acceso.",
      ],
    },
    {
      heading: "Ley aplicable y contacto",
      paragraphs: [
        "Estos términos se rigen por las leyes de los Estados Unidos Mexicanos. Si eres consumidor, puedes acudir a la Procuraduría Federal del Consumidor para resolver una inconformidad; antes de eso, escríbenos a [Correo de contacto pendiente] y buscaremos resolverlo contigo.",
      ],
    },
    {
      heading: "Cambios a estos términos",
      paragraphs: [
        "Podemos actualizar estos términos. Publicaremos la versión vigente en esta página con su fecha de última actualización y, si el cambio es relevante, te avisaremos antes de que entre en vigor. Si no estás de acuerdo, puedes dejar de usar el servicio.",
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
  draftNote: LEGAL_DRAFT_NOTE,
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
      ],
    },
    {
      heading: "Antes de publicar puedes cambiar de opinión",
      paragraphs: [
        "Antes de publicar puedes editar o archivar tu invitación sin costo, y no pierdes el pago: sigues pudiendo publicarla cuando estés listo. Si decides no publicarla, pide el reembolso completo con las instrucciones de abajo.",
      ],
    },
    {
      heading: "Pagos rechazados o expirados",
      paragraphs: [
        "Si tu pago fue rechazado o el proceso de pago expiró, no se cobró nada y puedes intentarlo de nuevo desde tu invitación. Un pago rechazado no bloquea la invitación.",
      ],
    },
    {
      heading: "Cómo pedir un reembolso",
      paragraphs: [
        "Escríbenos a [Correo de contacto pendiente] desde el correo de tu cuenta y dinos cuál invitación es: incluye el enlace o el nombre de la invitación y la fecha del pago.",
        "Revisamos que el pago esté aprobado y que la invitación nunca se haya publicado. Si el caso cumple la regla principal, pedimos a Mercado Pago el reembolso completo y te avisamos por correo cuando la solicitud sale.",
        "Si tu banco abrió un contracargo, escríbenos antes de iniciarlo: un reembolso y un contracargo sobre el mismo pago pueden duplicar el movimiento y tardar más en resolverse.",
      ],
    },
    {
      heading: "Cambios a esta política",
      paragraphs: [
        "Podemos actualizar esta política cuando cambien las reglas del servicio. La versión vigente vive en esta página con su fecha de última actualización, y los cambios no se aplican a los pagos hechos antes de esa fecha.",
      ],
    },
    {
      heading: "Contacto",
      paragraphs: [
        "Para dudas sobre un cobro o un reembolso, escribe a [Correo de contacto pendiente].",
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
