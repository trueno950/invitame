import { BABY_SHOWER_THEME, BABY_SHOWER_THEMES } from "./baby-shower-themes.ts";
import { BAPTISM_THEME, BAPTISM_THEMES } from "./baptism-themes.ts";
import { BIRTHDAY_THEME, BIRTHDAY_THEMES } from "./birthday-themes.ts";
import { ELEGANT_THEME, ELEGANT_THEMES } from "./elegant-themes.ts";
import type { InvitationTheme } from "./theme-tokens.ts";

/**
 * Every themed layout the web serves, with the themes it accepts, in the order its theme board shows them
 * (T7c; S2, S8, S13). This is the one list that knows which occasion a layout belongs to: a design in the
 * template chooser comes from a version's `componentKey`, its styles from `configuration.theme`, and its
 * occasion from the catalog category — never from a catalog name, and without a code change when a new
 * occasion is seeded. The birthday themes keep their own module, so `THEMED_LAYOUT_KEYS` there continues to
 * name exactly the three birthday layouts.
 */

export interface ThemedLayoutDefinition {
  readonly componentKey: string;
  /** The neutral Spanish title of the design in the chooser, shared by all its themes. */
  readonly title: string;
  /** One sentence describing the layout, never the theme. */
  readonly description: string;
  /** The themes the layout accepts, in the owner's theme-board order. */
  readonly themes: readonly string[];
  /** The palette, font, and motif of each theme, keyed by the allow-listed theme key. */
  readonly theme: Readonly<Record<string, InvitationTheme>>;
}

export const THEMED_LAYOUTS: readonly ThemedLayoutDefinition[] = [
  {
    componentKey: "birthday-map-01",
    title: "Mapa",
    description: "Una ruta de aventura con paradas para la fecha, la hora y el lugar de la fiesta.",
    themes: BIRTHDAY_THEMES,
    theme: BIRTHDAY_THEME,
  },
  {
    componentKey: "birthday-poster-01",
    title: "Cartel",
    description: "Un cartel festivo con la foto y los datos del cumpleaños en primer plano.",
    themes: BIRTHDAY_THEMES,
    theme: BIRTHDAY_THEME,
  },
  {
    componentKey: "birthday-story-01",
    title: "Cuento",
    description: "Un cuento ilustrado que narra la fiesta de cumpleaños paso a paso.",
    themes: BIRTHDAY_THEMES,
    theme: BIRTHDAY_THEME,
  },
  {
    componentKey: "baby-shower-classic-01",
    title: "Clásica",
    description: "Una invitación de baby shower con banda de color, datos y mesa de regalos.",
    themes: BABY_SHOWER_THEMES,
    theme: BABY_SHOWER_THEME,
  },
  {
    componentKey: "baptism-classic-01",
    title: "Clásica",
    description: "Una invitación de bautizo con ceremonia y recepción en su propio bloque.",
    themes: BAPTISM_THEMES,
    theme: BAPTISM_THEME,
  },
  // The elegant line (E3c; S4): one visual direction per occasion. «Papelería en capas» is the only elegant
  // layout the catalog offers for weddings and XV años since T3 (S4); baptism keeps «Arco y foto» and
  // «Ornamental» next to its themed layout. All of them share the eight elegant themes.
  {
    componentKey: "baptism-arch-01",
    title: "Arco y foto",
    description: "Un arco sereno para el bautizo formal, con el nombre del bebé sobre el velo.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
  {
    componentKey: "baptism-ornamental-01",
    title: "Ornamental",
    description:
      "Una tarjeta de papelería fina para el bautizo, con monograma de laurel y foto en camafeo.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
  // «Papelería en capas» (T2; S1), «Editorial de lujo» (T2, `odd/tasks/elegant-editorial.md`) and «Escenas
  // inmersivas» (T2, `odd/tasks/elegant-scenes.md`) are the premium directions the catalog offers for weddings
  // and XV años: a suite of paper, a magazine spread, and a sequence of scenes. All three take the same eight
  // themes and the same content contract of their occasion, so no invitation content differs between them.
  {
    componentKey: "xv-stationery-01",
    title: "Papelería en capas",
    description:
      "Una suite de papelería para los XV años: sobre sellado, corona floral y una tarjeta por detalle.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
  {
    componentKey: "wedding-stationery-01",
    title: "Papelería en capas",
    description:
      "Una suite de papelería para la boda: sobre sellado, tarjeta principal con doble filete y una tarjeta por detalle.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
  {
    componentKey: "xv-editorial-01",
    title: "Editorial de lujo",
    description:
      "Una invitación de XV años con portada a sangre, su nombre en grande y capítulos numerados.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
  {
    componentKey: "wedding-editorial-01",
    title: "Editorial de lujo",
    description:
      "Una invitación de boda como revista: portada a sangre, nombres en grande y capítulos numerados.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
  // «Escenas inmersivas» (T2, `odd/tasks/elegant-scenes.md`) is the third premium direction of the same two
  // occasions: the invitation read as a sequence of scenes, one phone screen each, over the same eight themes
  // and the same content contract.
  {
    componentKey: "xv-scenes-01",
    title: "Escenas inmersivas",
    description:
      "Una invitación de XV años en escenas a pantalla completa, con arco, tiara y medallones dorados.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
  {
    componentKey: "wedding-scenes-01",
    title: "Escenas inmersivas",
    description:
      "Una invitación de boda en escenas a pantalla completa, con sobre sellado, arco y anillos.",
    themes: ELEGANT_THEMES,
    theme: ELEGANT_THEME,
  },
];

/** The layout a `componentKey` names, or undefined for a key without themes. Compared by equality only. */
export function themedLayoutFor(componentKey: string): ThemedLayoutDefinition | undefined {
  return THEMED_LAYOUTS.find((layout) => layout.componentKey === componentKey);
}

/** The theme data of one allow-listed key of a layout, or undefined; never a prototype lookup. */
export function themedLayoutTheme(
  layout: ThemedLayoutDefinition,
  theme: string,
): InvitationTheme | undefined {
  return Object.hasOwn(layout.theme, theme) ? layout.theme[theme] : undefined;
}
