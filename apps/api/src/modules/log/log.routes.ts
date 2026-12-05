import type { FastifyInstance } from "fastify";
import { logPlaySchema } from "@atlas/types";
import { parse } from "../../lib/validate";
import { logService } from "./log.service";

/**
 * The Log — the daily country puzzle. Public on purpose: it's the front door,
 * playable before anyone signs in, so these routes add no auth hook.
 *
 *   GET  /api/log/today      today's puzzle, first clue only
 *   POST /api/log/play       { no?, guesses[] } → clues earned, answer when over
 *   GET  /api/log/countries  every country you can guess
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
}
