import { Prisma } from "@prisma/client";
import { env } from "../env.js";
import { deleteObjects, type DeleteObjectsResult } from "../object-storage.js";
import type { AppPrismaClient } from "../prisma.js";
import { tryDeleteAsaasSubscription } from "./asaas.client.js";

/**
 * Exclusão real de conta (Apple 5.1.1(v) / Google Play).
 *
 * Apaga os dados pessoais do usuário (treinos, GPS, saúde, social, mensagens,
 * mídia no R2 e memórias do Coach), mantém apenas registros fiscais dissociados
 * e sem PII (memberships canceladas, pagamentos, pedidos sem endereço) e
 * anonimiza a linha User, revogando sessões via tokenVersion.
 *
 * Decisões de escopo:
 * - Registros de terceiros que apenas referenciam o usuário são preservados
 *   com a referência zerada (ex.: assignedByUserId, assignedToId, senderId).
 * - Interações de terceiros no conteúdo do usuário (likes/comentários nos
 *   posts dele, bookings nos slots dele) caem em cascata junto com o conteúdo.
 * - SocialConversation é preservada: só as mensagens enviadas pelo usuário são
 *   apagadas, para não destruir o histórico da outra parte.
 * - Conteúdo de coach sem organização é apagado; com organização, é preservado
 *   com a autoria zerada (a organização continua dona do conteúdo).
 * - CoachWallet/CoachWithdrawalRequest/CoachCommissionEntry são fiscais:
 *   mantidos dissociados, sem chave Pix. Saldo pendente em carteira de coach
 *   excluído exige tratamento manual (a chave Pix é removida na exclusão).
 */

export class AccountDeletionForbiddenError extends Error {
  statusCode = 403;
}

export class AccountDeletionNotFoundError extends Error {
  statusCode = 404;
}

export type AccountDeletionDeps = {
  /** Remove objetos do R2 após o commit. Injetável para testes. */
  deleteObjects?: (keys: string[]) => Promise<DeleteObjectsResult>;
  /** Cancela a recorrência no Asaas. Injetável para testes. */
  cancelAsaasSubscription?: (subscriptionId: string) => Promise<{ ok: boolean }>;
  /** Base pública do R2 usada para extrair chaves das URLs. */
  publicUrl?: string | null;
  now?: () => Date;
  log?: (message: string, meta?: Record<string, unknown>) => void;
};

export type AccountDeletionResult = {
  ok: true;
  alreadyDeleted: boolean;
  mediaKeys: string[];
  mediaDeleted: string[];
  mediaFailed: string[];
  mediaSkipped: string[];
  counts: Record<string, number>;
};

const WEBP_SOURCE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "avif"]);

function defaultLog(message: string, meta?: Record<string, unknown>) {
  console.warn(`[account-deletion] ${message}`, meta ?? {});
}

/**
 * Extrai a chave do objeto R2 de uma URL de mídia persistida.
 * Aceita URLs com o prefixo público do R2, URLs legadas com /uploads/ e
 * caminhos relativos. URLs externas retornam null.
 */
export function extractObjectKey(url: string | null | undefined, publicUrl?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const stripQueryAndHash = (value: string) => value.split(/[?#]/)[0] ?? "";
  const decode = (value: string) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  const cleanKey = (value: string) => {
    const key = decode(stripQueryAndHash(value)).replace(/\\/g, "/").replace(/^\/+/, "");
    if (!key || key.split("/").includes("..")) return null;
    return key;
  };

  if (publicUrl) {
    const base = publicUrl.replace(/\/+$/, "");
    if (trimmed === base) return null;
    if (trimmed.startsWith(`${base}/`)) {
      return cleanKey(trimmed.slice(base.length + 1));
    }
  }

  const uploadsMarker = "/uploads/";
  const uploadsIndex = trimmed.indexOf(uploadsMarker);
  if (uploadsIndex >= 0) {
    return cleanKey(trimmed.slice(uploadsIndex + uploadsMarker.length));
  }

  // Caminho relativo persistido (ex.: "avatars/abc.webp" ou "/uploads/..." já tratado).
  if (!/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !trimmed.startsWith("//")) {
    return cleanKey(trimmed.replace(/^uploads\//i, ""));
  }

  return null;
}

/** Variante .webp gerada por media-optimize para imagens jpg/png/avif. */
export function webpVariantKey(key: string): string | null {
  const dot = key.lastIndexOf(".");
  if (dot <= 0) return null;
  const extension = key.slice(dot + 1).toLowerCase();
  if (!WEBP_SOURCE_EXTENSIONS.has(extension)) return null;
  return `${key.slice(0, dot)}.webp`;
}

/** Converte URLs de mídia em chaves R2 únicas, incluindo variantes .webp. */
export function collectMediaKeys(
  urls: Iterable<string | null | undefined>,
  publicUrl?: string | null
): string[] {
  const keys = new Set<string>();
  for (const url of urls) {
    const key = extractObjectKey(url, publicUrl);
    if (!key) continue;
    keys.add(key);
    const variant = webpVariantKey(key);
    if (variant) keys.add(variant);
  }
  return [...keys];
}

/** Extrai URLs de um Json de mídia (ex.: SocialPost.mediaItems: [{ url, type }]). */
export function extractMediaUrlsFromJson(value: unknown): string[] {
  if (!value) return [];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((entry) => extractMediaUrlsFromJson(entry));
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const urls: string[] = [];
    for (const field of ["url", "mediaUrl", "videoUrl", "coverUrl", "photoUrl", "audioUrl", "materialUrl"]) {
      if (typeof record[field] === "string") urls.push(record[field] as string);
    }
    return urls;
  }
  return [];
}

type DeletionPlan = {
  mediaKeys: string[];
  exerciseIds: string[];
  workoutBlockIds: string[];
  programIds: string[];
};

async function loadDeletionPlan(
  tx: Prisma.TransactionClient,
  userId: string,
  publicUrl: string | null
): Promise<DeletionPlan> {
  const urls: Array<string | null | undefined> = [];

  const profile = await tx.profile.findUnique({
    where: { userId },
    select: { avatarUrl: true, coverUrl: true }
  });
  urls.push(profile?.avatarUrl, profile?.coverUrl);

  const posts = await tx.socialPost.findMany({
    where: { authorId: userId },
    select: { mediaUrl: true, mediaItems: true }
  });
  for (const post of posts) {
    urls.push(post.mediaUrl, ...extractMediaUrlsFromJson(post.mediaItems));
  }

  const stories = await tx.socialStory.findMany({
    where: { authorId: userId },
    select: { mediaUrl: true, coverUrl: true }
  });
  for (const story of stories) urls.push(story.mediaUrl, story.coverUrl);

  const gallery = await tx.socialStoryGallery.findMany({
    where: { userId },
    select: { mediaUrl: true, coverUrl: true }
  });
  for (const item of gallery) urls.push(item.mediaUrl, item.coverUrl);

  const reels = await tx.socialReel.findMany({
    where: { authorId: userId },
    select: { videoUrl: true, coverUrl: true }
  });
  for (const reel of reels) urls.push(reel.videoUrl, reel.coverUrl);

  const lives = await tx.socialLiveSession.findMany({
    where: { hostId: userId },
    select: { id: true, videoUrl: true, coverUrl: true }
  });
  for (const live of lives) urls.push(live.videoUrl, live.coverUrl);

  // Capas escolhidas em saves: os do usuário e os feitos nas lives dele
  // (estes caem em cascata com a live e orphanariam o objeto).
  const liveIds = lives.map((live) => live.id);
  const liveSaves = await tx.socialLiveSave.findMany({
    where: { OR: [{ userId }, { liveId: { in: liveIds } }] },
    select: { coverUrl: true }
  });
  for (const save of liveSaves) urls.push(save.coverUrl);

  const activities = await tx.outdoorActivity.findMany({
    where: { userId },
    select: { photoUrl: true, videoUrl: true }
  });
  for (const activity of activities) urls.push(activity.photoUrl, activity.videoUrl);

  // Conteúdo pessoal de coach (sem organização) será apagado: coleta a mídia dele.
  const personalAuthorWhere = {
    OR: [{ coachUserId: userId }, { createdByUserId: userId }],
    organizationId: null
  };
  const exercises = await tx.exercise.findMany({
    where: personalAuthorWhere,
    select: { id: true, videoUrl: true, audioUrl: true, materialUrl: true }
  });
  for (const exercise of exercises) urls.push(exercise.videoUrl, exercise.audioUrl, exercise.materialUrl);

  const workoutBlocks = await tx.workoutBlock.findMany({
    where: personalAuthorWhere,
    select: { id: true }
  });

  const programs = await tx.program.findMany({
    where: { coachUserId: userId, organizationId: null },
    select: { id: true }
  });

  const exerciseIds = exercises.map((exercise) => exercise.id);
  const workoutBlockIds = workoutBlocks.map((block) => block.id);
  if (exerciseIds.length || workoutBlockIds.length) {
    const blockExercises = await tx.workoutBlockExercise.findMany({
      where: { OR: [{ workoutBlockId: { in: workoutBlockIds } }, { exerciseId: { in: exerciseIds } }] },
      select: { supportMaterialUrl: true }
    });
    for (const entry of blockExercises) urls.push(entry.supportMaterialUrl);
  }

  return {
    mediaKeys: collectMediaKeys(urls, publicUrl),
    exerciseIds,
    workoutBlockIds,
    programIds: programs.map((program) => program.id)
  };
}

async function track(
  counts: Record<string, number>,
  key: string,
  operation: Promise<{ count: number }>
) {
  const result = await operation;
  counts[key] = (counts[key] ?? 0) + result.count;
  return result;
}

async function deleteAccountData(
  tx: Prisma.TransactionClient,
  params: { userId: string; originalEmail: string | null; deletedAt: Date; plan: DeletionPlan }
) {
  const { userId, originalEmail, deletedAt, plan } = params;
  const counts: Record<string, number> = {};

  // --- Fiscal dissociado: retido sem PII ---
  await track(counts, "membership", tx.membership.updateMany({
    where: { userId, deletedAt: null },
    data: { status: "CANCELED", deletedAt }
  }));
  const orderPiiCleared = {
    shippingAddress: null,
    destinationPostalCode: null,
    destinationStreet: null,
    destinationNumber: null,
    destinationComplement: null,
    destinationNeighborhood: null,
    destinationCity: null,
    destinationState: null,
    notes: null,
    paymentUrl: null
  };
  await track(counts, "purchase", tx.purchase.updateMany({ where: { userId }, data: orderPiiCleared }));
  await track(counts, "order", tx.order.updateMany({ where: { userId }, data: orderPiiCleared }));
  await track(counts, "paymentCard", tx.paymentCard.deleteMany({ where: { userId } }));
  await track(counts, "coachWallet", tx.coachWallet.updateMany({
    where: { coachUserId: userId },
    data: { pixKey: null, pixKeyType: null }
  }));
  // pixKey é obrigatório no schema: zera com string vazia.
  await track(counts, "coachWithdrawalRequest", tx.coachWithdrawalRequest.updateMany({
    where: { coachUserId: userId },
    data: { pixKey: "", pixKeyType: null, adminNote: null }
  }));
  await track(counts, "coachReferralLink", tx.coachReferralLink.updateMany({
    where: { coachUserId: userId },
    data: { isActive: false }
  }));
  await track(counts, "enrollment", tx.enrollment.deleteMany({ where: { userId } }));
  await track(counts, "auditLog", tx.auditLog.updateMany({
    where: { userId },
    data: {
      userId: null,
      ipAddress: null,
      userAgent: null,
      oldValues: Prisma.DbNull,
      newValues: Prisma.DbNull
    }
  }));
  if (originalEmail) {
    await track(counts, "contactMessage", tx.contactMessage.deleteMany({
      where: { email: { equals: originalEmail, mode: "insensitive" } }
    }));
  }

  // --- Referências em registros de terceiros: zera sem apagar o registro ---
  await track(counts, "userProgram.assignedBy", tx.userProgram.updateMany({
    where: { assignedByUserId: userId },
    data: { assignedByUserId: null }
  }));
  await track(counts, "nutritionAssignment.assignedBy", tx.nutritionAssignment.updateMany({
    where: { assignedByUserId: userId },
    data: { assignedByUserId: null }
  }));
  await track(counts, "supportTicket.assignedTo", tx.supportTicket.updateMany({
    where: { assignedToId: userId },
    data: { assignedToId: null }
  }));
  await track(counts, "ticketMessage.sender", tx.ticketMessage.updateMany({
    where: { senderId: userId },
    data: { senderId: null }
  }));

  // --- Conteúdo de coach/proprietário ---
  // Bookings de terceiros nos slots do coach caem em cascata.
  await track(counts, "agendaSlot", tx.agendaSlot.deleteMany({ where: { coachId: userId } }));
  // Membros saem em cascata; UserProgram dos atletas fica (trainingClassId vira null).
  await track(counts, "trainingClass", tx.trainingClass.deleteMany({ where: { coachId: userId } }));
  await track(counts, "nutritionPlan", tx.nutritionPlan.deleteMany({ where: { nutritionistId: userId } }));
  if (plan.programIds.length) {
    await track(counts, "program", tx.program.deleteMany({ where: { id: { in: plan.programIds } } }));
  }
  if (plan.workoutBlockIds.length) {
    await track(counts, "workoutBlock", tx.workoutBlock.deleteMany({ where: { id: { in: plan.workoutBlockIds } } }));
  }
  if (plan.exerciseIds.length) {
    await track(counts, "exercise", tx.exercise.deleteMany({ where: { id: { in: plan.exerciseIds } } }));
  }
  // Conteúdo com organização é preservado com a autoria zerada, campo a campo
  // para não apagar a autoria de outra pessoa no outro campo.
  await track(counts, "exercise.orgCoach", tx.exercise.updateMany({
    where: { coachUserId: userId, organizationId: { not: null } },
    data: { coachUserId: null }
  }));
  await track(counts, "exercise.orgCreator", tx.exercise.updateMany({
    where: { createdByUserId: userId, organizationId: { not: null } },
    data: { createdByUserId: null }
  }));
  await track(counts, "workoutBlock.orgCoach", tx.workoutBlock.updateMany({
    where: { coachUserId: userId, organizationId: { not: null } },
    data: { coachUserId: null }
  }));
  await track(counts, "workoutBlock.orgCreator", tx.workoutBlock.updateMany({
    where: { createdByUserId: userId, organizationId: { not: null } },
    data: { createdByUserId: null }
  }));
  await track(counts, "program.orgCoach", tx.program.updateMany({
    where: { coachUserId: userId, organizationId: { not: null } },
    data: { coachUserId: null }
  }));

  // --- Vínculos ---
  await track(counts, "organizationMember", tx.organizationMember.deleteMany({ where: { userId } }));
  await track(counts, "athleteOrganizationLink", tx.athleteOrganizationLink.deleteMany({ where: { athleteId: userId } }));
  await track(counts, "professionalAssignment", tx.professionalAssignment.deleteMany({
    where: { OR: [{ professionalId: userId }, { athleteId: userId }] }
  }));
  await track(counts, "trainingClassMember", tx.trainingClassMember.deleteMany({ where: { athleteId: userId } }));
  await track(counts, "userReferralAttribution", tx.userReferralAttribution.deleteMany({ where: { athleteUserId: userId } }));

  // --- Treino, saúde e Coach IA ---
  await track(counts, "userProgress", tx.userProgress.deleteMany({ where: { userId } }));
  await track(counts, "workoutSession", tx.workoutSession.deleteMany({ where: { userId } }));
  await track(counts, "userProgram", tx.userProgram.deleteMany({ where: { userId } }));
  await track(counts, "attendanceRecord", tx.attendanceRecord.deleteMany({ where: { userId } }));
  await track(counts, "physicalAssessment", tx.physicalAssessment.deleteMany({ where: { userId } }));
  await track(counts, "aiWorkoutPlan", tx.aiWorkoutPlan.deleteMany({ where: { userId } }));
  // Memórias GLOBAL têm userId nulo e são preservadas.
  await track(counts, "coachMemory", tx.coachMemory.deleteMany({ where: { userId } }));
  await track(counts, "coachAgentRun", tx.coachAgentRun.deleteMany({ where: { userId } }));
  await track(counts, "studentNotification", tx.studentNotification.deleteMany({ where: { userId } }));
  // OutdoorSegment é catálogo compartilhado sem dono: preservado.
  await track(counts, "outdoorSegmentEffort", tx.outdoorSegmentEffort.deleteMany({ where: { userId } }));
  await track(counts, "outdoorActivityCell", tx.outdoorActivityCell.deleteMany({ where: { userId } }));
  await track(counts, "outdoorActivity", tx.outdoorActivity.deleteMany({ where: { userId } }));
  await track(counts, "profile", tx.profile.deleteMany({ where: { userId } }));

  // --- Social ---
  await track(counts, "socialDirectMessage", tx.socialDirectMessage.deleteMany({ where: { senderId: userId } }));
  await track(counts, "socialGlobalMessage", tx.socialGlobalMessage.deleteMany({ where: { userId } }));
  await track(counts, "socialLiveMessage", tx.socialLiveMessage.deleteMany({ where: { userId } }));
  await track(counts, "socialLiveSave", tx.socialLiveSave.deleteMany({ where: { userId } }));
  await track(counts, "socialLiveSession", tx.socialLiveSession.deleteMany({ where: { hostId: userId } }));
  await track(counts, "socialReelLike", tx.socialReelLike.deleteMany({ where: { userId } }));
  await track(counts, "socialReel", tx.socialReel.deleteMany({ where: { authorId: userId } }));
  await track(counts, "socialStoryView", tx.socialStoryView.deleteMany({ where: { userId } }));
  await track(counts, "socialStoryGallery", tx.socialStoryGallery.deleteMany({ where: { userId } }));
  await track(counts, "socialStory", tx.socialStory.deleteMany({ where: { authorId: userId } }));
  await track(counts, "socialCommentLike", tx.socialCommentLike.deleteMany({ where: { userId } }));
  await track(counts, "socialComment", tx.socialComment.deleteMany({ where: { userId } }));
  await track(counts, "socialLike", tx.socialLike.deleteMany({ where: { userId } }));
  await track(counts, "socialDislike", tx.socialDislike.deleteMany({ where: { userId } }));
  await track(counts, "socialReport", tx.socialReport.deleteMany({ where: { userId } }));
  // Interações de terceiros nos posts dele caem em cascata.
  await track(counts, "socialPost", tx.socialPost.deleteMany({ where: { authorId: userId } }));
  await track(counts, "socialFollow", tx.socialFollow.deleteMany({
    where: { OR: [{ followerId: userId }, { followingId: userId }] }
  }));
  await track(counts, "socialFollowRequest", tx.socialFollowRequest.deleteMany({
    where: { OR: [{ fromId: userId }, { toId: userId }] }
  }));
  await track(counts, "socialBlock", tx.socialBlock.deleteMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] }
  }));

  // --- Engajamento, agenda e suporte ---
  await track(counts, "favorite", tx.favorite.deleteMany({ where: { userId } }));
  await track(counts, "workoutFavorite", tx.workoutFavorite.deleteMany({ where: { userId } }));
  await track(counts, "rating", tx.rating.deleteMany({ where: { userId } }));
  await track(counts, "programCycleCompletion", tx.programCycleCompletion.deleteMany({ where: { userId } }));
  await track(counts, "modalityAchievement", tx.modalityAchievement.deleteMany({ where: { userId } }));
  await track(counts, "userActivityAchievement", tx.userActivityAchievement.deleteMany({ where: { userId } }));
  await track(counts, "clubMembership", tx.clubMembership.deleteMany({ where: { userId } }));
  await track(counts, "eventRegistration", tx.eventRegistration.deleteMany({ where: { userId } }));
  await track(counts, "agendaBooking", tx.agendaBooking.deleteMany({ where: { userId } }));
  await track(counts, "nutritionAssignment", tx.nutritionAssignment.deleteMany({ where: { athleteId: userId } }));
  await track(counts, "supportTicket", tx.supportTicket.deleteMany({ where: { userId } }));
  await track(counts, "cart", tx.cart.deleteMany({ where: { userId } }));
  await track(counts, "passwordResetToken", tx.passwordResetToken.deleteMany({ where: { userId } }));
  await track(counts, "userMarketingAttribution", tx.userMarketingAttribution.deleteMany({ where: { userId } }));
  await track(counts, "platformOperator", tx.platformOperator.deleteMany({ where: { userId } }));

  return counts;
}

export async function deleteUserAccount(
  prisma: AppPrismaClient,
  userId: string,
  deps: AccountDeletionDeps = {}
): Promise<AccountDeletionResult> {
  const now = deps.now ?? (() => new Date());
  const publicUrl = deps.publicUrl !== undefined ? deps.publicUrl : (env.R2_PUBLIC_URL ?? null);
  const log = deps.log ?? defaultLog;
  const removeObjects = deps.deleteObjects ?? ((keys: string[]) => deleteObjects(keys));

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, deletedAt: true }
  });
  if (!user) {
    throw new AccountDeletionNotFoundError("Conta não encontrada.");
  }
  if (user.deletedAt) {
    return { ok: true, alreadyDeleted: true, mediaKeys: [], mediaDeleted: [], mediaFailed: [], mediaSkipped: [], counts: {} };
  }
  if (user.role === "ADMIN") {
    throw new AccountDeletionForbiddenError("Contas administrativas não podem ser excluídas pelo app.");
  }

  // Cancela a cobrança automática antes de apagar: conta excluída não
  // pode continuar sendo cobrada. Falha aqui não bloqueia a exclusão
  // (direito do usuário), mas fica registrada para tratamento manual.
  const cancelSubscription =
    deps.cancelAsaasSubscription ?? ((id: string) => tryDeleteAsaasSubscription(id));
  try {
    const recurring = await prisma.membership.findMany({
      where: {
        userId,
        deletedAt: null,
        asaasSubscriptionId: { not: null },
        recurrenceCanceledAt: null
      },
      select: { asaasSubscriptionId: true }
    });
    for (const membership of recurring) {
      if (!membership.asaasSubscriptionId) continue;
      const result = await cancelSubscription(membership.asaasSubscriptionId);
      if (!result.ok) {
        log("Falha ao cancelar recorrência Asaas na exclusão de conta", {
          userId,
          asaasSubscriptionId: membership.asaasSubscriptionId
        });
      }
    }
  } catch (err) {
    log("Falha ao buscar recorrências Asaas na exclusão de conta", {
      userId,
      error: err instanceof Error ? err.message : String(err)
    });
  }

  const deletedAt = now();
  const deletedEmail = user.email ? `deleted+${user.id}@atlly.invalid` : null;
  let mediaKeys: string[] = [];
  let counts: Record<string, number> = {};

  await prisma.$transaction(
    async (tx) => {
      const plan = await loadDeletionPlan(tx, userId, publicUrl);
      mediaKeys = plan.mediaKeys;
      counts = await deleteAccountData(tx, { userId, originalEmail: user.email, deletedAt, plan });
      await tx.user.update({
        where: { id: userId },
        data: {
          deletedAt,
          status: "INACTIVE",
          passwordHash: null,
          googleId: null,
          asaasCustomerId: null,
          email: deletedEmail,
          phone: null,
          name: "Conta excluída",
          tokenVersion: { increment: 1 }
        }
      });
    },
    { maxWait: 10_000, timeout: 30_000 }
  );

  // Mídia só depois do commit: se a transação falhar, nenhum objeto é removido.
  let mediaDeleted: string[] = [];
  let mediaFailed: string[] = [];
  let mediaSkipped: string[] = [];
  if (mediaKeys.length) {
    try {
      const result = await removeObjects(mediaKeys);
      mediaDeleted = result.deleted;
      mediaFailed = result.failed.map((failure) => failure.key);
      for (const failure of result.failed) {
        log("Falha ao remover mídia do R2 na exclusão de conta", { userId, key: failure.key, error: failure.error });
      }
      if (result.skipped) {
        mediaSkipped = mediaKeys;
        log("R2 não configurado: mídia da conta excluída não foi removida", { userId, keys: mediaKeys.length });
      }
    } catch (err) {
      mediaFailed = mediaKeys;
      log("Falha ao remover mídia do R2 na exclusão de conta", {
        userId,
        keys: mediaKeys.length,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  return { ok: true, alreadyDeleted: false, mediaKeys, mediaDeleted, mediaFailed, mediaSkipped, counts };
}
