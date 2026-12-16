import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AccountDeletionForbiddenError,
  AccountDeletionNotFoundError,
  collectMediaKeys,
  deleteUserAccount,
  extractMediaUrlsFromJson,
  extractObjectKey
} from "./account-deletion.service.js";

// ---------------------------------------------------------------------------
// Prisma fake em memória. Espelha as cascatas/SetNull do schema.prisma para
// que o estado final testado seja o mesmo que o banco produziria.
// ---------------------------------------------------------------------------

type Row = Record<string, any>;

const CASCADES: Record<string, Array<{ table: string; fk: string }>> = {
  socialPost: [
    { table: "socialLike", fk: "postId" },
    { table: "socialDislike", fk: "postId" },
    { table: "socialComment", fk: "postId" },
    { table: "socialReport", fk: "postId" }
  ],
  socialComment: [
    { table: "socialCommentLike", fk: "commentId" },
    { table: "socialComment", fk: "parentId" }
  ],
  socialStory: [{ table: "socialStoryView", fk: "storyId" }],
  socialReel: [{ table: "socialReelLike", fk: "reelId" }],
  socialLiveSession: [
    { table: "socialLiveMessage", fk: "liveId" },
    { table: "socialLiveSave", fk: "liveId" }
  ],
  socialConversation: [{ table: "socialDirectMessage", fk: "conversationId" }],
  outdoorActivity: [
    { table: "outdoorActivityCell", fk: "activityId" },
    { table: "outdoorSegmentEffort", fk: "activityId" }
  ],
  supportTicket: [{ table: "ticketMessage", fk: "ticketId" }],
  cart: [{ table: "cartItem", fk: "cartId" }],
  agendaSlot: [{ table: "agendaBooking", fk: "slotId" }],
  trainingClass: [{ table: "trainingClassMember", fk: "classId" }],
  nutritionPlan: [{ table: "nutritionAssignment", fk: "nutritionPlanId" }],
  program: [
    { table: "userProgram", fk: "programId" },
    { table: "programDayWorkout", fk: "programId" },
    { table: "workoutFavorite", fk: "programId" },
    { table: "programCycleCompletion", fk: "programId" }
  ],
  workoutBlock: [
    { table: "workoutBlockExercise", fk: "workoutBlockId" },
    { table: "programDayWorkout", fk: "workoutBlockId" }
  ],
  exercise: [
    { table: "workoutBlockExercise", fk: "exerciseId" },
    { table: "exerciseModality", fk: "exerciseId" },
    { table: "userProgress", fk: "exerciseId" }
  ]
};

const SET_NULLS: Record<string, Array<{ table: string; fk: string }>> = {
  outdoorActivity: [{ table: "socialPost", fk: "activityId" }],
  workoutSession: [
    { table: "userProgress", fk: "sessionId" },
    { table: "socialPost", fk: "workoutSessionId" }
  ],
  trainingClass: [{ table: "userProgram", fk: "trainingClassId" }],
  program: [{ table: "workoutSession", fk: "programId" }],
  workoutBlock: [{ table: "workoutSession", fk: "workoutBlockId" }],
  userProgram: [{ table: "workoutSession", fk: "assignmentId" }]
};

function matches(row: Row, where: any): boolean {
  if (!where) return true;
  for (const [key, value] of Object.entries(where)) {
    if (key === "OR") {
      if (!(value as any[]).some((entry) => matches(row, entry))) return false;
      continue;
    }
    if (key === "AND") {
      if (!(value as any[]).every((entry) => matches(row, entry))) return false;
      continue;
    }
    if (key === "NOT") {
      if (matches(row, value)) return false;
      continue;
    }
    const current = row[key];
    if (value === null) {
      if (current !== null && current !== undefined) return false;
      continue;
    }
    if (value instanceof Date) {
      if (!(current instanceof Date) || current.getTime() !== value.getTime()) return false;
      continue;
    }
    if (typeof value === "object") {
      const filter = value as Record<string, any>;
      if ("in" in filter) {
        if (!filter.in.includes(current)) return false;
        continue;
      }
      if ("notIn" in filter) {
        if (filter.notIn.includes(current)) return false;
        continue;
      }
      if ("not" in filter) {
        if (filter.not === null ? current === null || current === undefined : current === filter.not) return false;
        continue;
      }
      if ("equals" in filter) {
        const equal =
          filter.mode === "insensitive"
            ? String(current ?? "").toLowerCase() === String(filter.equals).toLowerCase()
            : current === filter.equals;
        if (!equal) return false;
        continue;
      }
      return false;
    }
    if (current !== value) return false;
  }
  return true;
}

function applyData(row: Row, data: Row) {
  for (const [key, value] of Object.entries(data ?? {})) {
    if (value !== null && typeof value === "object" && !(value instanceof Date) && !Array.isArray(value)) {
      const ctor = (value as any)?.constructor?.name;
      if (ctor === "DbNull" || ctor === "JsonNull") {
        row[key] = null;
        continue;
      }
      if ("increment" in value) {
        row[key] = (row[key] ?? 0) + (value as any).increment;
        continue;
      }
      if ("decrement" in value) {
        row[key] = (row[key] ?? 0) - (value as any).decrement;
        continue;
      }
      if ("set" in value) {
        row[key] = (value as any).set;
        continue;
      }
    }
    row[key] = value;
  }
}

function project(row: Row, select?: Record<string, boolean>) {
  if (!select) return { ...row };
  const out: Row = {};
  for (const [key, include] of Object.entries(select)) {
    if (include) out[key] = row[key];
  }
  return out;
}

function createFakePrisma(seed: Record<string, Row[]> = {}) {
  const db: Record<string, Row[]> = {};
  for (const [name, rows] of Object.entries(seed)) {
    db[name] = rows.map((row) => ({ ...row }));
  }
  const table = (name: string) => (db[name] ??= []);

  function deleteRows(name: string, where: any): number {
    const rows = table(name);
    const victims = rows.filter((row) => matches(row, where));
    if (!victims.length) return 0;
    const victimSet = new Set(victims);
    const victimIds = victims.map((row) => row.id).filter((id) => id !== undefined);
    for (const cascade of CASCADES[name] ?? []) {
      deleteRows(cascade.table, { [cascade.fk]: { in: victimIds } });
    }
    for (const setNull of SET_NULLS[name] ?? []) {
      for (const child of table(setNull.table)) {
        if (victimIds.includes(child[setNull.fk])) child[setNull.fk] = null;
      }
    }
    db[name] = table(name).filter((row) => !victimSet.has(row));
    return victims.length;
  }

  function delegate(name: string) {
    return {
      async findUnique({ where, select }: any) {
        const row = table(name).find((entry) => matches(entry, where));
        return row ? project(row, select) : null;
      },
      async findFirst({ where, select }: any = {}) {
        const row = table(name).find((entry) => matches(entry, where));
        return row ? project(row, select) : null;
      },
      async findMany({ where, select }: any = {}) {
        return table(name)
          .filter((entry) => matches(entry, where))
          .map((entry) => project(entry, select));
      },
      async deleteMany({ where }: any = {}) {
        return { count: deleteRows(name, where) };
      },
      async updateMany({ where, data }: any) {
        const rows = table(name).filter((entry) => matches(entry, where));
        for (const row of rows) applyData(row, data);
        return { count: rows.length };
      },
      async update({ where, data }: any) {
        const row = table(name).find((entry) => matches(entry, where));
        if (!row) throw new Error(`Registro não encontrado em ${name}`);
        applyData(row, data);
        return { ...row };
      }
    };
  }

  const prisma: any = new Proxy(
    {},
    {
      get(_target, prop: string) {
        if (prop === "$transaction") {
          return async (fn: (tx: any) => Promise<unknown>) => {
            const snapshot = structuredClone(db);
            try {
              return await fn(prisma);
            } catch (err) {
              for (const key of Object.keys(db)) delete db[key];
              Object.assign(db, snapshot);
              throw err;
            }
          };
        }
        return delegate(prop);
      }
    }
  );

  return { prisma, db };
}

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------

const R2 = "https://cdn.atlly.test";
const NOW = new Date("2026-12-16T12:00:00.000Z");

function seedCompleto(): Record<string, Row[]> {
  return {
    user: [
      {
        id: "u1",
        name: "Atleta Um",
        email: "atleta@exemplo.com",
        phone: "+5511999999999",
        passwordHash: "hash",
        googleId: "google-u1",
        asaasCustomerId: "cus-u1",
        role: "USER",
        status: "ACTIVE",
        tokenVersion: 3,
        deletedAt: null
      },
      { id: "u2", name: "Atleta Dois", email: "outro@exemplo.com", role: "USER", status: "ACTIVE", tokenVersion: 0, deletedAt: null },
      { id: "u3", name: "Atleta Três", email: "terceiro@exemplo.com", role: "USER", status: "ACTIVE", tokenVersion: 0, deletedAt: null },
      { id: "admin1", name: "Admin", email: "admin@exemplo.com", role: "ADMIN", status: "ACTIVE", tokenVersion: 0, deletedAt: null }
    ],
    profile: [
      { id: "p1", userId: "u1", avatarUrl: `${R2}/avatars/u1.jpg`, coverUrl: "/uploads/covers/u1-cover.png", document: "123", birthDate: new Date("1990-01-01") },
      { id: "p2", userId: "u2", avatarUrl: `${R2}/avatars/u2.jpg`, coverUrl: null }
    ],
    socialPost: [
      {
        id: "post1",
        authorId: "u1",
        mediaUrl: `${R2}/posts/post1.jpg`,
        mediaItems: [
          { url: `${R2}/posts/post1.jpg`, type: "IMAGE" },
          { url: `${R2}/posts/post1b.png`, type: "IMAGE" }
        ]
      },
      { id: "post2", authorId: "u2", mediaUrl: `${R2}/posts/post2.jpg`, mediaItems: null }
    ],
    socialLike: [
      { id: "l1", userId: "u2", postId: "post1" },
      { id: "l2", userId: "u1", postId: "post2" },
      { id: "l3", userId: "u2", postId: "post2" }
    ],
    socialDislike: [{ id: "d1", userId: "u1", postId: "post2" }],
    socialComment: [
      { id: "c1", userId: "u2", postId: "post1", parentId: null, body: "top" },
      { id: "c2", userId: "u1", postId: "post2", parentId: null, body: "meu comentário" },
      { id: "c3", userId: "u2", postId: "post2", parentId: "c2", body: "resposta ao u1" },
      { id: "c4", userId: "u2", postId: "post2", parentId: null, body: "outro" }
    ],
    socialCommentLike: [
      { id: "cl1", userId: "u1", commentId: "c4" },
      { id: "cl2", userId: "u2", commentId: "c1" }
    ],
    socialReport: [
      { id: "r1", userId: "u1", postId: "post2", reason: "spam" },
      { id: "r2", userId: "u2", postId: "post1", reason: "spam" }
    ],
    socialStory: [
      { id: "s1", authorId: "u1", mediaUrl: `${R2}/stories/s1.mp4`, coverUrl: `${R2}/stories/s1.jpg` },
      { id: "s2", authorId: "u2", mediaUrl: `${R2}/stories/s2.jpg`, coverUrl: null }
    ],
    socialStoryView: [
      { id: "v1", storyId: "s1", userId: "u2" },
      { id: "v2", storyId: "s2", userId: "u1" }
    ],
    socialStoryGallery: [{ id: "g1", userId: "u1", storyId: "s1", mediaUrl: `${R2}/stories/s1.mp4`, coverUrl: `${R2}/stories/s1.jpg` }],
    socialReel: [
      { id: "reel1", authorId: "u1", videoUrl: `${R2}/reels/r1.mp4`, coverUrl: `${R2}/reels/r1.jpg` },
      { id: "reel2", authorId: "u2", videoUrl: `${R2}/reels/r2.mp4`, coverUrl: null }
    ],
    socialReelLike: [
      { id: "rl1", reelId: "reel1", userId: "u2" },
      { id: "rl2", reelId: "reel2", userId: "u1" }
    ],
    socialLiveSession: [
      { id: "live1", hostId: "u1", videoUrl: `${R2}/lives/live1.mp4`, coverUrl: `${R2}/lives/live1.jpg` },
      { id: "live2", hostId: "u2", videoUrl: `${R2}/lives/live2.mp4`, coverUrl: null }
    ],
    socialLiveMessage: [
      { id: "lm1", liveId: "live1", userId: "u2", content: "boa" },
      { id: "lm2", liveId: "live2", userId: "u1", content: "oi" },
      { id: "lm3", liveId: "live2", userId: "u2", content: "resposta" }
    ],
    socialLiveSave: [
      { id: "ls1", liveId: "live1", userId: "u2", coverUrl: `${R2}/lives/live1-save.jpg` },
      { id: "ls2", liveId: "live2", userId: "u1", coverUrl: `${R2}/lives/live2-save-u1.jpg` }
    ],
    socialConversation: [{ id: "conv1", userAId: "u1", userBId: "u2" }],
    socialDirectMessage: [
      { id: "dm1", conversationId: "conv1", senderId: "u1", content: "oi" },
      { id: "dm2", conversationId: "conv1", senderId: "u2", content: "olá" }
    ],
    socialGlobalMessage: [
      { id: "gm1", userId: "u1", content: "global u1" },
      { id: "gm2", userId: "u2", content: "global u2" }
    ],
    socialFollow: [
      { id: "f1", followerId: "u1", followingId: "u2" },
      { id: "f2", followerId: "u2", followingId: "u1" },
      { id: "f3", followerId: "u2", followingId: "u3" }
    ],
    socialFollowRequest: [
      { id: "fr1", fromId: "u1", toId: "u3" },
      { id: "fr2", fromId: "u3", toId: "u1" },
      { id: "fr3", fromId: "u2", toId: "u3" }
    ],
    socialBlock: [
      { id: "b1", blockerId: "u1", blockedId: "u3" },
      { id: "b2", blockerId: "u3", blockedId: "u1" },
      { id: "b3", blockerId: "u2", blockedId: "u3" }
    ],
    outdoorActivity: [
      { id: "act1", userId: "u1", photoUrl: "https://api.atlly.test/uploads/activities/act1.jpg", videoUrl: "https://youtube.com/watch?v=abc" },
      { id: "act2", userId: "u2", photoUrl: `${R2}/activities/act2.jpg`, videoUrl: null }
    ],
    outdoorActivityCell: [
      { id: "cell1", activityId: "act1", userId: "u1" },
      { id: "cell2", activityId: "act2", userId: "u2" }
    ],
    outdoorSegment: [{ id: "seg1", slug: "trecho-1", name: "Trecho 1" }],
    outdoorSegmentEffort: [
      { id: "eff1", segmentId: "seg1", activityId: "act1", userId: "u1" },
      { id: "eff2", segmentId: "seg1", activityId: "act2", userId: "u2" }
    ],
    exercise: [
      { id: "ex1", coachUserId: null, createdByUserId: null, organizationId: null, videoUrl: `${R2}/exercises/plataforma.mp4`, audioUrl: null, materialUrl: null },
      { id: "exPersonal", coachUserId: "u1", createdByUserId: "u1", organizationId: null, videoUrl: `${R2}/exercises/exp.mp4`, audioUrl: `${R2}/exercises/exp.mp3`, materialUrl: null },
      { id: "exOrg", coachUserId: "u1", createdByUserId: "u2", organizationId: "org1", videoUrl: `${R2}/exercises/exorg.mp4`, audioUrl: null, materialUrl: null },
      { id: "exOrg2", coachUserId: "u2", createdByUserId: "u1", organizationId: "org1", videoUrl: null, audioUrl: null, materialUrl: null }
    ],
    workoutBlock: [
      { id: "block1", coachUserId: null, createdByUserId: null, organizationId: null },
      { id: "blockPersonal", coachUserId: "u1", createdByUserId: "u1", organizationId: null },
      { id: "blockOrg", coachUserId: "u1", createdByUserId: "u1", organizationId: "org1" }
    ],
    workoutBlockExercise: [
      { id: "wbe1", workoutBlockId: "blockPersonal", exerciseId: "ex1", supportMaterialUrl: `${R2}/materials/wbe1.pdf` },
      { id: "wbe2", workoutBlockId: "block1", exerciseId: "exPersonal", supportMaterialUrl: `${R2}/materials/wbe2.pdf` },
      { id: "wbe3", workoutBlockId: "blockOrg", exerciseId: "exOrg", supportMaterialUrl: `${R2}/materials/wbe3.pdf` }
    ],
    exerciseModality: [
      { id: "em1", exerciseId: "exPersonal", modalityId: "mod1" },
      { id: "em2", exerciseId: "ex1", modalityId: "mod1" }
    ],
    program: [
      { id: "prog1", coachUserId: null, organizationId: null },
      { id: "progPersonal", coachUserId: "u1", organizationId: null },
      { id: "progOrg", coachUserId: "u1", organizationId: "org1" }
    ],
    programDayWorkout: [
      { id: "pdw1", programId: "progPersonal", workoutBlockId: "block1" },
      { id: "pdw2", programId: "prog1", workoutBlockId: "blockPersonal" },
      { id: "pdw3", programId: "progOrg", workoutBlockId: "blockOrg" }
    ],
    userProgress: [
      { id: "up1", userId: "u1", exerciseId: "ex1", sessionId: "ws1" },
      { id: "up2", userId: "u2", exerciseId: "exPersonal", sessionId: null },
      { id: "up3", userId: "u2", exerciseId: "ex1", sessionId: null }
    ],
    workoutSession: [
      { id: "ws1", userId: "u1", programId: "prog1", assignmentId: "uprog1" },
      { id: "ws2", userId: "u2", programId: "progPersonal", assignmentId: null }
    ],
    userProgram: [
      { id: "uprog1", userId: "u1", programId: "prog1", assignedByUserId: "u2", trainingClassId: null },
      { id: "uprog2", userId: "u2", programId: "prog1", assignedByUserId: "u1", trainingClassId: null },
      { id: "uprog3", userId: "u2", programId: "progPersonal", assignedByUserId: "u1", trainingClassId: null },
      { id: "uprog4", userId: "u2", programId: "prog1", assignedByUserId: "u2", trainingClassId: "class1" }
    ],
    attendanceRecord: [{ id: "att1", userId: "u1", date: new Date("2026-12-01") }],
    physicalAssessment: [{ id: "pa1", userId: "u1", weightKg: 80 }],
    aiWorkoutPlan: [{ id: "ai1", userId: "u1", plan: {} }],
    coachMemory: [
      { id: "mem1", userId: "u1", kind: "LONG_TERM", content: "memória u1" },
      { id: "memGlobal", userId: null, kind: "GLOBAL", content: "global" },
      { id: "mem2", userId: "u2", kind: "LONG_TERM", content: "memória u2" }
    ],
    coachAgentRun: [{ id: "run1", userId: "u1", agentKind: "coach" }],
    studentNotification: [
      { id: "not1", userId: "u1", title: "oi" },
      { id: "not2", userId: "u2", title: "oi" }
    ],
    favorite: [{ id: "fav1", userId: "u1", productId: "prod1" }],
    workoutFavorite: [
      { id: "wf1", userId: "u1", programId: "prog1" },
      { id: "wf2", userId: "u2", programId: "progPersonal" }
    ],
    rating: [{ id: "rat1", userId: "u1", score: 5 }],
    programCycleCompletion: [
      { id: "pcc1", userId: "u1", programId: "prog1" },
      { id: "pcc2", userId: "u2", programId: "progPersonal" }
    ],
    modalityAchievement: [{ id: "ma1", userId: "u1", modalityId: "mod1" }],
    userActivityAchievement: [{ id: "uaa1", userId: "u1", slug: "primeira-corrida" }],
    clubMembership: [
      { id: "cm1", userId: "u1", challengeId: "ch1" },
      { id: "cm2", userId: "u2", challengeId: "ch1" }
    ],
    eventRegistration: [
      { id: "er1", userId: "u1", eventId: "ev1" },
      { id: "er2", userId: "u2", eventId: "ev1" }
    ],
    agendaSlot: [
      { id: "slot1", coachId: "u1", createdById: "u1", organizationId: "org1" },
      { id: "slot2", coachId: "u2", createdById: "u2", organizationId: "org1" },
      { id: "slot3", coachId: "u2", createdById: "u1", organizationId: "org1" }
    ],
    agendaBooking: [
      { id: "ab1", userId: "u1", slotId: "slot2" },
      { id: "ab2", userId: "u2", slotId: "slot1" }
    ],
    supportTicket: [
      { id: "t1", userId: "u1", assignedToId: "u2", subject: "ajuda" },
      { id: "t2", userId: "u2", assignedToId: "u1", subject: "outra ajuda" }
    ],
    ticketMessage: [
      { id: "tm1", ticketId: "t1", senderId: "u1", body: "mensagem u1" },
      { id: "tm2", ticketId: "t1", senderId: "u2", body: "mensagem u2" },
      { id: "tm3", ticketId: "t2", senderId: "u1", body: "resposta do u1" },
      { id: "tm4", ticketId: "t2", senderId: "u2", body: "mensagem u2" }
    ],
    cart: [
      { id: "cart1", userId: "u1" },
      { id: "cart2", userId: "u2" }
    ],
    cartItem: [
      { id: "ci1", cartId: "cart1", productId: "prod1" },
      { id: "ci2", cartId: "cart2", productId: "prod1" }
    ],
    passwordResetToken: [{ id: "prt1", userId: "u1", tokenHash: "abc" }],
    userMarketingAttribution: [{ id: "uma1", userId: "u1", utmSource: "google" }],
    platformOperator: [{ userId: "u1" }, { userId: "u2" }],
    organizationMember: [
      { id: "om1", userId: "u1", organizationId: "org1", role: "COACH" },
      { id: "om2", userId: "u2", organizationId: "org1", role: "OWNER" }
    ],
    athleteOrganizationLink: [
      { id: "aol1", athleteId: "u1", organizationId: "org1", unitId: "unit1" },
      { id: "aol2", athleteId: "u2", organizationId: "org1", unitId: "unit1" }
    ],
    professionalAssignment: [
      { id: "paAssign1", professionalId: "u1", athleteId: "u2" },
      { id: "paAssign2", professionalId: "u2", athleteId: "u1" },
      { id: "paAssign3", professionalId: "u2", athleteId: "u3" }
    ],
    trainingClass: [
      { id: "class1", coachId: "u1", organizationId: "org1", unitId: "unit1", name: "Turma u1" },
      { id: "class2", coachId: "u2", organizationId: "org1", unitId: "unit1", name: "Turma u2" }
    ],
    trainingClassMember: [
      { id: "tcm1", classId: "class1", athleteId: "u2" },
      { id: "tcm2", classId: "class2", athleteId: "u1" },
      { id: "tcm3", classId: "class2", athleteId: "u3" }
    ],
    nutritionPlan: [
      { id: "np1", nutritionistId: "u1", organizationId: "org1", unitId: "unit1", title: "Plano u1" },
      { id: "np2", nutritionistId: "u2", organizationId: "org1", unitId: "unit1", title: "Plano u2" }
    ],
    nutritionAssignment: [
      { id: "na1", nutritionPlanId: "np1", athleteId: "u2", assignedByUserId: "u1" },
      { id: "na2", nutritionPlanId: "np2", athleteId: "u1", assignedByUserId: "u2" },
      { id: "na3", nutritionPlanId: "np2", athleteId: "u3", assignedByUserId: "u1" }
    ],
    membership: [
      { id: "m1", userId: "u1", planId: "plan1", status: "ACTIVE", deletedAt: null },
      { id: "m2", userId: "u1", planId: "plan1", status: "CANCELED", deletedAt: new Date("2026-01-01") },
      { id: "m3", userId: "u2", planId: "plan1", status: "ACTIVE", deletedAt: null }
    ],
    payment: [{ id: "pay1", membershipId: "m1", amountInCents: 8700, status: "CONFIRMED" }],
    purchase: [
      {
        id: "pur1",
        userId: "u1",
        productId: "prod1",
        amountInCents: 10000,
        status: "CONFIRMED",
        shippingAddress: "Rua X, 123",
        destinationPostalCode: "66000-000",
        destinationStreet: "Rua X",
        destinationNumber: "123",
        destinationComplement: "ap 4",
        destinationNeighborhood: "Centro",
        destinationCity: "Belém",
        destinationState: "PA",
        notes: "entregar sábado",
        paymentUrl: "https://asaas.example/pay"
      },
      { id: "pur2", userId: "u2", productId: "prod1", amountInCents: 5000, status: "CONFIRMED", shippingAddress: "Rua Y", destinationCity: "Belém", notes: null, paymentUrl: null }
    ],
    order: [
      {
        id: "ord1",
        userId: "u1",
        amountInCents: 20000,
        status: "PAID",
        shippingAddress: "Rua X, 123",
        destinationPostalCode: "66000-000",
        destinationStreet: "Rua X",
        destinationNumber: "123",
        destinationComplement: null,
        destinationNeighborhood: "Centro",
        destinationCity: "Belém",
        destinationState: "PA",
        notes: "obs",
        paymentUrl: "https://asaas.example/pay"
      },
      { id: "ord2", userId: "u2", amountInCents: 7000, status: "PAID", shippingAddress: "Rua Y", notes: null, paymentUrl: null }
    ],
    orderItem: [{ id: "oi1", orderId: "ord1", productId: "prod1", amountInCents: 20000 }],
    paymentCard: [
      { id: "pc1", userId: "u1", lastFour: "1234", holderName: "Atleta Um" },
      { id: "pc2", userId: "u2", lastFour: "9876", holderName: "Atleta Dois" }
    ],
    coachWallet: [
      { coachUserId: "u1", availableInCents: 5000, pendingInCents: 100, pixKey: "u1@pix", pixKeyType: "EMAIL" },
      { coachUserId: "u2", availableInCents: 900, pendingInCents: 0, pixKey: "u2@pix", pixKeyType: "EMAIL" }
    ],
    coachWithdrawalRequest: [
      { id: "wr1", coachUserId: "u1", amountInCents: 5000, pixKey: "u1@pix", pixKeyType: "EMAIL", adminNote: "aprovado", status: "PAID", approvedById: "admin1" },
      { id: "wr2", coachUserId: "u2", amountInCents: 900, pixKey: "u2@pix", pixKeyType: "EMAIL", adminNote: null, status: "PENDING", approvedById: "u1" }
    ],
    coachCommissionEntry: [
      { id: "ce1", coachUserId: "u1", athleteUserId: "u2", paymentId: "pay1", amountInCents: 1000, status: "AVAILABLE" },
      { id: "ce2", coachUserId: "u2", athleteUserId: "u1", paymentId: "pay2", amountInCents: 500, status: "PENDING" }
    ],
    coachReferralLink: [
      { id: "link1", coachUserId: "u1", slug: "u1link", isActive: true },
      { id: "link2", coachUserId: "u2", slug: "u2link", isActive: true }
    ],
    userReferralAttribution: [
      { id: "ra1", athleteUserId: "u1", coachUserId: "u2", referralLinkId: "link2" },
      { id: "ra2", athleteUserId: "u2", coachUserId: "u1", referralLinkId: "link1" }
    ],
    enrollment: [
      { id: "en1", userId: "u1", status: "ACTIVE" },
      { id: "en2", userId: "u2", status: "ACTIVE" }
    ],
    auditLog: [
      { id: "al1", userId: "u1", action: "LOGIN", resourceType: "user", ipAddress: "1.2.3.4", userAgent: "UA", oldValues: { a: 1 }, newValues: { b: 2 } },
      { id: "al2", userId: "u2", action: "LOGIN", resourceType: "user", ipAddress: "5.6.7.8", userAgent: "UA2", oldValues: null, newValues: null }
    ],
    contactMessage: [
      { id: "cmMsg1", name: "Atleta Um", email: "Atleta@Exemplo.com", message: "oi" },
      { id: "cmMsg2", name: "Atleta Dois", email: "outro@exemplo.com", message: "oi" }
    ]
  };
}

function ids(rows: Row[] | undefined) {
  return (rows ?? []).map((row) => row.id).sort();
}

async function runDeletion(
  fake: ReturnType<typeof createFakePrisma>,
  userId = "u1",
  overrides: Parameters<typeof deleteUserAccount>[2] = {}
) {
  const calls: string[][] = [];
  const deletedAtCallTime: Array<boolean> = [];
  const result = await deleteUserAccount(fake.prisma, userId, {
    publicUrl: R2,
    now: () => NOW,
    log: () => undefined,
    deleteObjects: async (keys) => {
      calls.push([...keys]);
      const user = fake.db.user?.find((entry) => entry.id === userId);
      deletedAtCallTime.push(Boolean(user?.deletedAt) && !(fake.db.profile ?? []).some((entry) => entry.userId === userId));
      return { deleted: [...keys], failed: [], skipped: false };
    },
    ...overrides
  });
  return { result, calls, deletedAtCallTime };
}

describe("account-deletion: cascata pessoal", () => {
  it("apaga treino, saúde, GPS, social e mensagens do usuário", async () => {
    const fake = createFakePrisma(seedCompleto());
    const { result } = await runDeletion(fake);
    const db = fake.db;

    assert.equal(result.ok, true);
    assert.equal(result.alreadyDeleted, false);

    // Perfil, treino e saúde
    assert.deepEqual(ids(db.profile), ["p2"]);
    assert.deepEqual(ids(db.userProgress), ["up3"]);
    assert.deepEqual(ids(db.workoutSession), ["ws2"]);
    assert.deepEqual(ids(db.userProgram), ["uprog2", "uprog4"]);
    assert.deepEqual(ids(db.attendanceRecord), []);
    assert.deepEqual(ids(db.physicalAssessment), []);
    assert.deepEqual(ids(db.aiWorkoutPlan), []);
    assert.deepEqual(ids(db.coachAgentRun), []);
    assert.deepEqual(ids(db.studentNotification), ["not2"]);

    // Memórias do Coach: as do usuário somem, GLOBAL e de terceiros ficam
    assert.deepEqual(ids(db.coachMemory), ["mem2", "memGlobal"]);

    // GPS: atividades, células e esforços somem; segmento compartilhado fica
    assert.deepEqual(ids(db.outdoorActivity), ["act2"]);
    assert.deepEqual(ids(db.outdoorActivityCell), ["cell2"]);
    assert.deepEqual(ids(db.outdoorSegmentEffort), ["eff2"]);
    assert.deepEqual(ids(db.outdoorSegment), ["seg1"]);

    // Social: conteúdo do usuário e interações dele somem
    assert.deepEqual(ids(db.socialPost), ["post2"]);
    assert.deepEqual(ids(db.socialLike), ["l3"]);
    assert.deepEqual(ids(db.socialDislike), []);
    assert.deepEqual(ids(db.socialComment), ["c4"]);
    assert.deepEqual(ids(db.socialCommentLike), []);
    assert.deepEqual(ids(db.socialReport), []);
    assert.deepEqual(ids(db.socialStory), ["s2"]);
    assert.deepEqual(ids(db.socialStoryView), []);
    assert.deepEqual(ids(db.socialStoryGallery), []);
    assert.deepEqual(ids(db.socialReel), ["reel2"]);
    assert.deepEqual(ids(db.socialReelLike), []);
    assert.deepEqual(ids(db.socialLiveSession), ["live2"]);
    assert.deepEqual(ids(db.socialLiveMessage), ["lm3"]);
    assert.deepEqual(ids(db.socialLiveSave), []);
    assert.deepEqual(ids(db.socialGlobalMessage), ["gm2"]);
    assert.deepEqual(ids(db.socialFollow), ["f3"]);
    assert.deepEqual(ids(db.socialFollowRequest), ["fr3"]);
    assert.deepEqual(ids(db.socialBlock), ["b3"]);

    // DM: só as enviadas pelo usuário somem; conversa e resposta do outro ficam
    assert.deepEqual(ids(db.socialConversation), ["conv1"]);
    assert.deepEqual(ids(db.socialDirectMessage), ["dm2"]);

    // Engajamento e suporte
    assert.deepEqual(ids(db.favorite), []);
    assert.deepEqual(ids(db.workoutFavorite), []);
    assert.deepEqual(ids(db.rating), []);
    assert.deepEqual(ids(db.programCycleCompletion), []);
    assert.deepEqual(ids(db.modalityAchievement), []);
    assert.deepEqual(ids(db.userActivityAchievement), []);
    assert.deepEqual(ids(db.clubMembership), ["cm2"]);
    assert.deepEqual(ids(db.eventRegistration), ["er2"]);
    assert.deepEqual(ids(db.supportTicket), ["t2"]);
    assert.deepEqual(ids(db.cart), ["cart2"]);
    assert.deepEqual(ids(db.cartItem), ["ci2"]);
    assert.deepEqual(ids(db.passwordResetToken), []);
    assert.deepEqual(ids(db.userMarketingAttribution), []);
    assert.deepEqual((db.platformOperator ?? []).map((row) => row.userId), ["u2"]);
  });

  it("anonimiza o usuário e revoga sessões com tokenVersion", async () => {
    const fake = createFakePrisma(seedCompleto());
    await runDeletion(fake);
    const user = fake.db.user.find((entry) => entry.id === "u1");
    assert.equal(user.name, "Conta excluída");
    assert.equal(user.email, "deleted+u1@atlly.invalid");
    assert.equal(user.phone, null);
    assert.equal(user.passwordHash, null);
    assert.equal(user.googleId, null);
    assert.equal(user.asaasCustomerId, null);
    assert.equal(user.status, "INACTIVE");
    assert.equal(user.deletedAt.getTime(), NOW.getTime());
    assert.equal(user.tokenVersion, 4);
  });
});

describe("account-deletion: fiscal dissociado sem PII", () => {
  it("mantém registros fiscais e zera dados pessoais", async () => {
    const fake = createFakePrisma(seedCompleto());
    await runDeletion(fake);
    const db = fake.db;

    const m1 = db.membership.find((entry) => entry.id === "m1");
    assert.equal(m1.status, "CANCELED");
    assert.equal(m1.deletedAt.getTime(), NOW.getTime());
    const m2 = db.membership.find((entry) => entry.id === "m2");
    assert.equal(m2.deletedAt.getTime(), new Date("2026-01-01").getTime());
    assert.deepEqual(ids(db.payment), ["pay1"]);

    const pur1 = db.purchase.find((entry) => entry.id === "pur1");
    assert.equal(pur1.amountInCents, 10000);
    assert.equal(pur1.status, "CONFIRMED");
    for (const field of [
      "shippingAddress",
      "destinationPostalCode",
      "destinationStreet",
      "destinationNumber",
      "destinationComplement",
      "destinationNeighborhood",
      "destinationCity",
      "destinationState",
      "notes",
      "paymentUrl"
    ]) {
      assert.equal(pur1[field], null, `purchase.${field} deveria ser null`);
    }
    const pur2 = db.purchase.find((entry) => entry.id === "pur2");
    assert.equal(pur2.shippingAddress, "Rua Y");

    const ord1 = db.order.find((entry) => entry.id === "ord1");
    assert.equal(ord1.amountInCents, 20000);
    assert.equal(ord1.shippingAddress, null);
    assert.equal(ord1.destinationCity, null);
    assert.equal(ord1.notes, null);
    assert.equal(ord1.paymentUrl, null);
    assert.deepEqual(ids(db.orderItem), ["oi1"]);

    assert.deepEqual(ids(db.paymentCard), ["pc2"]);

    const wallet = db.coachWallet.find((entry) => entry.coachUserId === "u1");
    assert.equal(wallet.availableInCents, 5000);
    assert.equal(wallet.pixKey, null);
    assert.equal(wallet.pixKeyType, null);

    const withdrawal = db.coachWithdrawalRequest.find((entry) => entry.id === "wr1");
    assert.equal(withdrawal.amountInCents, 5000);
    assert.equal(withdrawal.status, "PAID");
    assert.equal(withdrawal.pixKey, "");
    assert.equal(withdrawal.pixKeyType, null);
    assert.equal(withdrawal.adminNote, null);

    assert.deepEqual(ids(db.coachCommissionEntry), ["ce1", "ce2"]);
    assert.equal(db.coachReferralLink.find((entry) => entry.id === "link1").isActive, false);
    assert.equal(db.coachReferralLink.find((entry) => entry.id === "link2").isActive, true);
    assert.deepEqual(ids(db.enrollment), ["en2"]);

    const audit = db.auditLog.find((entry) => entry.id === "al1");
    assert.equal(audit.action, "LOGIN");
    assert.equal(audit.userId, null);
    assert.equal(audit.ipAddress, null);
    assert.equal(audit.userAgent, null);
    assert.equal(audit.oldValues, null);
    assert.equal(audit.newValues, null);
    assert.equal(db.auditLog.find((entry) => entry.id === "al2").userId, "u2");

    assert.deepEqual(ids(db.contactMessage), ["cmMsg2"]);
  });
});

describe("account-deletion: vínculos sem apagar terceiros", () => {
  it("remove vínculos do usuário e preserva registros de terceiros com referência zerada", async () => {
    const fake = createFakePrisma(seedCompleto());
    await runDeletion(fake);
    const db = fake.db;

    assert.deepEqual(ids(db.organizationMember), ["om2"]);
    assert.deepEqual(ids(db.athleteOrganizationLink), ["aol2"]);
    assert.deepEqual(ids(db.professionalAssignment), ["paAssign3"]);
    assert.deepEqual(ids(db.userReferralAttribution), ["ra2"]);

    // Turma do usuário some com os membros; turma do outro fica sem o usuário
    assert.deepEqual(ids(db.trainingClass), ["class2"]);
    assert.deepEqual(ids(db.trainingClassMember), ["tcm3"]);
    // Histórico do atleta na turma excluída fica, só perde o vínculo da turma
    assert.equal(db.userProgram.find((entry) => entry.id === "uprog4").trainingClassId, null);

    // Slots do coach somem (bookings em cascata); slot de outro coach fica
    assert.deepEqual(ids(db.agendaSlot), ["slot2", "slot3"]);
    assert.deepEqual(ids(db.agendaBooking), []);

    // Plano nutricional do usuário some; o do outro fica sem as atribuições dele
    assert.deepEqual(ids(db.nutritionPlan), ["np2"]);
    assert.deepEqual(ids(db.nutritionAssignment), ["na3"]);
    assert.equal(db.nutritionAssignment[0].assignedByUserId, null);

    // Atribuições feitas pelo usuário para terceiros ficam com autor zerado
    assert.equal(db.userProgram.find((entry) => entry.id === "uprog2").assignedByUserId, null);
    assert.equal(db.userProgram.find((entry) => entry.id === "uprog4").assignedByUserId, "u2");

    // Ticket de terceiro atribuído ao usuário fica sem responsável
    const t2 = db.supportTicket.find((entry) => entry.id === "t2");
    assert.equal(t2.assignedToId, null);
    // Mensagens do usuário em ticket alheio ficam sem autor; as do dono somem com o ticket
    assert.deepEqual(ids(db.ticketMessage), ["tm3", "tm4"]);
    assert.equal(db.ticketMessage.find((entry) => entry.id === "tm3").senderId, null);
    assert.equal(db.ticketMessage.find((entry) => entry.id === "tm3").body, "resposta do u1");

    // Sessão de terceiro em programa pessoal excluído fica sem programa
    assert.equal(db.workoutSession.find((entry) => entry.id === "ws2").programId, null);
  });

  it("conteúdo pessoal de coach apaga; conteúdo de organização fica sem autor", async () => {
    const fake = createFakePrisma(seedCompleto());
    await runDeletion(fake);
    const db = fake.db;

    assert.deepEqual(ids(db.exercise), ["ex1", "exOrg", "exOrg2"]);
    assert.deepEqual(ids(db.workoutBlock), ["block1", "blockOrg"]);
    assert.deepEqual(ids(db.program), ["prog1", "progOrg"]);
    assert.deepEqual(ids(db.programDayWorkout), ["pdw3"]);
    assert.deepEqual(ids(db.workoutBlockExercise), ["wbe3"]);
    assert.deepEqual(ids(db.exerciseModality), ["em2"]);

    const exOrg = db.exercise.find((entry) => entry.id === "exOrg");
    assert.equal(exOrg.coachUserId, null);
    assert.equal(exOrg.createdByUserId, "u2");
    const exOrg2 = db.exercise.find((entry) => entry.id === "exOrg2");
    assert.equal(exOrg2.coachUserId, "u2");
    assert.equal(exOrg2.createdByUserId, null);
    assert.equal(db.workoutBlock.find((entry) => entry.id === "blockOrg").coachUserId, null);
    assert.equal(db.program.find((entry) => entry.id === "progOrg").coachUserId, null);
  });
});

describe("account-deletion: mídia R2", () => {
  it("coleta chaves, inclui variante webp, ignora externas e apaga após o commit", async () => {
    const fake = createFakePrisma(seedCompleto());
    const { result, calls, deletedAtCallTime } = await runDeletion(fake);

    const expected = [
      "activities/act1.jpg",
      "activities/act1.webp",
      "avatars/u1.jpg",
      "avatars/u1.webp",
      "covers/u1-cover.png",
      "covers/u1-cover.webp",
      "exercises/exp.mp3",
      "exercises/exp.mp4",
      "lives/live1-save.jpg",
      "lives/live1-save.webp",
      "lives/live1.jpg",
      "lives/live1.mp4",
      "lives/live1.webp",
      "lives/live2-save-u1.jpg",
      "lives/live2-save-u1.webp",
      "materials/wbe1.pdf",
      "materials/wbe2.pdf",
      "posts/post1.jpg",
      "posts/post1.webp",
      "posts/post1b.png",
      "posts/post1b.webp",
      "reels/r1.jpg",
      "reels/r1.mp4",
      "reels/r1.webp",
      "stories/s1.jpg",
      "stories/s1.mp4",
      "stories/s1.webp"
    ].sort();

    assert.deepEqual([...result.mediaKeys].sort(), expected);
    assert.deepEqual([...result.mediaDeleted].sort(), expected);
    assert.deepEqual(result.mediaFailed, []);
    assert.equal(calls.length, 1);
    assert.deepEqual(deletedAtCallTime, [true]);
  });

  it("falha de mídia não desfaz a exclusão e é reportada por chave", async () => {
    const fake = createFakePrisma(seedCompleto());
    const result = await deleteUserAccount(fake.prisma, "u1", {
      publicUrl: R2,
      now: () => NOW,
      log: () => undefined,
      deleteObjects: async (keys) => ({
        deleted: keys.filter((key) => key !== "avatars/u1.jpg"),
        failed: [{ key: "avatars/u1.jpg", error: "timeout" }],
        skipped: false
      })
    });
    assert.equal(result.ok, true);
    assert.deepEqual(result.mediaFailed, ["avatars/u1.jpg"]);
    assert.equal(fake.db.user.find((entry) => entry.id === "u1").deletedAt.getTime(), NOW.getTime());
  });

  it("extrai chaves de URLs do R2, legadas e relativas; ignora externas", () => {
    assert.equal(extractObjectKey(`${R2}/avatars/a.jpg`, R2), "avatars/a.jpg");
    assert.equal(extractObjectKey(`${R2}/avatars/a.jpg?v=2`, R2), "avatars/a.jpg");
    assert.equal(extractObjectKey("https://api.atlly.test/uploads/posts/b.png", R2), "posts/b.png");
    assert.equal(extractObjectKey("/uploads/posts/b.png", R2), "posts/b.png");
    assert.equal(extractObjectKey("posts/b.png", R2), "posts/b.png");
    assert.equal(extractObjectKey("https://youtube.com/watch?v=abc", R2), null);
    assert.equal(extractObjectKey("https://example.com/foto.jpg", R2), null);
    assert.equal(extractObjectKey(null, R2), null);
    assert.equal(extractObjectKey("", R2), null);
    assert.equal(extractObjectKey("/uploads/../segredo", R2), null);
  });

  it("collectMediaKeys deduplica e adiciona variante webp só para imagens convertíveis", () => {
    const keys = collectMediaKeys([`${R2}/a/foto.jpeg`, `${R2}/a/foto.jpeg`, `${R2}/a/video.mp4`, `${R2}/a/anim.gif`, null], R2);
    assert.deepEqual([...keys].sort(), ["a/anim.gif", "a/foto.jpeg", "a/foto.webp", "a/video.mp4"]);
  });

  it("extractMediaUrlsFromJson lê mediaItems e ignora valores vazios", () => {
    assert.deepEqual(
      extractMediaUrlsFromJson([{ url: "https://x/a.jpg", type: "IMAGE" }, "https://x/b.jpg", { type: "VIDEO" }]),
      ["https://x/a.jpg", "https://x/b.jpg"]
    );
    assert.deepEqual(extractMediaUrlsFromJson(null), []);
  });
});

describe("account-deletion: idempotência e bloqueios", () => {
  it("segunda exclusão retorna ok sem reprocessar", async () => {
    const fake = createFakePrisma(seedCompleto());
    const first = await runDeletion(fake);
    const second = await runDeletion(fake);
    assert.equal(first.result.alreadyDeleted, false);
    assert.equal(second.result.alreadyDeleted, true);
    assert.deepEqual(second.result.mediaKeys, []);
    assert.equal(second.calls.length, 0);
    assert.equal(fake.db.user.find((entry) => entry.id === "u1").tokenVersion, 4);
  });

  it("conta ADMIN é bloqueada com 403 e nada é apagado", async () => {
    const fake = createFakePrisma(seedCompleto());
    await assert.rejects(
      () => deleteUserAccount(fake.prisma, "admin1", { publicUrl: R2, log: () => undefined }),
      (err: unknown) => {
        assert.ok(err instanceof AccountDeletionForbiddenError);
        assert.equal((err as AccountDeletionForbiddenError).statusCode, 403);
        return true;
      }
    );
    assert.equal(fake.db.user.find((entry) => entry.id === "admin1").deletedAt, null);
    assert.deepEqual(ids(fake.db.profile), ["p1", "p2"]);
  });

  it("usuário inexistente retorna 404", async () => {
    const fake = createFakePrisma(seedCompleto());
    await assert.rejects(
      () => deleteUserAccount(fake.prisma, "ninguem", { publicUrl: R2, log: () => undefined }),
      (err: unknown) => {
        assert.ok(err instanceof AccountDeletionNotFoundError);
        assert.equal((err as AccountDeletionNotFoundError).statusCode, 404);
        return true;
      }
    );
  });
});
