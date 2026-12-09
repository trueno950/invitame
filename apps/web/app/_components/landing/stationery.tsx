import type { ComponentType } from "react";

import {
  type GalleryDesign,
  type GalleryThumbnail,
  LANDING_COPY,
  type SampleCard,
} from "../../../lib/landing/copy.ts";
import { Art } from "./art.tsx";
import styles from "./landing.module.css";

/*
 * Sample stationery of the landing (M2 T8l; S35, S37): the hero shows an illustration of what an
 * invitation looks like, and each gallery card shows the mini stationery of its occasion line (S3).
 * Every drawing sits inside an element that is labeled as a sample or hidden from assistive
 * technology, so its printed names and dates are never read as real content.
 */

const { hero } = LANDING_COPY;

function Kicker({ card }: { card: SampleCard }) {
  return card.kicker ? <span className={styles.kicker}>{card.kicker}</span> : null;
}

function Seal({ monogram }: { monogram: string }) {
  return (
    <span className={styles.seal}>
      <span className={styles.monogram}>{monogram}</span>
    </span>
  );
}

/** The hero illustration: invitations fanned out of the envelope, the phone, and the bouquets. */
export function HeroStationery() {
  const { xv, wedding, birthday, phone } = hero;
  return (
    <>
      <span className={styles.arch} />
      <Art className={styles.rosesBack} eager name="bouquet" />
      <span className={styles.envelope}>
        <Art eager name="envelope" />
        <Art className={styles.envelopeSpray} eager name="envelopeSpray" />
        <Seal monogram={hero.monogram} />
      </span>

      <span className={`${styles.card} ${styles.cardXv} ${styles.scalloped}`}>
        <span className={styles.cardBody}>
          <span className={styles.foilFrame} />
          <Art className={`${styles.corner} ${styles.cornerStart}`} eager name="cardCorner" />
          <Art className={`${styles.corner} ${styles.cornerEnd}`} eager name="cardCorner" />
          <Art className={styles.crown} eager name="crown" />
          <Kicker card={xv} />
          <span className={styles.name}>{xv.name}</span>
          <span className={styles.rule} />
          <span className={styles.date}>{xv.date}</span>
        </span>
      </span>

      <span className={`${styles.card} ${styles.cardBirthday} ${styles.scalloped}`}>
        <span className={styles.cardBody}>
          <span className={`${styles.foilFrame} ${styles.foilFrameLeaf}`} />
          <Art className={styles.bunting} eager name="bunting" />
          <Art className={styles.balloons} eager name="balloons" />
          <span className={styles.name}>{birthday.name}</span>
          <span className={styles.age}>
            {birthday.turns} <b>{birthday.age}</b>
          </span>
          <span className={styles.rule} />
          <span className={styles.date}>{birthday.date}</span>
        </span>
      </span>

      <span className={`${styles.card} ${styles.cardWedding}`}>
        <span className={styles.cardBody}>
          <span className={styles.archFrame} />
          <Art className={styles.garland} eager name="garland" />
          <Kicker card={wedding} />
          <span className={styles.name}>{wedding.name}</span>
          <span className={styles.rule} />
          <span className={styles.when}>{wedding.date}</span>
        </span>
      </span>

      <span className={styles.phone}>
        <span className={styles.screen}>
          <span className={styles.island} />
          <span className={styles.cover}>
            <Art eager name="garland" />
            <span className={styles.name}>{phone.name}</span>
          </span>
          <span className={styles.kicker}>{phone.kicker}</span>
          <span className={styles.date}>{phone.date}</span>
          <span className={styles.countLabel}>{phone.countdownLabel}</span>
          <span className={styles.count}>
            {phone.countdown.map(({ value, unit }) => (
              <span key={unit}>
                {value}
                <small>{unit}</small>
              </span>
            ))}
          </span>
          <span className={styles.reply}>{phone.reply}</span>
        </span>
      </span>
    </>
  );
}

type Design = GalleryDesign;

/** The mini stationery layout of each kind of celebration; `GalleryThumbnail` picks one. */
const MINIS: Record<GalleryThumbnail, ComponentType<{ design: Design }>> = {
  garden: GardenMini,
  xv: XvMini,
  wine: WineMini,
  party: PartyMini,
};

const TINTS: Record<GalleryThumbnail, string | undefined> = {
  garden: styles.tintGarden,
  xv: styles.tintXv,
  wine: styles.tintWine,
  party: styles.tintParty,
};

/** The sample invitation of one gallery card, in the paper tint of its line. */
export function DesignThumbnail({ design }: { design: Design }) {
  const Mini = MINIS[design.thumbnail];
  return (
    <span aria-hidden="true" className={`${styles.thumb} ${TINTS[design.thumbnail]}`}>
      <span className={`${styles.sheet} ${styles.sheetOne}`} />
      <span className={`${styles.sheet} ${styles.sheetTwo}`} />
      <Mini design={design} />
    </span>
  );
}

function GardenMini({ design }: { design: Design }) {
  const { sample } = design;
  return (
    <span className={`${styles.mini} ${styles.miniGarden}`}>
      <span className={styles.cardBody}>
        <span className={styles.foilFrame} />
        <Art className={styles.garland} name="garland" />
        <Kicker card={sample} />
        <span className={styles.name}>{sample.name}</span>
        <span className={styles.rule} />
        <span className={styles.when}>{sample.date}</span>
      </span>
    </span>
  );
}

function XvMini({ design }: { design: Design }) {
  const { sample } = design;
  return (
    <span className={`${styles.mini} ${styles.miniXv} ${styles.scalloped}`}>
      <span className={styles.cardBody}>
        <span className={styles.foilFrame} />
        <Art className={`${styles.corner} ${styles.cornerStart}`} name="cardCorner" />
        <Art className={`${styles.corner} ${styles.cornerEnd}`} name="cardCorner" />
        <Art className={styles.crown} name="crown" />
        <Kicker card={sample} />
        <span className={styles.name}>{sample.name}</span>
        <span className={styles.rule} />
        <span className={styles.date}>{sample.date}</span>
      </span>
    </span>
  );
}

function WineMini({ design }: { design: Design }) {
  const { sample } = design;
  return (
    <span className={`${styles.mini} ${styles.miniWine}`}>
      <span className={styles.cardBody}>
        <span className={styles.damask} />
        <Seal monogram={design.monogram ?? ""} />
        <Kicker card={sample} />
        <span className={styles.name}>{sample.name}</span>
        <span className={styles.rule} />
        <span className={styles.when}>{sample.date}</span>
      </span>
    </span>
  );
}

function PartyMini({ design }: { design: Design }) {
  const { sample } = design;
  return (
    <span className={`${styles.mini} ${styles.miniParty} ${styles.scalloped}`}>
      <span className={styles.cardBody}>
        <span className={`${styles.foilFrame} ${styles.foilFrameLeaf}`} />
        <Art className={styles.bunting} name="bunting" />
        <Art className={styles.balloons} name="balloons" />
        <span className={styles.name}>{sample.name}</span>
        {design.age ? (
          <span className={styles.age}>
            {design.turns} <b>{design.age}</b>
          </span>
        ) : null}
        <span className={styles.rule} />
        <span className={styles.date}>{sample.date}</span>
      </span>
    </span>
  );
}
