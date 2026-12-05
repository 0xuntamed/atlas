import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { createChapterSchema, updateChapterSchema } from "@atlas/types";
import { requireAuth } from "../../middleware/auth";
import { parse } from "../../lib/validate";
import { atlasService } from "./atlas.service";
import { serializeChapter } from "./chapter.serializer";

const citySearchSchema = z.object({ q: z.string().trim().min(2).max(80) });

/**
 * Your Atlas — the map of a life.
 *
 *   GET    /api/atlas                       chapters + completed trips
 *   GET    /api/atlas/cities?q=lis          town and city search (keyless)
 *   POST   /api/atlas/chapters
 *   PATCH  /api/atlas/chapters/:chapterId
 *   DELETE /api/atlas/chapters/:chapterId
 */
export async function atlasRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.authenticate);

  app.get("/", async (req) => {
    const { userId } = requireAuth(req);
    return { data: await atlasService.view(userId) };
  });

  app.get("/cities", async (req) => {
    requireAuth(req);
    const { q } = parse(citySearchSchema, req.query);
    return { data: await atlasService.searchCities(q) };
  });

  app.post("/chapters", async (req, reply) => {
    const { userId } = requireAuth(req);
    const input = parse(createChapterSchema, req.body);
    const chapter = await atlasService.create(userId, input);
    return reply.code(201).send({ data: serializeChapter(chapter) });
  });

  app.patch("/chapters/:chapterId", async (req) => {
    const { userId } = requireAuth(req);
    const { chapterId } = req.params as { chapterId: string };
    const input = parse(updateChapterSchema, req.body);
    const chapter = await atlasService.update(userId, chapterId, input);
    return { data: serializeChapter(chapter) };
  });

  app.delete("/chapters/:chapterId", async (req, reply) => {
    const { userId } = requireAuth(req);
    const { chapterId } = req.params as { chapterId: string };
    await atlasService.remove(userId, chapterId);
    return reply.code(204).send();
  });
}
