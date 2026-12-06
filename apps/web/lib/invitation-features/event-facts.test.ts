import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  babyShowerEventFacts,
  baptismArchEventFacts,
  baptismEventFacts,
  baptismOrnamentalEventFacts,
  birthdayMapEventFacts,
  birthdayPosterEventFacts,
  birthdayStoryEventFacts,
  EVENT_FACTS,
  eventFactsFor,
  weddingEditorialEventFacts,
  weddingScenesEventFacts,
  weddingStationeryEventFacts,
  xvEditorialEventFacts,
  xvScenesEventFacts,
  xvStationeryEventFacts,
} from "./event-facts.ts";
import { isAddressFieldName } from "./place-point.ts";

// The event facts of a layout (S4): the celebration title, when it starts, and the places a guest can be
// sent to. Each layout reads them from its own parsed content through a pure function, and the allow-listed
// map is the only place a `componentKey` becomes one of those functions, so no catalog name selects code.

const BIRTHDAY = {
  celebrantName: "Mateo",
  age: 7,
  date: "2026-12-05",
  time: "16:30",
  location: "Jardín Los Arcos",
  address: "Av. de las Flores 214, Ciudad de México",
  mainPhoto: "https://example.com/mateo.svg",
  message: "¡Ven a celebrar conmigo!",
};

const BABY_SHOWER = {
  hosts: "Mariana y Lucía Ruiz",
  date: "2027-03-13",
  time: "12:00",
  location: "Jardín Las Palmas",
  address: "Av. de los Cedros 88, Ciudad de México",
  message: "¡Te esperamos para celebrar!",
  rsvpContact: "Confirma con Mariana al 55 1234 5678",
};

const BAPTISM = {
  celebrantName: "Emilia",
  date: "2027-04-11",
  parents: "Diego y Valentina Ortiz",
  godparents: "Andrés Ortiz y Camila Reyes",
  ceremonyPlace: "Parroquia San Miguel",
  ceremonyAddress: "Calle Hidalgo 45, Centro, Querétaro",
  ceremonyTime: "11:00",
  receptionPlace: "Casa de los abuelos",
  receptionAddress: "Av. de los Fresnos 210, Querétaro",
  receptionTime: "13:30",
  message: "Acompáñanos a dar la bienvenida a Emilia.",
  rsvpContact: "Confirma con Valentina al 55 9876 5432",
};

const XV = {
  celebrantName: "Valentina Ramírez",
  date: "2026-08-15",
  parents: "Miguel Ramírez Alcántara\nAdriana Solís de Ramírez",
  honorSponsors: "Joaquín Esquivel del Valle\nMariana Robles de Esquivel",
  ceremonyPlace: "Parroquia de San Agustín",
  ceremonyAddress: "Calle de los Fresnos 132, Ciudad de México",
  ceremonyTime: "18:00",
  receptionPlace: "Jardín de los Olivos",
  receptionAddress: "Camino Real a Santa Fe 41, Ciudad de México",
  receptionTime: "20:30",
  dressCode: "Formal · etiqueta",
  message: "Hay días que se esperan toda una vida.",
  rsvpContact: "Adriana Solís · 55 8120 4471",
};

const WEDDING = {
  coupleNameOne: "Ana Sofía",
  coupleNameTwo: "Daniel",
  date: "2026-09-12",
  ceremonyPlace: "Parroquia de Santa Ana",
  ceremonyAddress: "Av. Juárez 120, Centro, Querétaro",
  ceremonyTime: "17:00",
  receptionPlace: "Hacienda San Gabriel",
  receptionAddress: "Camino a la Hacienda 8, Querétaro",
  receptionTime: "19:30",
  dressCode: "Formal",
  message: "Nos encantaría celebrar contigo.",
  rsvpContact: "Confirma con Ana Sofía al 55 1234 5678",
};

describe("event facts per layout", () => {
  it("reads the three birthday layouts from the one content shape they share", () => {
    const facts = birthdayMapEventFacts(BIRTHDAY);

    assert.deepEqual(facts, {
      title: "Cumpleaños de Mateo",
      date: "2026-12-05",
      time: "16:30",
      places: [
        {
          label: "Lugar",
          field: "address",
          name: "Jardín Los Arcos",
          address: "Av. de las Flores 214, Ciudad de México",
        },
      ],
    });
    assert.deepEqual(birthdayPosterEventFacts(BIRTHDAY), facts);
    assert.deepEqual(birthdayStoryEventFacts(BIRTHDAY), facts);
  });

  it("names the baby shower after the baby, or after the hosts when the name is a surprise", () => {
    assert.equal(babyShowerEventFacts(BABY_SHOWER).title, "Baby shower de Mariana y Lucía Ruiz");
    assert.equal(
      babyShowerEventFacts({ ...BABY_SHOWER, babyName: "Sofía" }).title,
      "Baby shower de Sofía",
    );
    assert.deepEqual(babyShowerEventFacts(BABY_SHOWER), {
      title: "Baby shower de Mariana y Lucía Ruiz",
      date: "2027-03-13",
      time: "12:00",
      places: [
        {
          label: "Lugar",
          field: "address",
          name: "Jardín Las Palmas",
          address: "Av. de los Cedros 88, Ciudad de México",
        },
      ],
    });
  });

  it("gives a baptism both its ceremony and its reception, starting at the ceremony", () => {
    assert.deepEqual(baptismEventFacts(BAPTISM), {
      title: "Bautizo de Emilia",
      date: "2027-04-11",
      time: "11:00",
      places: [
        {
          label: "Ceremonia",
          field: "ceremonyAddress",
          name: "Parroquia San Miguel",
          address: "Calle Hidalgo 45, Centro, Querétaro",
        },
        {
          label: "Recepción",
          field: "receptionAddress",
          name: "Casa de los abuelos",
          address: "Av. de los Fresnos 210, Querétaro",
        },
      ],
    });
  });

  it("names an XV after the celebrant and a wedding after the couple", () => {
    assert.deepEqual(xvStationeryEventFacts(XV), {
      title: "XV años de Valentina Ramírez",
      date: "2026-08-15",
      time: "18:00",
      places: [
        {
          label: "Ceremonia",
          field: "ceremonyAddress",
          name: "Parroquia de San Agustín",
          address: "Calle de los Fresnos 132, Ciudad de México",
        },
        {
          label: "Recepción",
          field: "receptionAddress",
          name: "Jardín de los Olivos",
          address: "Camino Real a Santa Fe 41, Ciudad de México",
        },
      ],
    });
    assert.deepEqual(weddingStationeryEventFacts(WEDDING), {
      title: "Boda de Ana Sofía y Daniel",
      date: "2026-09-12",
      time: "17:00",
      places: [
        {
          label: "Ceremonia",
          field: "ceremonyAddress",
          name: "Parroquia de Santa Ana",
          address: "Av. Juárez 120, Centro, Querétaro",
        },
        {
          label: "Recepción",
          field: "receptionAddress",
          name: "Hacienda San Gabriel",
          address: "Camino a la Hacienda 8, Querétaro",
        },
      ],
    });
  });

  it("gives the formal baptism the same facts as the themed one", () => {
    assert.deepEqual(baptismArchEventFacts(BAPTISM), baptismEventFacts(BAPTISM));
  });

  it("gives the ornamental baptism exactly the facts of its arch sibling", () => {
    // E4b (S5): a second visual direction over the same content contract, so a guest feature (countdown, map,
    // calendar, WhatsApp) behaves the same whichever elegant layout the baptism renders.
    assert.deepEqual(baptismOrnamentalEventFacts(BAPTISM), baptismArchEventFacts(BAPTISM));
    assert.equal(baptismOrnamentalEventFacts(BAPTISM).title, "Bautizo de Emilia");
  });

  it("is pure: the same content answers the same facts and stays unchanged", () => {
    const content = structuredClone(BAPTISM);
    const first = baptismEventFacts(content);

    assert.deepEqual(baptismEventFacts(content), first);
    assert.notEqual(baptismEventFacts(content), first);
    assert.deepEqual(content, BAPTISM);
  });

  it("is keyed by an allow-listed component key and answers nothing for any other key", () => {
    assert.deepEqual(
      [...EVENT_FACTS.keys()],
      [
        "birthday-map-01",
        "birthday-poster-01",
        "birthday-story-01",
        "baby-shower-classic-01",
        "baptism-classic-01",
        "baptism-arch-01",
        "baptism-ornamental-01",
        "xv-stationery-01",
        "wedding-stationery-01",
        "xv-editorial-01",
        "wedding-editorial-01",
        "xv-scenes-01",
        "wedding-scenes-01",
      ],
    );
    assert.deepEqual(eventFactsFor("birthday-map-01", BIRTHDAY), birthdayMapEventFacts(BIRTHDAY));
    assert.deepEqual(eventFactsFor("baptism-classic-01", BAPTISM), baptismEventFacts(BAPTISM));
    assert.deepEqual(eventFactsFor("baptism-arch-01", BAPTISM), baptismArchEventFacts(BAPTISM));
    assert.deepEqual(
      eventFactsFor("baptism-ornamental-01", BAPTISM),
      baptismArchEventFacts(BAPTISM),
    );
    assert.deepEqual(eventFactsFor("xv-stationery-01", XV), xvStationeryEventFacts(XV));
    assert.deepEqual(
      eventFactsFor("wedding-stationery-01", WEDDING),
      weddingStationeryEventFacts(WEDDING),
    );
    assert.deepEqual(eventFactsFor("xv-editorial-01", XV), xvEditorialEventFacts(XV));
    assert.deepEqual(
      eventFactsFor("wedding-editorial-01", WEDDING),
      weddingEditorialEventFacts(WEDDING),
    );
    assert.deepEqual(eventFactsFor("xv-scenes-01", XV), xvScenesEventFacts(XV));
    assert.deepEqual(eventFactsFor("wedding-scenes-01", WEDDING), weddingScenesEventFacts(WEDDING));
    assert.equal(eventFactsFor("formal-classic-01", BAPTISM), undefined);
    assert.equal(eventFactsFor("__proto__", BAPTISM), undefined);
    assert.equal(eventFactsFor("constructor", BAPTISM), undefined);
    assert.equal(eventFactsFor("toString", BAPTISM), undefined);
  });

  it("refuses content its own layout cannot render, naming the layout", () => {
    assert.throws(() => baptismEventFacts({ ...BAPTISM, ceremonyTime: "25:00" }), {
      name: "RendererPropsError",
      message: /baptism-classic-01/,
    });
    assert.throws(() => birthdayMapEventFacts({ ...BIRTHDAY, age: 0 }), {
      name: "RendererPropsError",
      message: /birthday-map-01/,
    });
    assert.throws(() => xvStationeryEventFacts({ ...XV, ceremonyTime: "25:00" }), {
      name: "RendererPropsError",
      message: /xv-stationery-01/,
    });
    assert.throws(() => weddingStationeryEventFacts({ ...WEDDING, coupleNameTwo: "" }), {
      name: "RendererPropsError",
      message: /wedding-stationery-01/,
    });
    assert.throws(() => xvEditorialEventFacts({ ...XV, ceremonyTime: "25:00" }), {
      name: "RendererPropsError",
      message: /xv-editorial-01/,
    });
    assert.throws(() => weddingEditorialEventFacts({ ...WEDDING, coupleNameTwo: "" }), {
      name: "RendererPropsError",
      message: /wedding-editorial-01/,
    });
    assert.throws(() => xvScenesEventFacts({ ...XV, ceremonyTime: "25:00" }), {
      name: "RendererPropsError",
      message: /xv-scenes-01/,
    });
    assert.throws(() => weddingScenesEventFacts({ ...WEDDING, coupleNameTwo: "" }), {
      name: "RendererPropsError",
      message: /wedding-scenes-01/,
    });
    assert.throws(() => baptismOrnamentalEventFacts({ ...BAPTISM, date: "2027-02-30" }), {
      name: "RendererPropsError",
      message: /baptism-ornamental-01/,
    });
  });
});

describe("event facts with an omitted section (S8.3)", () => {
  const HIDDEN_CEREMONY = ["ceremonyPlace", "ceremonyAddress", "ceremonyTime"] as const;
  const HIDDEN_RECEPTION = ["receptionPlace", "receptionAddress", "receptionTime"] as const;

  it("drops the ceremony and starts the day at the reception", () => {
    const facts = weddingStationeryEventFacts(WEDDING, HIDDEN_CEREMONY);

    assert.equal(facts.time, "19:30");
    assert.deepEqual(facts.places, [
      {
        label: "Recepción",
        field: "receptionAddress",
        name: "Hacienda San Gabriel",
        address: "Camino a la Hacienda 8, Querétaro",
      },
    ]);
    assert.equal(weddingStationeryEventFacts(WEDDING, HIDDEN_CEREMONY).time, "19:30");
  });

  it("drops the reception and keeps the ceremony as the day's only place", () => {
    const facts = xvStationeryEventFacts(XV, HIDDEN_RECEPTION);

    assert.equal(facts.time, "18:00");
    assert.deepEqual(
      facts.places.map((place) => place.label),
      ["Ceremonia"],
    );
    assert.equal(xvStationeryEventFacts(XV, HIDDEN_RECEPTION).time, "18:00");
    assert.equal(baptismEventFacts(BAPTISM, HIDDEN_RECEPTION).time, "11:00");
  });

  it("reads the content of a layout whose own sections are omitted", () => {
    // A birthday hides its age, its photo, and its message: the facts name only the celebration and the place.
    const { age: _age, mainPhoto: _photo, message: _message, ...rest } = BIRTHDAY;

    assert.deepEqual(birthdayPosterEventFacts(rest, ["age", "mainPhoto", "message"]), {
      title: "Cumpleaños de Mateo",
      date: "2026-12-05",
      time: "16:30",
      places: [
        {
          label: "Lugar",
          field: "address",
          name: "Jardín Los Arcos",
          address: "Av. de las Flores 214, Ciudad de México",
        },
      ],
    });
    assert.deepEqual(babyShowerEventFacts({ ...BABY_SHOWER, message: undefined }, ["message"]), {
      title: "Baby shower de Mariana y Lucía Ruiz",
      date: "2027-03-13",
      time: "12:00",
      places: [
        {
          label: "Lugar",
          field: "address",
          name: "Jardín Las Palmas",
          address: "Av. de los Cedros 88, Ciudad de México",
        },
      ],
    });
  });

  it("reads a hidden place through the allow-listed key, the way the page does", () => {
    assert.deepEqual(
      eventFactsFor("wedding-stationery-01", WEDDING, HIDDEN_RECEPTION)?.places.map(
        (place) => place.label,
      ),
      ["Ceremonia"],
    );
  });
});

describe("the address field of each place (S1, S2)", () => {
  // The point of a place is stored under the content field the layout shows, so a place names that field and the
  // public `places` map keys it. The name is the schema rule the API also applies, never a layout name.
  it("names the content field each place comes from", () => {
    for (const facts of [
      birthdayPosterEventFacts(BIRTHDAY),
      babyShowerEventFacts(BABY_SHOWER),
      baptismEventFacts(BAPTISM),
      xvStationeryEventFacts(XV),
      weddingStationeryEventFacts(WEDDING),
    ]) {
      assert.equal(
        facts.places.every((place) => isAddressFieldName(place.field)),
        true,
      );
    }
    assert.deepEqual(
      baptismEventFacts(BAPTISM).places.map((place) => place.field),
      ["ceremonyAddress", "receptionAddress"],
    );
    assert.deepEqual(
      birthdayPosterEventFacts(BIRTHDAY).places.map((place) => place.field),
      ["address"],
    );
  });

  it("keeps the text each place already carried", () => {
    const [ceremony] = baptismEventFacts(BAPTISM).places;

    assert.equal(ceremony?.name, "Parroquia San Miguel");
    assert.equal(ceremony?.address, "Calle Hidalgo 45, Centro, Querétaro");
  });
});
