import type { FastifyInstance } from "fastify";
import { logImportSchema, logPlaySchema } from "@atlas/types";
import { requireAuth } from "../../middleware/auth";
import { parse } from "../../lib/validate";
import { logService } from "./log.service";

/**
 * The Log — the daily country puzzle. Playing is public on purpose: it's the
 * front door, playable before anyone signs in. Only keeping results on an
 * account needs a session.
 *
 *   GET  /api/log/today      today's puzzle, first clue only
 *   POST /api/log/play       { no?, guesses[] } → clues earned, answer when over
 *   GET  /api/log/countries  every country you can guess
 *   GET  /api/log/results    (signed in) finished puzzles on this account
 *   POST /api/log/results    (signed in) { results: [{ no, guesses }] } → keep them
 */
export async function logRoutes(app: FastifyInstance) {
  app.get("/today", async () => {
    return { data: await logService.play({ guesses: [] }) };
  });

  app.post("/play", async (req) => {
    const input = parse(logPlaySchema, req.body ?? {});
    return { data: await logService.play(input) };
  });

  app.get("/countries", async (_req, reply) => {
    reply.header("cache-control", "public, max-age=86400");
    return { data: logService.countries() };
  });

  app.get("/results", { preHandler: app.authenticate }, async (req) => {
    const { userId } = requireAuth(req);
    return { data: await logService.results(userId) };
  });

  app.post("/results", { preHandler: app.authenticate }, async (req) => {
    const { userId } = requireAuth(req);
    const { results } = parse(logImportSchema, req.body ?? {});
    return { data: await logService.record(userId, results) };
  });
}
