import type { FastifyInstance } from "fastify";
import { ErrorCode, publishStorySchema, updateStorySchema } from "@atlas/types";
import { notFound } from "../../lib/errors";
import { requireAuth } from "../../middleware/auth";
import { parse } from "../../lib/validate";
import { storyService } from "./story.service";

const SLUG = /^[a-z0-9-]{1,64}$/;

/**
 * Stories — completed trips shared as public pages.
 *
 *   GET    /api/stories/:slug          public, no sign-in: the trimmed story
 *   POST   /api/trips/:tripId/story    { byline? } share it (completed trips only)
 *   PATCH  /api/trips/:tripId/story    { byline } sign it, or make it anonymous
 *   DELETE /api/trips/:tripId/story    take it down; the link stops working
 */
export async function storyRoutes(app: FastifyInstance) {
  app.get("/stories/:slug", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    // Never cached: a story that's taken down must disappear at once.
    reply.header("cache-control", "no-store");
    if (!SLUG.test(slug)) {
      throw notFound(ErrorCode.STORY_NOT_FOUND, "There's no story at this link");
    }
    return { data: await storyService.read(slug) };
  });

  const owner = { preHandler: app.authenticate };

  app.post("/trips/:tripId/story", owner, async (req, reply) => {
    const { userId } = requireAuth(req);
    const { tripId } = req.params as { tripId: string };
    const { byline } = parse(publishStorySchema, req.body ?? {});
    const story = await storyService.publish(userId, tripId, byline);
    return reply.code(201).send({ data: story });
  });

  app.patch("/trips/:tripId/story", owner, async (req) => {
    const { userId } = requireAuth(req);
    const { tripId } = req.params as { tripId: string };
    const { byline } = parse(updateStorySchema, req.body ?? {});
    return { data: await storyService.setByline(userId, tripId, byline) };
  });

  app.delete("/trips/:tripId/story", owner, async (req, reply) => {
    const { userId } = requireAuth(req);
    const { tripId } = req.params as { tripId: string };
    await storyService.unpublish(userId, tripId);
    return reply.code(204).send();
  });
}
