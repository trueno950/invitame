"use client";

import Link from "next/link";
import {
  Fragment,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { contentCards } from "../../../../../lib/customer/content-cards.ts";
import {
  EDITOR_COPY,
  FEATURE_COPY,
  INVITATION_COPY,
  PAYMENT_COPY,
  RSVP_COPY,
} from "../../../../../lib/customer/copy.ts";
import {
  editorProgress,
  type FieldFocusRequest,
  fieldFocus,
  missingFieldHref,
  nextStepLabel,
  progressMeta,
  restrictedProgress,
  stepStateLabel,
} from "../../../../../lib/customer/editor-progress.ts";
import {
  type EditorAccessView,
  landingSection,
} from "../../../../../lib/customer/collaboration.ts";
import { partySizeLabel } from "../../../../../lib/customer/invitation-rsvp.ts";
import {
  type AttendanceTab,
  EDITOR_SECTION_PARAM,
  type EditorSection,
  editorSectionTarget,
  missingRequiredNames,
  sectionFromSearch,
  sectionTabLabel,
} from "../../../../../lib/customer/editor-sections.ts";
import type { FeatureSettingsView } from "../../../../../lib/customer/invitation-features.ts";
import type { RsvpSettingsView } from "../../../../../lib/customer/invitation-rsvp.ts";
import type { ContentField, ContentSection } from "../../../../../lib/customer/invitations.ts";
import {
  type ItineraryDraftMoment,
  type ItineraryPayload,
  itineraryNeedsSave,
  itineraryPayloadOf,
} from "../../../../../lib/customer/itinerary.ts";
import {
  type GiftRegistryDraft,
  type GiftRegistryPayload,
  giftRegistryNeedsSave,
  giftRegistryPayloadOf,
} from "../../../../../lib/customer/gift-registry.ts";
import {
  type LodgingDraft,
  type LodgingPayload,
  lodgingNeedsSave,
  lodgingPayloadOf,
} from "../../../../../lib/customer/lodging.ts";
import { livestreamNeedsSave } from "../../../../../lib/customer/livestream.ts";
import {
  OMITTED_SECTIONS_PROPERTY,
  type OmittableSections,
  omittedSectionKeys,
  shownFieldsOf,
  withSectionShown,
} from "../../../../../lib/customer/omittable-sections.ts";
import type {
  PlaceSearchResult,
  PlaceWriteResult,
} from "../../../../../lib/customer/place-search.ts";
import type {
  PlacePoint,
  StoredPlaces,
} from "../../../../../lib/invitation-features/place-point.ts";
import type { InvitationStatus } from "../../../../../lib/server/invitations-api.ts";
import {
  fieldHint,
  focusRing,
  primaryButton,
  quietButton,
  statusNote,
  textButton,
} from "../../../../_components/ui.ts";
import {
  type AutosaveBridge,
  AutosaveBridgeProvider,
  GuardedForm,
  GuardedLink,
} from "../../_components/autosave/navigation-guard.tsx";
import { SaveStatus } from "../../_components/autosave/save-status.tsx";
import { useAutosave } from "../../_components/autosave/use-autosave.ts";
import { StatusBadge } from "../../_components/status-badge.tsx";
import { savePlaceAction, searchPlacesAction } from "../../place-actions.ts";
import { ContentCards } from "./content-cards.tsx";
import {
  FeatureFields,
  type FeatureValues,
  type FieldIssues,
  RsvpFields,
  type RsvpValues,
} from "./editor-fields.tsx";
import { EditorTabList, type EditorTabView } from "./editor-tabs.tsx";
import { PreviewDialog, PreviewFrame } from "./preview-pane.tsx";
import { SharePanel } from "./share-panel.tsx";

/**
 * The invitation editor (T2c; S1-S4), following `design/editor-redesign/03-pestanas-y-vista-previa.html`: five tabs, the
 * fields in the middle, and the invitation rendered live at phone width beside them.
 *
 * What the artboard asks for and this island answers:
 *
 * - the tabs are client state and never a navigation (S2), mirrored into `?seccion=` with `history.replaceState` and
 *   read again from the URL on the first render and on a back navigation;
 * - every field saves on its own through the T2a queue, and one sticky status line says whether the work is on its
 *   way, stored, or failed and can be retried;
 * - each tab label says what it still owes («Contenido · 4 de 12»), computed from the values in the browser, so the
 *   count falls while the owner types, and a section the owner switched off stops owing its fields (T4; S8.3);
 * - the counters of the whole island (the tab label, «Primeros pasos», the missing-field action, and the «Faltan» list
 *   of «Publicar») read the fields the invitation still shows, from the pinned schema's own `x-omittable` groups, so
 *   one decision drives all of them;
 * - a card's switch saves through the same autosave queue as a field, so the status line, the leave guard, and the
 *   preview reload treat hiding a section exactly as they treat typing one;
 * - a compact «Primeros pasos» card above the editor names the three steps — the data, the photos, the publication —
 *   with the progress of the same count, and the required fields the draft still leaves empty are links that open the
 *   card of that field and focus it (T1; S2.1, S2.4);
 * - the preview (T2b) is a phone-width frame beside the fields on a wide screen, and a full-screen dialog behind the
 *   phone's fixed «Ver vista previa»; it is reloaded only after a save the API accepted, so it never shows data the API
 *   has not stored; the phone's bar also offers the step that comes next, so the small screen is not only a preview
 *   (T1; S2.5);
 * - every action that still navigates goes through `GuardedForm` or `GuardedLink`, which flush the queue first and stop
 *   the navigation when the save failed, so nothing typed is discarded (S2).
 *
 * The archived draft and the draft whose pinned version left the catalog never reach this island: the page renders
 * their summaries instead, exactly as before.
 */

const PANEL_ID = "editor-panel";
const STATUS_ID = "editor-save-status";

const miniLabel = "text-xs font-medium uppercase tracking-[0.18em] text-primary";

/** The line of one read-only setting a collaborator may read but not change (F12; L17.2). */
const settingReadOnly = "text-sm font-medium text-muted";

const saveNowButton = `inline-flex min-h-9 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-primary transition-colors hover:bg-rose-100 disabled:opacity-70 ${focusRing}`;

/** The phone bar's next step: the same tokens as the form's main action, at half the width of a phone. */
const phoneNext = `inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary bg-linear-to-b from-primary from-55% to-primary-deep px-3 text-sm font-medium tracking-[0.02em] text-on-primary shadow-button ring-1 ring-primary-deep transition-[background-color] duration-150 ease-out-soft hover:from-primary-deep active:scale-[0.97] ${focusRing}`;

/**
 * What the draft still owes before it can be published (T1; S2.4), kept light: one count, one action that goes to the
 * next empty required field, and the full list folded away under «Ver cuáles» for whoever wants it. Every name is a real
 * link, so it also works from a copied address or with the script off; a plain click opens the field in place, because
 * the tab it opens is client state and nothing typed has to be sent for it.
 */
function MissingFieldLinks({
  detailPath,
  fields,
  names,
  onOpen,
}: {
  readonly detailPath: string;
  readonly fields: readonly ContentField[];
  readonly names: readonly string[];
  readonly onOpen: (name: string) => void;
}) {
  const [first] = names;

  if (first === undefined) {
    return null;
  }

  const openInPlace = (name: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    onOpen(name);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-sm font-medium text-ink">
          {EDITOR_COPY.missingFields.heading(names.length)}
        </p>
        <Link
          className={quietButton}
          href={missingFieldHref(detailPath, first)}
          onClick={openInPlace(first)}
        >
          {EDITOR_COPY.missingFields.next}
        </Link>
      </div>
      <details className="group text-sm">
        <summary className={`w-fit cursor-pointer text-muted ${focusRing}`}>
          {EDITOR_COPY.missingFields.showAll}
        </summary>
        <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5">
          {names.map((name) => (
            <li key={name}>
              <Link
                className={textButton}
                href={missingFieldHref(detailPath, name)}
                onClick={openInPlace(name)}
              >
                {fields.find((field) => field.name === name)?.label ?? name}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/**
 * The «Primeros pasos» card (T1; S2.1): the three steps of the way to a published invitation with the progress of the
 * same count the «Contenido» tab states, plus the fields that still stop the publication, each one a link to its input.
 * The bar carries the number in text and in width, and every step says whether it is done, current, or ahead in words.
 */
function FirstStepsCard({
  detailPath,
  fields,
  missing,
  onOpen,
  onSelect,
  progress,
}: {
  readonly detailPath: string;
  readonly fields: readonly ContentField[];
  readonly missing: readonly string[];
  readonly onOpen: (name: string) => void;
  readonly onSelect: (section: EditorSection) => void;
  readonly progress: ReturnType<typeof editorProgress>;
}) {
  return (
    <section
      aria-labelledby="editor-first-steps-heading"
      className="rounded-panel bg-surface/90 p-4 ring-[1.5px] ring-rose-100 sm:p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className={miniLabel} id="editor-first-steps-heading">
          {EDITOR_COPY.firstSteps.heading}
        </h2>
        <p className="text-xs font-semibold text-ink">{progress.label}</p>
      </div>

      <div
        aria-valuemax={progress.total}
        aria-valuemin={0}
        aria-valuenow={progress.done}
        aria-valuetext={progress.label}
        className="mt-3 h-2 overflow-hidden rounded-full bg-rose-50 ring-1 ring-rose-100"
        role="progressbar"
      >
        <div
          aria-hidden="true"
          className="h-full rounded-full bg-primary"
          style={{ width: `${progress.percent}%` }}
        />
      </div>

      <ol className="mt-4 grid gap-2 sm:grid-cols-3 sm:gap-3">
        {progress.steps.map((step, index) => (
          <li key={step.key}>
            <Link
              aria-current={step.state === "current" ? "step" : undefined}
              className={`flex min-h-12 items-center gap-2.5 rounded-xl px-3 py-2 text-sm ring-1 transition-colors ${
                step.state === "current"
                  ? "bg-rose-50 font-semibold text-primary ring-primary/40"
                  : step.state === "done"
                    ? "bg-surface text-ink ring-rose-100 hover:bg-rose-50"
                    : "bg-surface text-muted ring-rose-100 hover:bg-rose-50"
              } ${focusRing}`}
              href={editorSectionTarget(detailPath, step.section)}
              onClick={(event) => {
                if (
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                ) {
                  return;
                }
                event.preventDefault();
                onSelect(step.section);
              }}
            >
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                  step.state === "done"
                    ? "bg-primary text-on-primary"
                    : step.state === "current"
                      ? "bg-surface text-primary ring-2 ring-primary"
                      : "bg-rose-50 text-muted ring-[1.5px] ring-field-border"
                }`}
              >
                {step.state === "done" ? "✓" : index + 1}
              </span>
              <span className="flex flex-col leading-tight">
                {step.title}
                <span className="text-xs font-normal text-muted">{stepStateLabel(step.state)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {missing.length === 0 ? null : (
        <div className="mt-4 border-t border-rose-100 pt-4">
          <MissingFieldLinks
            detailPath={detailPath}
            fields={fields}
            names={missing}
            onOpen={onOpen}
          />
        </div>
      )}
    </section>
  );
}

/** One tab's panel: its heading, an optional hint, and the block of fields it holds. */
function Panel({
  heading,
  hint,
  children,
}: {
  heading: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">{heading}</h2>
        {hint === undefined ? null : <p className="mt-1.5 text-sm leading-6 text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/** The messages of a failed save, by the field name each one named. */
/**
 * The plan the page was rendered with, as the payload the API holds (F1; L3.4). The view answers the drafts of the
 * stored itinerary, so this is their payload again; a value the contract would refuse cannot come from the API and
 * reads as no plan.
 */
function storedPlanOf(drafts: readonly ItineraryDraftMoment[]): ItineraryPayload | null {
  const plan = itineraryPayloadOf(drafts);

  return plan === undefined ? null : plan;
}

/**
 * The gift registry the page was rendered with, as the payload the API holds (F2; L4.4). The view answers the drafts of
 * the stored registry, so this is their payload again; a value the contract would refuse cannot come from the API and
 * reads as no registry.
 */
function storedRegistryOf(drafts: GiftRegistryDraft): GiftRegistryPayload | null {
  const registry = giftRegistryPayloadOf(drafts);

  return registry === undefined ? null : registry;
}

/**
 * The lodging the page was rendered with, as the payload the API holds (F4; L7.4). The view answers the drafts of the
 * stored lodging, so this is their payload again; a value the contract would refuse cannot come from the API and reads
 * as no lodging.
 */
function storedLodgingOf(drafts: LodgingDraft): LodgingPayload | null {
  const lodging = lodgingPayloadOf(drafts);

  return lodging === undefined ? null : lodging;
}

function issuesOf(state: ReturnType<typeof useAutosave>["state"]): FieldIssues | undefined {
  if (state.kind !== "error") {
    return undefined;
  }

  return Object.fromEntries(
    (state.failure.fieldIssues ?? []).map((issue) => [issue.field, issue.message]),
  );
}

export interface EditorShellProps {
  readonly invitationId: string;
  /** The tab the page read from its query, which is the tab the editor opens. */
  readonly initialSection: EditorSection;
  readonly sections: readonly ContentSection[];
  /**
   * The omittable sections the pinned version declares (T4; S8.1): the switch of a card, the refusal that keeps one
   * place shown, and the fields that stop counting while their section is off. A version without the extension
   * declares none, and the tab then behaves exactly as it did.
   */
  readonly omittable: OmittableSections;
  readonly content: Record<string, unknown>;
  /** Every stored point of the invitation, which the address fields read to say whether a location is confirmed. */
  readonly places: StoredPlaces;
  readonly featureView: FeatureSettingsView;
  /** The attendance settings of a package that grants RSVP; undefined for every other package. */
  readonly rsvpView: RsvpSettingsView | undefined;
  /** What the attendance tab offers this package: its settings, the guest list, or neither. */
  readonly attendance: AttendanceTab;
  /** The guest list page of a package that grants it instead, for the note of a package with neither. */
  readonly guestListHref: string | undefined;
  /**
   * The co-hosts screen, offered to the owner of a package that grants CO_HOSTS and to nobody else (F12; L17.5).
   * Managing collaborators is owner-only and never a permission (L17.2), so a collaborator never sees the way in.
   */
  readonly collaboratorsHref: string | undefined;
  /**
   * What this caller may use in the editor (F12; L17.5): the tabs to offer, and the owner-only actions to hide. It is a
   * convenience — the API checks the permission of every route again — but it keeps a collaborator from being offered a
   * control that could only fail.
   */
  readonly access: EditorAccessView;
  /** The editor's tabs this caller may open, in the editor's own order. */
  readonly allowedSections: readonly EditorSection[];
  /** The «Libro de firmas» screen of a package that grants the guestbook (F7; L10.6). */
  readonly guestbookHref: string | undefined;
  /** The album screen of a package that grants the guests' photos (F8; L11.6). */
  readonly guestAlbumHref: string | undefined;
  /** The owner's preview route, framed at phone width (T2b). */
  readonly previewSrc: string;
  readonly status: InvitationStatus;
  readonly statusLabel: string;
  readonly publicHref: string | null;
  readonly slug: string;
  /** Whether publishing still waits for a payment, which the API's own gate decides. */
  readonly paymentPending: boolean;
  /**
   * What the publish block says about the price (T3; S3): the page keeps «Publicar no tiene costo.» for a free
   * package only, so the shell never decides the promise by itself.
   */
  readonly publishHint: string;
  /** The count of the tabs the page already knows, such as «4 de 12» or «máx. 4». */
  readonly tabMeta: Partial<Record<EditorSection, string>>;
  /** The path of this editor, which the step links and the missing-field links are built from. */
  readonly detailPath: string;
  /** The field a missing-field link named in the URL, which the «Contenido» tab opens and focuses (S2.4). */
  readonly initialField: string | undefined;
  /** The stored photos, the main photo counted with the gallery, which the photo step reads (S2.1). */
  readonly photoCount: number;
  /** The absolute address of a published invitation, built from the page's own request origin (S2.2). */
  readonly publicUrl: string;
  /**
   * The message the reminder block previews, built by the page from the invitation's own data (F6; L9.6, L9.5).
   * Undefined while the page cannot name the occasion, and the block then offers the switches without a preview.
   */
  readonly reminderPreview: string | undefined;
  /** The server-rendered blocks: the photo upload, the gallery, the payment panel, and the address (F11; L15.4). */
  readonly mainPhoto: ReactNode;
  readonly gallery: ReactNode;
  readonly payment: ReactNode;
  /**
   * The address block of the «Publicar» tab (F11; L15.4), rendered by the page because it holds the server actions and the
   * configured prefix. A draft whose invitation cannot be renamed offers nothing here.
   */
  readonly address: ReactNode;
  /**
   * The «Pedir contraseña» block of the «Publicar» tab (F13; S2.13, L18.1), rendered by the page because it holds the
   * server actions and the ready-to-share message of the code that was just saved. A caller who is not the invitation's
   * owner offers nothing here, and neither does a package that grants no code while the invitation stores none.
   */
  readonly password: ReactNode;
  /** Shown in «Contenido» instead of the fields when the pinned version left the catalog (the rest stays editable). */
  readonly readOnlyContent?: ReactNode;
  readonly actions: {
    readonly publish: (formData: FormData) => Promise<void>;
    readonly unpublish: (formData: FormData) => Promise<void>;
    readonly archive: (formData: FormData) => Promise<void>;
  };
}

export function EditorShell({
  readOnlyContent,
  invitationId,
  initialSection,
  access,
  allowedSections,
  collaboratorsHref,
  sections,
  omittable,
  content,
  places: storedPlaces,
  featureView,
  rsvpView,
  attendance,
  guestListHref,
  guestbookHref,
  guestAlbumHref,
  previewSrc,
  status,
  statusLabel,
  publicHref,
  slug,
  paymentPending,
  publishHint,
  tabMeta,
  detailPath,
  initialField,
  photoCount,
  publicUrl,
  reminderPreview,
  mainPhoto,
  gallery,
  payment,
  address,
  password,
  actions,
}: EditorShellProps) {
  // The tab the page asked for, as long as this caller may open it (F12; L17.5): a shared link that names a tab a
  // collaborator cannot use lands on the first one it can, never on an empty panel.
  const [section, setSection] = useState<EditorSection>(() =>
    landingSection(allowedSections, initialSection),
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);
  const [values, setValues] = useState<Record<string, unknown>>(() => ({ ...content }));
  const [places, setPlaces] = useState<StoredPlaces>(() => ({ ...storedPlaces }));
  const [features, setFeatures] = useState<FeatureValues>(() => ({
    timeZone: featureView.timeZone,
    whatsappPhone: featureView.whatsappPhone,
    playlistUrl: featureView.playlistUrl,
    itinerary: featureView.itinerary,
    giftRegistry: featureView.giftRegistry,
    lodging: featureView.lodging,
    livestream: featureView.livestream,
    // The opening animation switch starts from what the invitation stores, on by default (F10; L14.3).
    openingAnimation: featureView.openingAnimation,
    // The language starts from what the invitation stores, Spanish for a body written before F14 (F14; L19.1, L19.5).
    language: featureView.language,
    reminders: featureView.reminders,
  }));
  const [rsvp, setRsvp] = useState<RsvpValues>(() => ({
    deadline: rsvpView?.deadlineValue ?? "",
    partyLimit: rsvpView?.partyLimit ?? 1,
  }));
  /**
   * The plan the API holds right now (F1; L3.4): the drafts the page was rendered with, and then what each accepted
   * feature save carried. It is what tells a row the owner is retyping from a row that was never complete, so retyping
   * a stored moment saves nothing and «Quitar» still removes it.
   */
  const storedItinerary = useRef<ItineraryPayload | null>(storedPlanOf(featureView.itinerary));
  /**
   * The registry the API holds right now (F2; L4.4), with the same role the stored plan has: it tells a store the owner
   * is retyping from one that was never complete, so retyping a stored store saves nothing and «Quitar» removes it.
   */
  const storedGiftRegistry = useRef<GiftRegistryPayload | null>(
    storedRegistryOf(featureView.giftRegistry),
  );
  /**
   * The lodging the API holds right now (F4; L7.4), with the same role the stored plan and registry have: it tells a
   * hotel the owner is retyping from one that was never complete, so retyping a stored hotel saves nothing and «Quitar»
   * removes it.
   */
  const storedLodging = useRef<LodgingPayload | null>(storedLodgingOf(featureView.lodging));
  const featuresRef = useRef(features);
  featuresRef.current = features;
  const statusLine = useRef<HTMLDivElement>(null);
  // The field a missing-field link names, with the count that makes asking for the same field twice a new request (S2.4).
  const [focus, setFocus] = useState<FieldFocusRequest | undefined>(() =>
    initialField === undefined ? undefined : fieldFocus(initialField),
  );

  // A navigation to `?campo=<field>` (a shared address, or a link opened in another tab) is a new request too.
  useEffect(() => {
    if (initialField === undefined) {
      return;
    }
    setFocus((current) =>
      current?.field === initialField ? current : fieldFocus(initialField, current),
    );
  }, [initialField]);

  const autosave = useAutosave({
    invitationId,
    // The preview is reloaded only by a save the API accepted: its frame then reads the stored draft again.
    onSaved: (channel) => {
      if (channel === "features") {
        // The API now holds the plan this save carried, which is the drafts as they were when it was sent.
        const saved = itineraryPayloadOf(featuresRef.current.itinerary, storedItinerary.current);

        if (saved !== undefined) {
          storedItinerary.current = saved;
        }

        const registry = giftRegistryPayloadOf(
          featuresRef.current.giftRegistry,
          storedGiftRegistry.current,
        );

        if (registry !== undefined) {
          storedGiftRegistry.current = registry;
        }

        const lodging = lodgingPayloadOf(featuresRef.current.lodging, storedLodging.current);

        if (lodging !== undefined) {
          storedLodging.current = lodging;
        }
      }
      setPreviewKey((key) => key + 1);
    },
  });

  // The tab is mirrored into the URL so a reload, a shared link, and a server action's redirect all come back to it.
  // It is never a navigation: `replaceState` leaves the history and the server render untouched (S2).
  useEffect(() => {
    const url = new URL(window.location.href);

    if (url.searchParams.get(EDITOR_SECTION_PARAM) === section) {
      return;
    }

    url.searchParams.set(EDITOR_SECTION_PARAM, section);
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [section]);

  // A back navigation restores the URL the browser had; the tab follows it instead of silently disagreeing with it.
  useEffect(() => {
    const onPopState = () =>
      setSection(landingSection(allowedSections, sectionFromSearch(window.location.search)));

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [allowedSections]);

  const focusStatus = useCallback(() => {
    statusLine.current?.focus();
  }, []);

  const bridge = useMemo<AutosaveBridge>(
    () => ({
      state: autosave.state,
      unsaved: autosave.unsaved,
      flush: autosave.flush,
      focusStatus,
    }),
    [autosave.state, autosave.unsaved, autosave.flush, focusStatus],
  );

  const fields = useMemo(() => sections.flatMap((group) => group.fields), [sections]);
  /**
   * The fields the invitation still shows: the required fields of an omitted section stop counting, so «N de M listos»,
   * the first-steps card, the missing-field action, and the «Faltan» list all read the same count (T4; S8.3).
   */
  const shownFields = useMemo(
    () => shownFieldsOf(fields, omittable, omittedSectionKeys(values)),
    [fields, omittable, values],
  );
  const missing = missingRequiredNames(shownFields, values);
  // The three first steps and the progress above them, counted by `missingRequiredNames` itself, so «4 de 12» and the
  // «Contenido» tab never disagree (T1; S2.1).
  const progress = restrictedProgress(
    editorProgress({
      required: shownFields.filter((field) => field.required).length,
      missing: missing.length,
      photoCount,
      published: status === "PUBLISHED",
    }),
    allowedSections,
  );
  const next = progress.next;
  // A missing-field link opens the «Contenido» tab with the card of that field open and the field focused (S2.4). The
  // queue is flushed first, so the card never opens on a field whose value is still on its way.
  const openField = (name: string) => {
    if (!allowedSections.includes("contenido")) {
      return;
    }
    void autosave.flush();
    setSection("contenido");
    setFocus((current) => fieldFocus(name, current));
  };
  const issues = issuesOf(autosave.state);
  // The cards of «Contenido» are recomputed from the values the browser holds, so a closed card's summary, its state,
  // and the switch of its section follow every keystroke (T2; T4).
  const cards = useMemo(
    () => contentCards(sections, values, omittable),
    [sections, values, omittable],
  );

  const tabs: readonly EditorTabView[] = allowedSections.map((candidate) => {
    const meta =
      candidate === "contenido"
        ? progressMeta(progress.done, progress.total)
        : (tabMeta[candidate] ?? "");

    return { section: candidate, label: sectionTabLabel(candidate, meta), meta };
  });

  const changeContent = (name: string, next: unknown) => {
    setValues((current) => ({ ...current, [name]: next }));
    autosave.changeContent({ [name]: next });
  };

  /**
   * The switch of a card (T4; S3, S8.2): the stored list of omitted section keys travels through the same content
   * autosave every field uses, so the status line says whether it is on its way, and the values already typed in the
   * section stay stored — a key in this list never deletes content.
   */
  const showSection = (key: string, shown: boolean) => {
    changeContent(
      OMITTED_SECTIONS_PROPERTY,
      withSectionShown(omittedSectionKeys(values), key, shown),
    );
    // A switch is one deliberate action, not a keystroke: it is sent at once instead of waiting for the debounce.
    void autosave.flush();
  };

  const changeFeatures = (next: Partial<FeatureValues>) => {
    setFeatures((current) => ({ ...current, ...next }));

    // A plan change that leaves the complete moments as they were is not a save (F1; L3.4): a moment being added or
    // written, and the removal of one that was never complete, stay in the browser without a request — and without the
    // refusal an incomplete payload would earn.
    if (
      next.itinerary !== undefined &&
      !itineraryNeedsSave(features.itinerary, next.itinerary, storedItinerary.current)
    ) {
      return;
    }
    // The registry follows the same rule (F2; L4.4): an empty row being added or written, and the removal of one that
    // was never complete, stay in the browser without a request.
    if (
      next.giftRegistry !== undefined &&
      !giftRegistryNeedsSave(features.giftRegistry, next.giftRegistry, storedGiftRegistry.current)
    ) {
      return;
    }
    // The lodging follows the same rule (F4; L7.4): a hotel being added or written, and the removal of one that was
    // never complete, stay in the browser without a request.
    if (
      next.lodging !== undefined &&
      !lodgingNeedsSave(features.lodging, next.lodging, storedLodging.current)
    ) {
      return;
    }
    // And the livestream (F9; L12.1): a link still being typed stays in the browser, and clearing it is a save.
    if (
      next.livestream !== undefined &&
      !livestreamNeedsSave(features.livestream, next.livestream)
    ) {
      return;
    }
    autosave.changeFeatures(next);
  };

  // The place search of the address fields (S1, S2): the browser asks a server action, never the API, and a stored
  // point answers the invitation's whole map so every address field's note is read back from one place.
  const searchPlaces = useCallback(
    (query: string): Promise<PlaceSearchResult> => searchPlacesAction(invitationId, query),
    [invitationId],
  );
  const savePlace = useCallback(
    async (field: string, point: PlacePoint): Promise<PlaceWriteResult> => {
      const written = await savePlaceAction(invitationId, field, point);

      if (written.ok) {
        setPlaces(written.places);
      }
      return written;
    },
    [invitationId],
  );
  const place = useMemo(
    () => ({ places, onSearch: searchPlaces, onSavePlace: savePlace }),
    [places, searchPlaces, savePlace],
  );

  const changeRsvp = (next: { deadline?: string | null; partyLimit?: number }) => {
    setRsvp((current) => ({
      deadline: next.deadline === undefined ? current.deadline : (next.deadline ?? ""),
      partyLimit: next.partyLimit === undefined ? current.partyLimit : next.partyLimit,
    }));
    autosave.changeRsvp(next);
  };

  const panel = (() => {
    switch (section) {
      case "fotos":
        return (
          <Panel heading={EDITOR_COPY.tabs.fotos} hint={EDITOR_COPY.photosHint}>
            {mainPhoto}
            {gallery}
          </Panel>
        );
      case "funciones":
        return (
          <Panel heading={FEATURE_COPY.sectionTitle} hint={FEATURE_COPY.sectionHint}>
            <FeatureFields
              issues={issues}
              onChange={changeFeatures}
              onFlush={() => void autosave.flush()}
              reminderPreview={reminderPreview}
              values={features}
              view={featureView}
            />
            {/* The owners' messages are signed by the guests, so the tab links to their own screen (F7; L10.6).
                Moderating them is the owner's alone (L17.2), so a collaborator is offered no way in. */}
            {guestbookHref === undefined || !access.showGuestbook ? null : (
              <p className="mt-4">
                <GuardedLink className={textButton} href={guestbookHref}>
                  {EDITOR_COPY.funcionesGuestbookOpen}
                </GuardedLink>
              </p>
            )}
            {/* The guests' photos wait for the owner's review, so the tab links to their own screen (F8; L11.6). */}
            {guestAlbumHref === undefined || !access.canEditContent ? null : (
              <p className="mt-4">
                <GuardedLink className={textButton} href={guestAlbumHref}>
                  {EDITOR_COPY.funcionesGuestAlbumOpen}
                </GuardedLink>
              </p>
            )}
            {/* Co-hosts (F12; L17.5): the owner's own screen, offered only while the package grants the key. */}
            {collaboratorsHref === undefined ? null : (
              <p className="mt-4">
                <GuardedLink className={textButton} href={collaboratorsHref}>
                  {EDITOR_COPY.funcionesCollaboratorsOpen}
                </GuardedLink>
              </p>
            )}
          </Panel>
        );
      case "asistencia":
        return (
          <Panel heading={RSVP_COPY.sectionTitle} hint={RSVP_COPY.sectionHint}>
            {rsvpView === undefined ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm leading-6 text-muted">
                  {attendance === "guest-list"
                    ? EDITOR_COPY.attendanceGuestListNote
                    : EDITOR_COPY.attendanceNoRsvp}
                </p>
                {attendance === "guest-list" && guestListHref !== undefined ? (
                  <p>
                    <GuardedLink className={textButton} href={guestListHref}>
                      {EDITOR_COPY.attendanceGuestListOpen}
                    </GuardedLink>
                  </p>
                ) : null}
              </div>
            ) : access.owner ? (
              <RsvpFields
                issues={issues}
                onChange={changeRsvp}
                onFlush={() => void autosave.flush()}
                values={rsvp}
                view={rsvpView}
              />
            ) : (
              // The settings are the owner's alone (L17.2), so a collaborator that may see attendance reads them and
              // changes nothing; the way to the answers stays.
              <div className="flex flex-col gap-3">
                <p className={settingReadOnly}>
                  {RSVP_COPY.deadlineLabel}:{" "}
                  <span className="font-normal text-ink">
                    {rsvpView.deadlineText === "" ? RSVP_COPY.deadlineNone : rsvpView.deadlineText}
                  </span>
                </p>
                <p className={settingReadOnly}>
                  {RSVP_COPY.partyLimitLabel}:{" "}
                  <span className="font-normal text-ink">
                    {partySizeLabel(rsvpView.partyLimit)}
                  </span>
                </p>
                <p className="text-sm leading-6 text-muted">{RSVP_COPY.ownerOnlyNote}</p>
                {guestListHref === undefined ? null : (
                  <p>
                    <GuardedLink className={textButton} href={guestListHref}>
                      {EDITOR_COPY.attendanceGuestListOpen}
                    </GuardedLink>
                  </p>
                )}
              </div>
            )}
          </Panel>
        );
      case "publicar":
        return (
          <Panel heading={INVITATION_COPY.publishHeading}>
            <div className="rounded-field bg-rose-50/70 p-4 ring-1 ring-rose-100">
              <p className={miniLabel}>{INVITATION_COPY.statusLabel}</p>
              <p className="mt-1.5">
                <StatusBadge label={statusLabel} />
              </p>
              {publicHref === null ? (
                <>
                  <p className={`${miniLabel} mt-4`}>{INVITATION_COPY.slugLabel}</p>
                  <p className="mt-1.5 font-medium break-all text-ink">{slug}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{INVITATION_COPY.slugHint}</p>
                </>
              ) : null}
              {missing.length === 0 ? null : (
                <div className="mt-4">
                  <MissingFieldLinks
                    detailPath={detailPath}
                    fields={fields}
                    names={missing}
                    onOpen={openField}
                  />
                </div>
              )}
            </div>

            {/* The address where the invitation is published, and the one place it changes (F11; L15.4). Renaming it
                is owner-only (L17.2), so a collaborator sees no field that could only be refused. */}
            {access.showAddress ? address : null}

            {/* The access code of the invitation (F13; L18.1). Owner-only, like the address above: it decides who may
                see the invitation at all, so it is not a collaborator's to change. */}
            {password}

            {status === "PUBLISHED" ? (
              <>
                <p className={statusNote}>{INVITATION_COPY.publishedNote}</p>
                {/* The success panel: the three large actions of a published invitation (T1; S2.2). */}
                <SharePanel publicUrl={publicUrl} />
              </>
            ) : null}

            {/* The payment panel and the checkout: the owner's alone (L17.2). */}
            {access.showPayment ? payment : null}

            {status === "DRAFT" && access.canPublish ? (
              <GuardedForm
                action={actions.publish}
                className="flex flex-col gap-3 rounded-field bg-surface p-4 ring-1 ring-gold/45"
                section="publicar"
              >
                <input name="id" type="hidden" value={invitationId} />
                <p className={miniLabel}>{INVITATION_COPY.publishHeading}</p>
                <p className="text-sm leading-6 text-muted">{publishHint}</p>
                {paymentPending ? (
                  <p className={fieldHint}>{PAYMENT_COPY.publishBlockedHint}</p>
                ) : null}
                <button className={primaryButton} disabled={paymentPending} type="submit">
                  {INVITATION_COPY.publish}
                </button>
              </GuardedForm>
            ) : null}

            {status === "PUBLISHED" && access.canPublish ? (
              <GuardedForm
                action={actions.unpublish}
                className="flex flex-col gap-3 rounded-field bg-surface p-4 ring-1 ring-gold/45"
                section="publicar"
              >
                <input name="id" type="hidden" value={invitationId} />
                <p className={miniLabel}>{INVITATION_COPY.unpublishHeading}</p>
                <p className="text-sm leading-6 text-muted">{INVITATION_COPY.unpublishHint}</p>
                <div>
                  <button className={quietButton} type="submit">
                    {INVITATION_COPY.unpublish}
                  </button>
                </div>
              </GuardedForm>
            ) : null}

            {access.showArchive ? (
              <GuardedForm
                action={actions.archive}
                className="flex flex-col gap-3 rounded-field bg-surface p-4 ring-1 ring-gold/45"
                section="publicar"
              >
                <input name="id" type="hidden" value={invitationId} />
                <p className={miniLabel}>{INVITATION_COPY.archiveHeading}</p>
                <p className="text-sm leading-6 text-muted">{INVITATION_COPY.archiveHint}</p>
                <div>
                  <button className={quietButton} type="submit">
                    {INVITATION_COPY.archive}
                  </button>
                </div>
              </GuardedForm>
            ) : null}
          </Panel>
        );
      default:
        return (
          <Panel heading={EDITOR_COPY.tabs.contenido} hint={EDITOR_COPY.contentHint}>
            {/* The read-only summary is a block the page rendered on the server, so it is not one of the children React
                created here: the panel gives it its own stable key, and the tab renders a list of one (T3; S4). */}
            {readOnlyContent === undefined ? (
              <ContentCards
                cards={cards}
                focus={focus}
                idPrefix="content"
                issues={issues}
                omittable={omittable}
                onChange={changeContent}
                onFlush={() => void autosave.flush()}
                onShowSection={showSection}
                place={place}
                values={values}
              />
            ) : (
              <Fragment key="read-only-content">{readOnlyContent}</Fragment>
            )}
          </Panel>
        );
    }
  })();

  return (
    <AutosaveBridgeProvider bridge={bridge}>
      {/*
        `data-editor-shell` is the hook `app/globals.css` uses to let the phone's save-status strip stick: the customer
        frame is `overflow-hidden`, which is a scroll container that never scrolls, and this page's frame is clipped
        instead (T2; S2).
      */}
      <div
        className="grid gap-4 pb-28 lg:grid-cols-[9.5rem_minmax(0,1fr)_20rem] lg:items-start lg:gap-5 lg:pb-0 xl:grid-cols-[11rem_minmax(0,1fr)_24.5rem] xl:gap-6 2xl:grid-cols-[12rem_minmax(0,1fr)_28rem] 2xl:gap-8"
        data-editor-shell=""
      >
        {access.canEditContent ? (
          <div className="lg:col-span-3">
            <FirstStepsCard
              detailPath={detailPath}
              fields={fields}
              missing={missing}
              onOpen={openField}
              onSelect={setSection}
              progress={progress}
            />
          </div>
        ) : null}

        <div className="lg:hidden">
          <EditorTabList
            active={section}
            className="-mx-1 px-1"
            idPrefix="editor-row"
            layout="row"
            onSelect={setSection}
            panelId={PANEL_ID}
            tabs={tabs}
          />
        </div>

        <div className="hidden lg:flex lg:flex-col lg:gap-3">
          <EditorTabList
            active={section}
            className="lg:sticky lg:top-4"
            idPrefix="editor-rail"
            layout="rail"
            onSelect={setSection}
            panelId={PANEL_ID}
            tabs={tabs}
          />
          <p className="rounded-[0.875rem] bg-surface/75 px-3 py-3 text-xs leading-5 text-muted ring-1 ring-rose-100">
            {EDITOR_COPY.railNote}
          </p>
        </div>

        <div className="min-w-0">
          {/*
            The form column is its own scroll area from `lg` up, so the status line below can be sticky inside it: the
            page shell that wraps every customer page is `overflow-hidden`, which would make `position: sticky` inert
            against the document. On a phone the column keeps the page's own scrolling, and the frame of this page is
            clipped instead of hidden (`app/globals.css`, keyed on `data-editor-shell`), so the same strip sticks to the
            top of the screen while the fields scroll under it (T2; S2).
          */}
          <div className="rounded-panel bg-surface/90 ring-1 ring-gold/45 lg:max-h-[calc(100dvh-19rem)] lg:overflow-y-auto lg:overscroll-contain">
            {/*
              The one status line of the editor: sticky, so it stays readable while the owner scrolls the fields, and
              focusable, so a submit that could not save can point at it.
            */}
            <div
              className="sticky top-0 z-20 rounded-t-panel bg-surface px-3 pt-3"
              id={STATUS_ID}
              ref={statusLine}
              tabIndex={-1}
            >
              <div className="flex flex-wrap items-start gap-2">
                <SaveStatus
                  className="min-w-0 flex-1"
                  onRetry={autosave.retry}
                  state={autosave.state}
                />
                {/* Only while something is still waiting to be stored, so a settled editor shows no bar at all. */}
                {!autosave.unsaved ? null : (
                  <button
                    className={saveNowButton}
                    disabled={!autosave.unsaved}
                    onClick={() => void autosave.flush()}
                    type="button"
                  >
                    {EDITOR_COPY.saveNow}
                  </button>
                )}
              </div>
            </div>

            <div
              aria-label={EDITOR_COPY.tabs[section]}
              className="px-4 pb-7 pt-4 sm:px-5"
              id={PANEL_ID}
              role="tabpanel"
            >
              {panel}
            </div>
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-4 flex flex-col gap-2">
            <p className="text-[0.65rem] font-semibold tracking-[0.12em] uppercase text-primary">
              {EDITOR_COPY.previewCaption}
            </p>
            <div className="rounded-panel bg-surface p-1.5 shadow-soft ring-1 ring-rose-100">
              <PreviewFrame
                className="mx-auto h-[min(76vh,44rem)] max-w-[390px] rounded-[1.1rem]"
                reloadKey={previewKey}
                src={previewSrc}
              />
            </div>
            <p className="text-xs leading-5 text-muted">{EDITOR_COPY.previewNote}</p>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-1.5 bg-surface/95 px-4 py-3 ring-1 ring-rose-100 backdrop-blur-sm lg:hidden">
        <div className={next === undefined ? undefined : "grid grid-cols-2 gap-2"}>
          <button
            className={`${quietButton} w-full`}
            onClick={() => setPreviewOpen(true)}
            type="button"
          >
            {EDITOR_COPY.previewOpen}
          </button>
          {/* The step that comes next, so the phone is not only a preview (T1; S2.5). */}
          {next === undefined ? null : (
            <button className={phoneNext} onClick={() => setSection(next.section)} type="button">
              {nextStepLabel(next.section)}
            </button>
          )}
        </div>
        <p className="text-center text-xs leading-5 text-muted">{EDITOR_COPY.previewPhoneNote}</p>
      </div>

      <PreviewDialog
        onClose={() => setPreviewOpen(false)}
        open={previewOpen}
        reloadKey={previewKey}
        src={previewSrc}
      />
    </AutosaveBridgeProvider>
  );
}
