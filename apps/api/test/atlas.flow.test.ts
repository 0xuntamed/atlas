import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { prisma } from "../src/db/prisma";
import { lifeStats } from "../src/modules/atlas/atlas.stats";

/**
 * Your Atlas: life chapters, the completed trips drawn beside them, and the two
 * life figures on the Profile. Mock auth, in-process; city search (which calls
 * Open-Meteo) is only checked for its validation, so the suite needs no network.
 */

const USER_A = `test_atlas_a_${Date.now()}`;
const USER_B = `test_atlas_b_${Date.now()}`;
const asA = { "x-mock-user": USER_A };
const asB = { "x-mock-user": USER_B };

let app: FastifyInstance;

before(async () => {
  app = await buildApp();
  await app.ready();
});

after(async () => {
  await prisma.user.deleteMany({ where: { clerkId: { in: [USER_A, USER_B] } } });
  await app.close();
  await prisma.$disconnect();
});

const PORTO = {
  kind: "BORN",
  place: "Porto",
  countryCode: "pt",
  latitude: 41.15,
  longitude: -8.61,
  startYear: 1996,
  startMonth: 3,
  endYear: 2014,
  endMonth: 8,
};
const LYON = {
  kind: "STUDY",
  place: "Lyon",
  countryCode: "FR",
  latitude: 45.76,
  longitude: 4.84,
  startYear: 2014,
  startMonth: 9,
  endYear: 2018,
  endMonth: 6,
};

const addChapter = (body: object, headers = asA) =>
  app.inject({ method: "POST", url: "/api/atlas/chapters", headers, payload: body });

test("chapters: add, list in time order, edit, delete", async () => {
  // Added out of order; listed by start.
  let res = await addChapter(LYON);
  assert.equal(res.statusCode, 201);
  const lyon = res.json().data;
  res = await addChapter({ ...PORTO, note: "  " });
  assert.equal(res.statusCode, 201);
  const porto = res.json().data;
  assert.equal(porto.countryCode, "PT"); // normalised
  assert.equal(porto.note, null); // blank note dropped

  res = await app.inject({ method: "GET", url: "/api/atlas", headers: asA });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(
    res.json().data.chapters.map((c: { place: string }) => c.place),
    ["Porto", "Lyon"],
  );

  // "Still here": clearing the end year clears its month too.
  res = await app.inject({
    method: "PATCH",
    url: `/api/atlas/chapters/${lyon.id}`,
    headers: asA,
    payload: { endYear: null, note: "Masters, then stayed" },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().data.endYear, null);
  assert.equal(res.json().data.endMonth, null);
  assert.equal(res.json().data.note, "Masters, then stayed");

  res = await app.inject({
    method: "DELETE",
    url: `/api/atlas/chapters/${lyon.id}`,
    headers: asA,
  });
  assert.equal(res.statusCode, 204);
  res = await app.inject({ method: "GET", url: "/api/atlas", headers: asA });
  assert.equal(res.json().data.chapters.length, 1);
});

test("chapters: dates must make sense", async () => {
  let res = await addChapter({ ...LYON, endYear: 2013 });
  assert.equal(res.statusCode, 400);
  res = await addChapter({ ...LYON, endYear: null, endMonth: 5 });
  assert.equal(res.statusCode, 400);
  res = await addChapter({ ...LYON, startMonth: 13 });
  assert.equal(res.statusCode, 400);
  res = await addChapter({ ...LYON, kind: "HOLIDAY" });
  assert.equal(res.statusCode, 400);

  // An edit is checked against what's stored.
  res = await addChapter(LYON);
  const id = res.json().data.id;
  res = await app.inject({
    method: "PATCH",
    url: `/api/atlas/chapters/${id}`,
    headers: asA,
    payload: { startYear: 2019 },
  });
  assert.equal(res.statusCode, 400);
});

test("chapters belong to one person", async () => {
  const mine = (await addChapter(PORTO)).json().data;
  let res = await app.inject({
    method: "PATCH",
    url: `/api/atlas/chapters/${mine.id}`,
    headers: asB,
    payload: { place: "Elsewhere" },
  });
  assert.equal(res.statusCode, 404);
  res = await app.inject({
    method: "DELETE",
    url: `/api/atlas/chapters/${mine.id}`,
    headers: asB,
  });
  assert.equal(res.statusCode, 404);
  res = await app.inject({ method: "GET", url: "/api/atlas", headers: asB });
  assert.deepEqual(res.json().data.chapters, []);
});

test("completed trips join the Atlas; planned ones don't", async () => {
  const mk = (title: string, status: string) =>
    app.inject({
      method: "POST",
      url: "/api/trips",
      headers: asB,
      payload: { title, countryCode: "IS", status, startDate: "2023-06-04" },
    });
  const done = (await mk("Ring road", "COMPLETED")).json().data;
  await mk("Next summer", "PLANNED");

  // A located place moves the anchor off the country's centre.
  const day = (
    await app.inject({
      method: "POST",
      url: `/api/trips/${done.id}/days`,
      headers: asB,
      payload: { title: "Day 1" },
    })
  ).json().data;
  await app.inject({
    method: "POST",
    url: `/api/trip-days/${day.id}/places`,
    headers: asB,
    payload: { name: "Reykjavík", latitude: 64.15, longitude: -21.94 },
  });

  const res = await app.inject({ method: "GET", url: "/api/atlas", headers: asB });
  const trips = res.json().data.trips;
  assert.equal(trips.length, 1);
  assert.equal(trips[0].title, "Ring road");
  assert.equal(trips[0].year, 2023);
  assert.equal(trips[0].month, 6);
  assert.equal(trips[0].latitude, 64.15);
  assert.equal(trips[0].longitude, -21.94);
});

test("city search needs at least two letters", async () => {
  const res = await app.inject({ method: "GET", url: "/api/atlas/cities?q=l", headers: asA });
  assert.equal(res.statusCode, 400);
});

test("life figures: countries called home and years abroad", async () => {
  const now = new Date(Date.UTC(2026, 11, 5));
  const ch = (
    kind: string,
    countryCode: string,
    startYear: number,
    startMonth: number | null,
    endYear: number | null,
    endMonth: number | null,
  ) => ({ kind, countryCode, startYear, startMonth, endYear, endMonth }) as Parameters<
    typeof lifeStats
  >[0][number];

  // No Born chapter: nothing to measure abroad from.
  assert.deepEqual(lifeStats([ch("HOME", "PT", 2020, 1, null, null)], now), {
    countriesCalledHome: 1,
    yearsAbroad: null,
  });

  const life = [
    ch("BORN", "PT", 1996, 3, 2014, 8),
    ch("STUDY", "FR", 2014, 9, 2018, 8), // 4 years
    ch("WORK", "DE", 2018, 9, 2022, 8), // 4 years
    ch("HOME", "DE", 2018, 9, 2020, 8), // overlaps Work: counts once
    ch("PEOPLE", "CA", 2019, null, null, null), // someone else's home
    ch("HOME", "PT", 2022, 9, null, null), // back home
    ch("WORK", "ES", 2030, 1, null, null), // the future doesn't count
  ];
  assert.deepEqual(lifeStats(life, now), { countriesCalledHome: 3, yearsAbroad: 8 });
});

test("the Profile carries the life figures", async () => {
  const res = await app.inject({ method: "GET", url: "/api/profile/stats", headers: asA });
  assert.equal(res.statusCode, 200);
  const s = res.json().data;
  // User A has Porto (born, PT) and Lyon (study, FR, 2014-09 to 2018-06) left.
  assert.equal(s.countriesCalledHome, 2);
  assert.equal(s.yearsAbroad, 3.8);
});
