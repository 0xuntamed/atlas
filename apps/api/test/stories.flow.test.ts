import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { prisma } from "../src/db/prisma";

/**
 * Stories: a completed trip shared as a public page. Reading a story sends no
 * auth header at all; the public copy must never carry ids, owner details,
 * notes or spending; taking a story down must kill its link.
 */

const USER_A = `test_story_a_${Date.now()}`;
const USER_B = `test_story_b_${Date.now()}`;
const asA = { "x-mock-user": USER_A };
const asB = { "x-mock-user": USER_B };

let app: FastifyInstance;
let tripId: string;

before(async () => {
  app = await buildApp();
  await app.ready();

  // A finished trip with a day, two located places, a private note and spending.
  tripId = (
    await app.inject({
      method: "POST",
      url: "/api/trips",
      headers: asA,
      payload: {
        title: "Ten days around Ísland!",
        countryCode: "IS",
        startDate: "2023-06-01",
        endDate: "2023-06-10",
      },
    })
  ).json().data.id;
  const day = (
    await app.inject({
      method: "POST",
      url: `/api/trips/${tripId}/days`,
      headers: asA,
      payload: { title: "Day 1", notes: "PRIVATE-DAY-NOTE" },
    })
  ).json().data;
  for (const place of [
    { name: "Reykjavík", latitude: 64.1466, longitude: -21.9426, notes: "PRIVATE-PLACE-NOTE" },
    { name: "Þingvellir", latitude: 64.2559, longitude: -21.13 },
  ]) {
    await app.inject({
      method: "POST",
      url: `/api/trip-days/${day.id}/places`,
      headers: asA,
      payload: place,
    });
  }
  await app.inject({
    method: "POST",
    url: `/api/trips/${tripId}/expenses`,
    headers: asA,
    payload: { amount: 1234.5, currency: "ISK", description: "PRIVATE-SPEND" },
  });
});

after(async () => {
  await prisma.user.deleteMany({ where: { clerkId: { in: [USER_A, USER_B] } } });
  await app.close();
  await prisma.$disconnect();
});

const publish = (body: object = {}, headers = asA) =>
  app.inject({ method: "POST", url: `/api/trips/${tripId}/story`, headers, payload: body });
const read = (slug: string) => app.inject({ method: "GET", url: `/api/stories/${slug}` });
const complete = (status = "COMPLETED") =>
  app.inject({
    method: "PATCH",
    url: `/api/trips/${tripId}`,
    headers: asA,
    payload: { status },
  });

test("only a completed trip can be shared", async () => {
  const res = await publish();
  assert.equal(res.statusCode, 409);
  assert.equal(res.json().error.code, "TRIP_NOT_COMPLETED");
});

test("a shared story is public, trimmed and spends nothing", async () => {
  await complete();
  let res = await publish();
  assert.equal(res.statusCode, 201);
  const { slug, byline } = res.json().data;
  assert.match(slug, /^ten-days-around-island-[a-z0-9]{8}$/);
  assert.equal(byline, null);

  // The owner sees it on the trip.
  res = await app.inject({ method: "GET", url: `/api/trips/${tripId}`, headers: asA });
  assert.equal(res.json().data.story.slug, slug);

  res = await read(slug);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["cache-control"], "no-store");
  const story = res.json().data;
  assert.equal(story.title, "Ten days around Ísland!");
  assert.equal(story.countryName, "Iceland");
  assert.equal(story.byline, null);
  assert.deepEqual(
    story.days[0].places.map((p: { name: string }) => p.name),
    ["Reykjavík", "Þingvellir"],
  );
  assert.ok(story.distanceKm > 30 && story.distanceKm < 50, `${story.distanceKm} km`);

  const raw = res.body;
  for (const secret of ["PRIVATE-DAY-NOTE", "PRIVATE-PLACE-NOTE", "PRIVATE-SPEND", "1234.5", tripId, USER_A]) {
    assert.ok(!raw.includes(secret), `story leaked ${secret}`);
  }
  assert.ok(!/"(id|userId|tripId|amount|expenses|notes)"/.test(raw), "story leaked a private field");
});

test("the byline appears only when the owner signs it", async () => {
  let res = await app.inject({
    method: "PATCH",
    url: `/api/trips/${tripId}/story`,
    headers: asA,
    payload: { byline: "  Sam  " },
  });
  assert.equal(res.statusCode, 200);
  const { slug, byline } = res.json().data;
  assert.equal(byline, "Sam");
  assert.equal((await read(slug)).json().data.byline, "Sam");

  // Publishing again keeps the link; a blank byline goes back to anonymous.
  res = await publish({ byline: "" });
  assert.equal(res.json().data.slug, slug);
  assert.equal((await read(slug)).json().data.byline, null);
});

test("someone else can't share, sign or take down my story", async () => {
  assert.equal((await publish({}, asB)).statusCode, 404);
  for (const method of ["PATCH", "DELETE"] as const) {
    const res = await app.inject({
      method,
      url: `/api/trips/${tripId}/story`,
      headers: asB,
      payload: method === "PATCH" ? { byline: "Mallory" } : undefined,
    });
    assert.equal(res.statusCode, 404);
  }
});

test("an unpublished story returns 404, and its link never comes back", async () => {
  const old = (await publish()).json().data.slug;
  let res = await app.inject({ method: "DELETE", url: `/api/trips/${tripId}/story`, headers: asA });
  assert.equal(res.statusCode, 204);
  res = await read(old);
  assert.equal(res.statusCode, 404);
  assert.equal(res.json().error.code, "STORY_NOT_FOUND");

  // Shared again: a new link, and the old one stays dead.
  const fresh = (await publish()).json().data.slug;
  assert.notEqual(fresh, old);
  assert.equal((await read(old)).statusCode, 404);
  assert.equal((await read(fresh)).statusCode, 200);

  // A trip moved out of "completed" hides its story too.
  await complete("ACTIVE");
  assert.equal((await read(fresh)).statusCode, 404);
});

test("unknown and malformed links are 404s", async () => {
  assert.equal((await read("no-such-story-aaaaaaaa")).statusCode, 404);
  assert.equal((await read("..%2F..%2Fapi")).statusCode, 404);
  assert.equal((await read("UPPER")).statusCode, 404);
});
