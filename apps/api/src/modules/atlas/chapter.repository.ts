import type { Prisma } from "@prisma/client";
import { prisma } from "../../db/prisma";

/** Data access for life chapters. Every read and write is scoped by userId. */
export const chapterRepository = {
  listByUser(userId: string) {
    return prisma.chapter.findMany({
      where: { userId },
      orderBy: [{ startYear: "asc" }, { startMonth: "asc" }, { createdAt: "asc" }],
    });
  },

  findOwned(userId: string, chapterId: string) {
    return prisma.chapter.findFirst({ where: { id: chapterId, userId } });
  },

  create(data: Prisma.ChapterUncheckedCreateInput) {
    return prisma.chapter.create({ data });
  },

  update(chapterId: string, data: Prisma.ChapterUpdateInput) {
    return prisma.chapter.update({ where: { id: chapterId }, data });
  },

  delete(chapterId: string) {
    return prisma.chapter.delete({ where: { id: chapterId } });
  },
};
