import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { prisma } from "../src/db/prisma";
import { answerFor, puzzleNoFor } from "../src/modules/log/log.calendar";
import { LOG_POOL } from "../src/modules/log/log.pool";
import { coinClue, COUNTRY_BY_CODE, formatArea } from "../src/modules/log/log.clues";

/**
 * The Log: public, stateless daily puzzle. No auth header is sent anywhere in
 * this file — the routes must work for a visitor who hasn't signed in. Clue 1
 * calls Open-Meteo but falls back offline, so the suite passes without network.
 */

let app: FastifyInstance;
const USER_A = `test_log_a_${Date.now()}`;
const USER_B = `test_log_b_${Date.now()}`;
const today = puzzleNoFor();
const answer = answerFor(today);
const wrong = LOG_POOL.filter((c) => c !== answer);

before(async () => {
  app = await buildApp();
  await app.ready();
});

after(async () => {
  await prisma.user.deleteMany({ where: { clerkId: { in: [USER_A, USER_B] } } });
  await app.close();
  await prisma.$disconnect();
});

const play = (body: unknown) =>
  app.inject({ method: "POST", url: "/api/log/play", payload: body as object });

test("every country is used once before any repeats", () => {
  const firstCycle = new Set(
    Array.from({ length: LOG_POOL.length }, (_, i) => answerFor(i + 1)),
  );
  assert.equal(firstCycle.size, LOG_POOL.length);
  // Same number, same country.
  assert.equal(answerFor(today), answerFor(today));
});

test("today's puzzle opens with one clue and hides the answer", async () => {
  const res = await app.inject({ method: "GET", url: "/api/log/today" });
  assert.equal(res.statusCode, 200);
  const s = res.json().data;
  assert.equal(s.no, today);
  assert.equal(s.status, "playing");
  assert.equal(s.clues.length, 1);
  assert.equal(s.clues[0].kind, "sky");
  assert.ok(s.clues[0].text.length > 0);
  assert.equal(s.answer, undefined);
  assert.ok(!JSON.stringify(s).includes(`"${answer}"`), "answer code leaked");
});

test("a miss opens the next clue; a pass does too", async () => {
  let s = (await play({ guesses: [wrong[0]] })).json().data;
  assert.equal(s.status, "playing");
  assert.equal(s.clues.length, 2);
  assert.equal(s.guesses[0].correct, false);

  s = (await play({ guesses: [wrong[0], "pass"] })).json().data;
  assert.equal(s.clues.length, 3);
  assert.equal(s.guesses[1].name, "Passed");
  assert.equal(s.answer, undefined);
});

test("the right guess solves it and reveals the answer", async () => {
  const s = (await play({ no: today, guesses: [wrong[0], wrong[1], answer] }))
    .json().data;
  assert.equal(s.status, "solved");
  assert.equal(s.cluesUsed, 3);
  assert.equal(s.answer.code, answer);
  assert.equal(typeof s.answer.latitude, "number");
});

test("six misses fail the puzzle and reveal the answer", async () => {
  const s = (await play({ guesses: wrong.slice(0, 6) })).json().data;
  assert.equal(s.status, "failed");
  assert.equal(s.clues.length, 6);
  assert.deepEqual(
    s.clues.map((c: { kind: string }) => c.kind),
    ["sky", "shape", "region", "voices", "coin", "capital"],
  );
  assert.equal(s.answer.code, answer);
});

test("bad input is refused", async () => {
  assert.equal((await play({ guesses: ["ZZ"] })).statusCode, 400);
  assert.equal((await play({ guesses: ["Peru"] })).statusCode, 400);
  assert.equal((await play({ guesses: wrong.slice(0, 7) })).statusCode, 400);
  const closed = await play({ no: today + 1, guesses: [] });
  assert.equal(closed.statusCode, 400);
  assert.equal(closed.json().error.code, "VALIDATION_ERROR");
});

test("the guess list is public and complete", async () => {
  const res = await app.inject({ method: "GET", url: "/api/log/countries" });
  assert.equal(res.statusCode, 200);
  const list = res.json().data as { code: string; name: string }[];
  assert.equal(list.length, LOG_POOL.length);
  assert.ok(list.some((c) => c.code === "PE" && c.name === "Peru"));
});

test("clue text: area rounding and the blanked currency", () => {
  assert.equal(formatArea(1_285_216), "about 1.3 million km²");
  assert.equal(formatArea(41_543), "about 42,000 km²");
  assert.equal(coinClue(COUNTRY_BY_CODE.get("PE")!), "___ sol");
  assert.equal(coinClue(COUNTRY_BY_CODE.get("US")!), "___ dollar");
});

const keep = (user: string, body: unknown) =>
  app.inject({
    method: "POST",
    url: "/api/log/results",
    headers: { "x-mock-user": user },
    payload: body as object,
  });

test("finished puzzles are kept on the account, scored by the server", async () => {
  const yesterday = today - 1;
  const res = await keep(USER_A, {
    results: [
      { no: today, guesses: [wrong[0], answer] }, // solved in 2
      { no: yesterday, guesses: wrong.filter((c) => c !== answerFor(yesterday)).slice(0, 6) }, // failed
      { no: today + 3, guesses: [answerFor(today + 3)] }, // future: skipped
    ],
  });
  assert.equal(res.statusCode, 200);
  const kept = res.json().data as {
    no: number; code: string; solved: boolean; cluesUsed: number; date: string;
  }[];
  assert.deepEqual(kept.map((r) => r.no), [yesterday, today].filter((n) => n >= 1));
  const t = kept.find((r) => r.no === today)!;
  assert.equal(t.code, answer);
  assert.equal(t.solved, true);
  assert.equal(t.cluesUsed, 2);
  if (yesterday >= 1) {
    assert.equal(kept.find((r) => r.no === yesterday)!.solved, false);
  }
});

test("a result can't be rewritten or invented", async () => {
  // Same puzzle again with a better score: the first result stands.
  await keep(USER_A, { results: [{ no: today, guesses: [answer] }] });
  // An unfinished puzzle isn't kept.
  const res = await keep(USER_A, { results: [{ no: today - 2, guesses: [wrong[5]!] }] });
  const kept = res.json().data as { no: number; cluesUsed: number }[];
  assert.equal(kept.find((r) => r.no === today)!.cluesUsed, 2);
  assert.ok(!kept.some((r) => r.no === today - 2));
  // Garbage guesses are refused outright.
  assert.equal((await keep(USER_A, { results: [{ no: today, guesses: ["ZZ"] }] })).statusCode, 400);
});

test("results belong to one account", async () => {
  const res = await app.inject({
    method: "GET",
    url: "/api/log/results",
    headers: { "x-mock-user": USER_B },
  });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json().data, []);
});
