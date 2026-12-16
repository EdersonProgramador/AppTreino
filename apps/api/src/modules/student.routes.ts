import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { isValidCpf } from "@app-treino/shared";
import { requireAuth, requirePathRole, isAdminStudentPreview } from "../auth.js";
import type { AuthTokenPayload } from "../auth.js";
import { env } from "../env.js";
import { prisma } from "../prisma.js";
import { calculateProgramEndDate, isProgramComplete, parseProgramMetadata } from "./workout-program.utils.js";
import {
  filterActiveBlockExercises,
  studentMatchesProgramTargetGender
} from "./cms-publication.utils.js";
import { fetchOrganizationProgramsForAthlete, mergePublishedPrograms } from "./org-workouts.utils.js";
import { listUserPlanFeatures, userHasPlanFeature } from "./org-auth/entitlements.js";
import { validActiveMembershipWhere } from "./membership.utils.js";
import {
  assertModuleEnabled,
  blockingPurchaseStatusesForProduct,
  PURCHASE_PAID_STATUSES
} from "./commerce.utils.js";
import {
  buildStorePurchaseCheckoutResponse,
  finalizeNativePurchaseCheckout,
  payNativePurchaseWithCard,
  resolveStorePixCpf,
  syncPurchasePaymentFromAsaas
} from "./commerce.checkout.native.js";
import { getAsaasCheckoutAmountError, resolveStoreCardInstallment } from "./checkout.utils.js";
import {
  formatShippingAddress,
  productToShippingInput,
  quoteShipping
} from "./shipping.service.js";
import { ensureProgramCycleRecorded, recordProgramCycleCompletion } from "./program-completion.utils.js";
import { attachCoachRoutes } from "./coach.routes.js";
import { COACH_MANAGED_CHECKOUT_HINT, isCoachManagedAthlete } from "./student-access.utils.js";

const substituteSchema = z.object({
  exerciseId: z.string().min(1)
});

const workoutShareMediaSchema = z.object({
  url: z.string().min(1),
  type: z.enum(["IMAGE", "VIDEO"]),
  coverUrl: z.string().optional().nullable()
});

const completeWorkoutSchema = z.object({
  assignmentId: z.string().min(1),
  sessionId: z.string().min(1),
  publish: z
  .union([z.boolean(), z.literal("true"), z.literal("false"), z.literal(1), z.literal(0)])
  .optional()
  .transform((value) => value === true || value === "true" || value === 1)
  .default(false),
  caption: z.string().max(2000).nullish(),
  photoUrl: z.string().nullish(),
  videoUrl: z.string().nullish(),
  mediaItems: z.array(workoutShareMediaSchema).max(10).optional(),
  exerciseCount: z.coerce.number().int().min(0).max(500).optional()
});

const startWorkoutSessionSchema = z.object({
  assignmentId: z.string().min(1),
  dayNumber: z.coerce.number().int().min(1).optional()
});

const repeatWorkoutSchema = z.object({
  assignmentId: z.string().min(1)
});

const cancelWorkoutSessionSchema = z.object({
  sessionId: z.string().min(1)
});

const exerciseProgressSchema = z.object({
  sessionId: z.string().min(1),
  exerciseId: z.string().min(1),
  prescriptionId: z.string().min(1).optional(),
  completed: z.coerce.boolean(),
  weightUsed: z.coerce.number().min(0).default(0),
  repsCompleted: z.coerce.number().int().min(0).default(0),
  sets: z.coerce.number().int().min(1).default(1),
  durationSeconds: z.coerce.number().int().min(0).optional(),
  distanceMeters: z.coerce.number().min(0).optional(),
  roundsCompleted: z.coerce.number().int().min(0).optional(),
  perceivedExertion: z.coerce.number().min(0).max(10).optional(),
  notes: z.string().max(1000).optional()
});

async function resetAbandonedSessionsForUser(userId: string, assignmentId?: string) {
  const actives = await prisma.workoutSession.findMany({
    where: {
      userId,
      status: "IN_PROGRESS",
      ...(assignmentId ? { assignmentId } : {})
    },
    select: { id: true }
  });

  for (const active of actives) {
    await prisma.$transaction(async (tx) => {
      await tx.userProgress.deleteMany({ where: { sessionId: active.id, userId } });
      await tx.workoutSession.update({
        where: { id: active.id },
        data: { status: "CANCELED", finishedAt: new Date() }
      });
    });
  }

  return actives.length;
}

async function assertSessionProgressComplete(sessionId: string, workoutBlockId: string | null) {
  if (!workoutBlockId) {
    throw httpError(400, "Sessão sem bloco de treino vinculado.");
  }

  const block = await prisma.workoutBlock.findFirst({
    where: { id: workoutBlockId },
    include: {
      exercises: {
        include: { exercise: { select: { deletedAt: true } } },
        orderBy: { order: "asc" }
      }
    }
  });
  if (!block) {
    throw httpError(400, "Bloco de treino não encontrado.");
  }

  const prescriptions = filterActiveBlockExercises(block.exercises);
  if (prescriptions.length === 0) {
    throw httpError(400, "Não há exercícios ativos neste treino.");
  }

  const progressRows = await prisma.userProgress.findMany({
    where: { sessionId },
    select: { workoutBlockExerciseId: true, seriesIndex: true }
  });

  const seriesByPrescription = new Map<string, Set<number>>();
  for (const row of progressRows) {
    if (!row.workoutBlockExerciseId) continue;
    const bucket = seriesByPrescription.get(row.workoutBlockExerciseId) ?? new Set<number>();
    bucket.add(row.seriesIndex);
    seriesByPrescription.set(row.workoutBlockExerciseId, bucket);
  }

  for (const prescription of prescriptions) {
    const requiredSets = Math.max(1, prescription.sets);
    const done = seriesByPrescription.get(prescription.id)?.size ?? 0;
    if (done < requiredSets) {
      throw httpError(
        400,
        "Conclua todas as séries de cada exercício antes de finalizar o treino."
      );
    }
  }
}

const consistencyQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
  month: z.coerce.number().int().min(1).max(12).optional()
});

function requireDatabase() {
  if (!env.DATABASE_URL) {
    const error = new Error("Banco de dados não configurado para esta operação.") as Error & {
      statusCode: number;
    };
    error.statusCode = 503;
    throw error;
  }
}

function httpError(statusCode: number, message: string) {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;

  return error;
}

function formatWorkoutDuration(totalSeconds: number) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${String(hours).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}`;
}

function workoutShareMediaItems(body: {
  photoUrl?: string | null;
  videoUrl?: string | null;
  mediaItems?: Array<{ url: string; type: "IMAGE" | "VIDEO"; coverUrl?: string | null }>;
}) {
  const fromItems = (body.mediaItems ?? [])
    .map((item) => ({
      url: item.url,
      type: item.type,
      coverUrl: item.coverUrl?.trim() || (item.type === "IMAGE" ? item.url : null)
    }))
    .filter((item) => item.url);
  if (fromItems.length) return fromItems.slice(0, 10);
  const items: Array<{ url: string; type: "IMAGE" | "VIDEO"; coverUrl: string | null }> = [];
  if (body.photoUrl) items.push({ url: body.photoUrl, type: "IMAGE", coverUrl: body.photoUrl });
  if (body.videoUrl) items.push({ url: body.videoUrl, type: "VIDEO", coverUrl: null });
  return items;
}

function addCycleDate(start: Date, cycle: string) {
  const end = new Date(start);
  if (cycle === "YEARLY") {
    end.setFullYear(end.getFullYear() + 1);
  } else {
    end.setMonth(end.getMonth() + 1);
  }

  return end;
}

function resolveMembershipEndsAt(membership: {
  startsAt: Date;
  endsAt: Date | null;
  plan: { billingCycle: string };
  payments: Array<{ status: string; dueDate: Date; paidAt: Date | null }>;
}) {
  const hasPlaceholderEnd = membership.endsAt ? membership.endsAt.getFullYear() >= 2099 : true;

  if (!hasPlaceholderEnd) {
    return membership.endsAt;
  }

  const latestConfirmedPayment = membership.payments
    .filter((payment) => payment.status === "CONFIRMED")
    .sort((a, b) => b.dueDate.getTime() - a.dueDate.getTime())[0];
  const cycleStart = latestConfirmedPayment?.dueDate ?? latestConfirmedPayment?.paidAt ?? membership.startsAt;

  return addCycleDate(cycleStart, membership.plan.billingCycle);
}

function resolveMembershipStartsAt(membership: {
  startsAt: Date;
  payments: Array<{ status: string; dueDate: Date; paidAt: Date | null }>;
}) {
  const latestConfirmedPayment = membership.payments
    .filter((payment) => payment.status === "CONFIRMED")
    .sort((a, b) => b.dueDate.getTime() - a.dueDate.getTime())[0];

  return latestConfirmedPayment?.paidAt ?? latestConfirmedPayment?.dueDate ?? membership.startsAt;
}

export function verifyEnrollmentGating(status: string, pathname: string) {
  const protectedRoutes = ["/student/workout"];
  const isProtected = protectedRoutes.some((route) => pathname.startsWith(route));

  if (isProtected && status !== "ACTIVE") {
    return {
      allowed: false,
      redirectUrl: "/student/dashboard/checkout?status=blocked",
      jsonResponse: {
        error: "Acesso bloqueado. Matrícula inativa.",
        code: "ENROLLMENT_INACTIVE"
      }
    };
  }

  return { allowed: true };
}

async function getEnrollmentStatus(userId: string) {
  const [user, activeMembership] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { enrollmentStatus: true, studentAccessProfile: true }
    }),
    prisma.membership.findFirst({
      where: {
        userId,
        ...validActiveMembershipWhere()
      },
      select: { id: true }
    })
  ]);

  if (activeMembership) return "ACTIVE";
  // Alunos de assinatura (PLATFORM_FULL) dependem da vigência da membership;
  // o fallback por enrollmentStatus vale só para vínculo de coach, que não
  // tem ciclo de cobrança na plataforma.
  if (user?.studentAccessProfile === "COACH_MANAGED" && user.enrollmentStatus === "ACTIVE") {
    return "ACTIVE";
  }
  return user?.enrollmentStatus === "ACTIVE" ? "PENDING" : user?.enrollmentStatus ?? "PENDING";
}

async function getCurrentStudentMembership(userId: string) {
  const now = new Date();
  const currentMembership = await prisma.membership.findFirst({
    where: {
      userId,
      ...validActiveMembershipWhere(now)
    },
    include: {
      plan: true,
      payments: true
    },
    orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }]
  });

  if (currentMembership) {
    return currentMembership;
  }

  return prisma.membership.findFirst({
    where: {
      userId,
      status: "ACTIVE",
      deletedAt: null
    },
    include: {
      plan: true,
      payments: true
    },
    orderBy: [{ startsAt: "desc" }, { createdAt: "desc" }]
  });
}

async function requireActiveEnrollment(app: FastifyInstance, request: FastifyRequest) {
  const authUser = await requireAuth(app, request);

  if (isAdminStudentPreview(authUser)) {
    return authUser;
  }

  const status = await getEnrollmentStatus(authUser.id);
  const gating = verifyEnrollmentGating(status, request.url);

  if (!gating.allowed) {
    const jsonResponse = gating.jsonResponse ?? {
      error: "Acesso bloqueado. Matrícula inativa.",
      code: "ENROLLMENT_INACTIVE"
    };
    const error = new Error(jsonResponse.error) as Error & { statusCode: number; code: string };
    error.statusCode = 402;
    error.code = jsonResponse.code;
    throw error;
  }

  return authUser;
}

/** Bloqueia cobranças / mutações financeiras no modo preview. */
function assertNotAdminPreview(authUser: AuthTokenPayload) {
  if (isAdminStudentPreview(authUser)) {
    const error = new Error("Ação indisponível no modo preview do administrador.") as Error & {
      statusCode: number;
      code: string;
    };
    error.statusCode = 403;
    error.code = "ADMIN_PREVIEW_READONLY";
    throw error;
  }
}

function mapWorkoutExercise(item: {
  id: string;
  sets: number;
  repsRange: string;
  prescriptionType: "REPETITIONS" | "DURATION" | "DISTANCE" | "INTERVAL" | "ROUNDS" | "HOLD" | "FREE";
  repsMin: number | null;
  repsMax: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  rounds: number | null;
  workSeconds: number | null;
  intensityType: "NONE" | "LOAD" | "RPE" | "RIR" | "PERCENT_1RM" | "HEART_RATE_ZONE" | "PACE" | "SPEED";
  intensityValue: string | null;
  tempo: string | null;
  side: string | null;
  executionNotes: string | null;
  initialLoad: string | null;
  restSeconds: number | null;
  supportMaterialUrl: string | null;
  order: number;
  exercise: {
    id: string;
    title: string | null;
    name: string | null;
    videoUrl: string | null;
    audioUrl: string | null;
    materialUrl: string | null;
    notes: string | null;
    targetMuscles: string[];
    equipmentTags: string[];
    alternatives: Array<{
      id: string;
      title: string | null;
      name: string | null;
      videoUrl: string | null;
      audioUrl: string | null;
      materialUrl: string | null;
    }>;
  };
}, latestWeightUsed = 0, restSeconds = 0) {
  return {
    prescriptionId: item.id,
    id: item.exercise.id,
    title: item.exercise.title ?? item.exercise.name ?? "Exercício",
    videoUrl: item.exercise.videoUrl ?? "",
    audioUrl: item.exercise.audioUrl ?? "",
    materialUrl: item.supportMaterialUrl ?? item.exercise.materialUrl ?? "",
    description: item.exercise.notes ?? "",
    targetMuscles: item.exercise.targetMuscles,
    equipmentTags: item.exercise.equipmentTags,
    sets: item.sets,
    repsRange: item.repsRange,
    prescriptionType: item.prescriptionType,
    repsMin: item.repsMin,
    repsMax: item.repsMax,
    durationSeconds: item.durationSeconds,
    distanceMeters: item.distanceMeters,
    rounds: item.rounds,
    workSeconds: item.workSeconds,
    intensityType: item.intensityType,
    intensityValue: item.intensityValue ?? "",
    tempo: item.tempo ?? "",
    side: item.side ?? "",
    executionNotes: item.executionNotes ?? "",
    initialLoad: item.initialLoad ?? "",
    restSeconds: item.restSeconds ?? restSeconds,
    latestWeightUsed,
    order: item.order,
    alternatives: item.exercise.alternatives.map((alternative) => ({
      id: alternative.id,
      title: alternative.title ?? alternative.name ?? "Alternativa",
      videoUrl: alternative.videoUrl ?? "",
      audioUrl: alternative.audioUrl ?? "",
      materialUrl: alternative.materialUrl ?? ""
    }))
  };
}

export async function getTodayWorkout(
  userId: string,
  dayNumber: number,
  options?: { bypassEnrollment?: boolean }
) {
  if (!options?.bypassEnrollment) {
    const status = await getEnrollmentStatus(userId);
    if (status !== "ACTIVE") {
      return null;
    }
  }

  const workouts = await getPublishedWorkouts(userId, dayNumber, options);

  return workouts[0] ?? null;
}

export async function getPublishedWorkouts(
  userId: string,
  dayNumber: number,
  options?: { bypassEnrollment?: boolean; includeAllGenders?: boolean }
) {
  if (!options?.bypassEnrollment) {
    const status = await getEnrollmentStatus(userId);
    if (status !== "ACTIVE") {
      return [];
    }
  }

  const student = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      studentAccessProfile: true,
      profile: {
        select: {
          gender: true
        }
      }
    }
  });
  const studentGender = student?.profile?.gender ?? null;
  const includeAllGenders = Boolean(options?.includeAllGenders);

  const includePlatformCatalog =
    options?.bypassEnrollment ||
    (await userHasPlanFeature(userId, "fixed_training_programs")) ||
    isCoachManagedAthlete(student ?? { studentAccessProfile: "PLATFORM_FULL" });

  let publishedPrograms: Awaited<
    ReturnType<
      typeof prisma.program.findMany<{ include: { days: true } }>
    >
  > = [];

  if (includePlatformCatalog) {
    publishedPrograms = await prisma.program.findMany({
    where: {
      sourceType: "PLATFORM",
      status: "PUBLISHED",
      isActive: true,
      deletedAt: null,
      modality: {
        isActive: true,
        deletedAt: null
      },
      days: {
        some: {
          workoutBlock: {
            deletedAt: null
          }
        }
      },
      ...(includeAllGenders
        ? {}
        : studentGender
          ? {
              OR: [{ targetGender: "ALL" as const }, { targetGender: studentGender }]
            }
          : {
              targetGender: "ALL"
            }),
      AND: [
        {
          OR: [
            { audienceMode: "ALL_ACTIVE" },
            {
              assignedUsers: {
                some: {
                  userId,
                  status: "ACTIVE"
                }
              }
            }
          ]
        }
      ]
    },
    include: {
      days: true
    },
    orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }, { createdAt: "asc" }]
    });
  }

  if (includePlatformCatalog && !includeAllGenders) {
    publishedPrograms = publishedPrograms.filter((program) =>
      studentMatchesProgramTargetGender(program.targetGender, studentGender)
    );
  }

  const assignedPrograms = await prisma.userProgram.findMany({
    where: {
      userId,
      status: "ACTIVE",
      program: {
        status: "PUBLISHED",
        isActive: true,
        deletedAt: null,
        modality: {
          isActive: true,
          deletedAt: null
        }
      }
    },
    select: {
      program: {
        include: {
          days: true
        }
      }
    }
  });

  for (const { program } of assignedPrograms) {
    if (
      program.days.length > 0 &&
      studentMatchesProgramTargetGender(program.targetGender, studentGender) &&
      !publishedPrograms.some((publishedProgram) => publishedProgram.id === program.id)
    ) {
      publishedPrograms.push(program);
    }
  }

  const orgPrograms = await fetchOrganizationProgramsForAthlete(userId, studentGender);
  publishedPrograms = mergePublishedPrograms(publishedPrograms, orgPrograms) as typeof publishedPrograms;

  if (publishedPrograms.length === 0) {
    return [];
  }

  const [membership, teachers, studentLocation] = await Promise.all([
    getCurrentStudentMembership(userId),
    prisma.user.findMany({
      where: {
        role: "ADMIN",
        status: "ACTIVE"
      },
      select: {
        name: true
      },
      take: 3
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        profile: {
          select: {
            location: {
              select: { name: true }
            }
          }
        }
      }
    })
  ]);

  const allProgramIds = publishedPrograms.map((program) => program.id);

  const programDaysByProgram = await prisma.programDayWorkout.findMany({
    where: {
      programId: {
        in: allProgramIds
      },
      workoutBlock: {
        deletedAt: null
      }
    },
    include: {
      program: {
        include: {
          modality: true
        }
      },
      workoutBlock: {
        include: {
          exercises: {
            where: {
              exercise: {
                deletedAt: null
              }
            },
            include: {
              exercise: {
                include: {
                  alternatives: {
                    where: {
                      deletedAt: null
                    }
                  }
                }
              }
            },
            orderBy: {
              order: "asc"
            }
          }
        }
      }
    },
    orderBy: {
      dayNumber: "asc"
    }
  });

  const allExerciseIds = Array.from(
    new Set(programDaysByProgram.flatMap((day) => day.workoutBlock.exercises.map((exercise) => exercise.exerciseId)))
  );

  const [completedSessionsByProgram, latestProgressByExercise, cycleCompletionGroups] = await Promise.all([
    prisma.workoutSession.findMany({
      where: {
        userId,
        programId: {
          in: allProgramIds
        },
        status: "COMPLETED"
      },
      select: {
        programId: true,
        dayNumber: true,
        finishedAt: true
      }
    }),
    prisma.userProgress.findMany({
      where: {
        userId,
        exerciseId: {
          in: allExerciseIds
        }
      },
      orderBy: {
        completedAt: "desc"
      }
    }),
    prisma.programCycleCompletion.groupBy({
      by: ["programId"],
      where: {
        userId,
        programId: {
          in: allProgramIds
        }
      },
      _count: {
        _all: true
      }
    })
  ]);

  const cycleCountByProgramId = new Map(
    cycleCompletionGroups.map((group) => [group.programId, group._count._all])
  );

  const latestWeightByExercise = new Map<string, number>();

  for (const progress of latestProgressByExercise) {
    if (!latestWeightByExercise.has(progress.exerciseId)) {
      latestWeightByExercise.set(progress.exerciseId, progress.weightUsed);
    }
  }

  const programDaysByProgramId = new Map<string, typeof programDaysByProgram>();

  for (const day of programDaysByProgram) {
    const existing = programDaysByProgramId.get(day.programId);

    if (existing) {
      existing.push(day);
    } else {
      programDaysByProgramId.set(day.programId, [day]);
    }
  }

  const workouts = await Promise.all(
    publishedPrograms.map(async (publishedProgram) => {
      let assignment = await prisma.userProgram.upsert({
        where: {
          userId_programId: {
            userId,
            programId: publishedProgram.id
          }
        },
        create: {
          userId,
          programId: publishedProgram.id,
          currentDay: dayNumber,
          totalWorkouts: publishedProgram.plannedSessions,
          completedWorkouts: 0,
          status: "ACTIVE",
          plannedEndsAt: calculateProgramEndDate(new Date(), {
            years: publishedProgram.durationYears,
            months: publishedProgram.durationMonths,
            weeks: publishedProgram.durationWeeks,
            days: publishedProgram.durationExtraDays
          })
        },
        update: {
          totalWorkouts: publishedProgram.plannedSessions
        },
        include: {
          program: {
            include: {
              days: true,
              modality: true
            }
          }
        }
      });

      if (assignment.status === "CANCELED") {
        return null;
      }

      if (!assignment.plannedEndsAt) {
        assignment = await prisma.userProgram.update({
          where: { id: assignment.id },
          data: {
            plannedEndsAt: calculateProgramEndDate(assignment.startedAt, {
              years: assignment.program.durationYears,
              months: assignment.program.durationMonths,
              weeks: assignment.program.durationWeeks,
              days: assignment.program.durationExtraDays
            })
          },
          include: {
            program: {
              include: {
                days: true,
                modality: true
              }
            }
          }
        });
      }

      if (
        assignment.status === "ACTIVE" &&
        !assignment.program.days.some((day) => day.dayNumber === assignment.currentDay)
      ) {
        assignment = await prisma.userProgram.update({
          where: {
            id: assignment.id
          },
          data: {
            currentDay: dayNumber,
            status: "ACTIVE",
            completedAt: null
          },
          include: {
            program: {
              include: {
                days: true,
                modality: true
              }
            }
          }
        });
      }

      const cycleCompleted = assignment.status === "COMPLETED";
      const metadataPreview = parseProgramMetadata(assignment.program.description);
      const modalityNamePreview = assignment.program.modality?.name ?? metadataPreview.modality;
      let completionCount = cycleCountByProgramId.get(assignment.programId) ?? 0;
      const historicalCompletedSessions = completedSessionsByProgram.filter(
        (session) => session.programId === assignment.programId
      ).length;

      if (completionCount === 0 && (cycleCompleted || historicalCompletedSessions >= assignment.totalWorkouts)) {
        const recorded = await ensureProgramCycleRecorded({
          userId,
          programId: assignment.programId,
          programTitle: assignment.program.title,
          modalityId: assignment.program.modalityId ?? null,
          modalityName: modalityNamePreview,
          completedAt: assignment.completedAt ?? new Date()
        });
        completionCount = recorded.cycleNumber;
        cycleCountByProgramId.set(assignment.programId, completionCount);
      }

      const currentDay = assignment.currentDay;
      const programDays = (programDaysByProgramId.get(assignment.programId) ?? []).filter(
        (day) => day.workoutBlock.exercises.length > 0
      );
      const programDay = programDays.find((day) => day.dayNumber === currentDay) ?? programDays[0] ?? null;

      if (!programDay) {
        return null;
      }

      const mapBlockExercises = (block: typeof programDay.workoutBlock) =>
        filterActiveBlockExercises(block.exercises).map((exercise) =>
          mapWorkoutExercise(exercise, latestWeightByExercise.get(exercise.exerciseId) ?? 0, block.restTime)
        );

      const completedDayNumbers = new Set(
        completedSessionsByProgram
          .filter(
            (session) =>
              session.programId === assignment.programId &&
              Boolean(session.finishedAt) &&
              session.finishedAt! >= assignment.startedAt
          )
          .map((session) => session.dayNumber)
      );
      if (cycleCompleted) {
        for (const day of programDays) {
          completedDayNumbers.add(day.dayNumber);
        }
      }
      const completedWorkoutCount = cycleCompleted
        ? Math.max(assignment.completedWorkouts, assignment.totalWorkouts, completedDayNumbers.size)
        : Math.max(assignment.completedWorkouts, completedDayNumbers.size);
      const metadata = parseProgramMetadata(programDay.program.description);
      const modalityName = programDay.program.modality?.name ?? metadata.modality;
      const sequence = programDays.map((day) => ({
        programId: day.program.id,
        programTitle: day.program.title,
        assignmentId: assignment.id,
        dayNumber: day.dayNumber,
        totalDays: assignment.program.days.length,
        totalWorkouts: assignment.totalWorkouts,
        completedWorkouts: completedWorkoutCount,
        completed: completedDayNumbers.has(day.dayNumber),
        cycleCompleted,
        completionCount,
        block: {
          title: day.workoutBlock.title,
          identifier: day.workoutBlock.identifier,
          focus: day.workoutBlock.focus,
          weeklyFrequency: day.workoutBlock.weeklyFrequency,
          structureType: day.workoutBlock.structureType,
          restTime: day.workoutBlock.restTime,
          protocolRounds: day.workoutBlock.protocolRounds,
          workSeconds: day.workoutBlock.workSeconds,
          timeCapSeconds: day.workoutBlock.timeCapSeconds,
          instructions: day.workoutBlock.instructions,
          exercises: mapBlockExercises(day.workoutBlock)
        }
      }));

      return {
        programId: programDay.program.id,
        programTitle: programDay.program.title,
        sourceType: programDay.program.sourceType,
        assignmentId: assignment.id,
        dayNumber: currentDay,
        totalDays: assignment.program.days.length,
        totalWorkouts: assignment.totalWorkouts,
        cycleCompleted,
        completionCount,
        modality: modalityName,
        modalityImageUrl: programDay.program.modality?.imageUrl ?? null,
        description: metadata.description,
        completedWorkouts: completedWorkoutCount,
        duration: {
          years: assignment.program.durationYears,
          months: assignment.program.durationMonths,
          weeks: assignment.program.durationWeeks,
          days: assignment.program.durationExtraDays,
          estimatedCalendarDays: assignment.program.durationDays,
          plannedSessions: assignment.totalWorkouts,
          completionMode: assignment.program.completionMode,
          scheduleType: assignment.program.scheduleType,
          cycleLengthDays: assignment.program.cycleLengthDays,
          startedAt: assignment.startedAt,
          plannedEndsAt: assignment.plannedEndsAt
        },
        teacherNames: teachers.map((teacher) => teacher.name),
        unitName: studentLocation?.profile?.location?.name ?? "Não informada",
        membershipStartsAt: membership ? resolveMembershipStartsAt(membership) : null,
        membershipEndsAt: membership ? resolveMembershipEndsAt(membership) : null,
        sequence,
        block: {
          title: programDay.workoutBlock.title,
          identifier: programDay.workoutBlock.identifier,
          focus: programDay.workoutBlock.focus,
          weeklyFrequency: programDay.workoutBlock.weeklyFrequency,
          structureType: programDay.workoutBlock.structureType,
          restTime: programDay.workoutBlock.restTime,
          protocolRounds: programDay.workoutBlock.protocolRounds,
          workSeconds: programDay.workoutBlock.workSeconds,
          timeCapSeconds: programDay.workoutBlock.timeCapSeconds,
          instructions: programDay.workoutBlock.instructions,
          exercises: mapBlockExercises(programDay.workoutBlock)
        }
      };
    })
  );

  return workouts.filter((workout): workout is NonNullable<typeof workout> => Boolean(workout));
}

export async function registerStudentRoutes(app: FastifyInstance) {
  app.addHook("preHandler", async (request) => {
    await requirePathRole(app, request, "/student", "USER");
  });

  app.get("/student/entitlements", async (request) => {
    requireDatabase();
    const user = await requireAuth(app, request);
    const featureKeys = await listUserPlanFeatures(user.id);
    return { featureKeys };
  });

  /** Catálogo visual para aluno sem assinatura ativa (primeira experiência). */
  app.get("/student/catalog/modalities", async (request) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const student = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: {
        profile: {
          select: { gender: true }
        }
      }
    });
    const studentGender = student?.profile?.gender ?? null;

    const modalities = await prisma.modality.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        programs: {
          some: {
            status: "PUBLISHED",
            isActive: true,
            deletedAt: null,
            ...(studentGender
              ? {
                  OR: [{ targetGender: "ALL" as const }, { targetGender: studentGender }]
                }
              : {
                  targetGender: "ALL"
                })
          }
        }
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        imageUrl: true
      }
    });

    return {
      modalities: modalities.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        locked: true
      }))
    };
  });

  app.get("/student/workout/programs", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const query = request.query as { includeAllGenders?: string };
    const previewMode = isAdminStudentPreview(authUser);
    const workouts = await getPublishedWorkouts(authUser.id, 1, {
      bypassEnrollment: previewMode,
      includeAllGenders: previewMode && query.includeAllGenders === "true"
    });
    const [favoritedProgramIds, ratedAssignmentIds] = await Promise.all([
      prisma.workoutFavorite.findMany({
        where: {
          userId: authUser.id
        },
        select: {
          programId: true
        }
      }),
      prisma.rating.findMany({
        where: {
          userId: authUser.id,
          targetType: "WORKOUT"
        },
        select: {
          targetId: true
        }
      })
    ]);

    const favoritedSet = new Set(favoritedProgramIds.map((item) => item.programId));
    const ratedSet = new Set(ratedAssignmentIds.map((item) => item.targetId));
    const ratedButNotFavorited = workouts.filter(
      (workout) =>
        workout.assignmentId &&
        ratedSet.has(workout.assignmentId) &&
        !favoritedSet.has(workout.programId)
    );

    if (ratedButNotFavorited.length > 0) {
      await prisma.workoutFavorite.createMany({
        data: ratedButNotFavorited.map((workout) => ({
          userId: authUser.id,
          programId: workout.programId
        })),
        skipDuplicates: true
      });
      ratedButNotFavorited.forEach((workout) => favoritedSet.add(workout.programId));
    }

    return {
      workouts: workouts.map((workout) => ({
        ...workout,
        favoritedByMe: favoritedSet.has(workout.programId),
        ratedByMe: Boolean(workout.assignmentId && ratedSet.has(workout.assignmentId))
      }))
    };
  });

  app.get("/student/workout/favorites", async (request) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const [favoritedProgramIds, ratedAssignmentIds] = await Promise.all([
      prisma.workoutFavorite.findMany({
        where: {
          userId: authUser.id
        },
        select: {
          programId: true
        }
      }),
      prisma.rating.findMany({
        where: {
          userId: authUser.id,
          targetType: "WORKOUT"
        },
        select: {
          targetId: true
        }
      })
    ]);

    const favoritedSet = new Set(favoritedProgramIds.map((item) => item.programId));
    const ratedAssignmentIdsSet = new Set(ratedAssignmentIds.map((item) => item.targetId).filter(Boolean) as string[]);

    if (ratedAssignmentIdsSet.size > 0) {
      const ratedAssignments = await prisma.userProgram.findMany({
        where: {
          id: {
            in: Array.from(ratedAssignmentIdsSet)
          },
          userId: authUser.id
        },
        select: {
          id: true,
          programId: true
        }
      });

      const ratedButNotFavorited = ratedAssignments
        .filter((assignment) => !favoritedSet.has(assignment.programId))
        .map((assignment) => assignment.programId);

      if (ratedButNotFavorited.length > 0) {
        await prisma.workoutFavorite.createMany({
          data: ratedButNotFavorited.map((programId) => ({
            userId: authUser.id,
            programId
          })),
          skipDuplicates: true
        });
        ratedButNotFavorited.forEach((programId) => favoritedSet.add(programId));
      }
    }

    const favorites = await prisma.workoutFavorite.findMany({
      where: {
        userId: authUser.id
      },
      include: {
        program: {
          include: {
            modality: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return {
      favorites: favorites.map((favorite) => ({
        id: favorite.id,
        createdAt: favorite.createdAt,
        program: {
          id: favorite.program.id,
          title: favorite.program.title,
          description: favorite.program.description,
          modality: favorite.program.modality?.name ?? null,
          modalityImageUrl: favorite.program.modality?.imageUrl ?? null,
          totalWorkouts: favorite.program.totalWorkouts
        }
      }))
    };
  });

  app.post("/student/workout/favorites/:programId", async (request, reply) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const { programId } = z.object({ programId: z.string().min(1) }).parse(request.params);
    const existing = await prisma.workoutFavorite.findUnique({
      where: {
        userId_programId: {
          userId: authUser.id,
          programId
        }
      }
    });

    if (existing) {
      await prisma.workoutFavorite.delete({ where: { id: existing.id } });
      return { favorited: false };
    }

    await prisma.workoutFavorite.create({
      data: {
        userId: authUser.id,
        programId
      }
    });

    return reply.code(201).send({ favorited: true });
  });

  app.get("/student/workout/today", async (request, reply) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const workout = await getTodayWorkout(authUser.id, 1, {
      bypassEnrollment: isAdminStudentPreview(authUser)
    });

    if (!workout) {
      return reply.code(404).send({
        message: "Treino de hoje não encontrado."
      });
    }

    return { workout };
  });

  app.post("/student/workout/start-session", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const body = startWorkoutSessionSchema.parse(request.body);

    const assignment = await prisma.userProgram.findFirstOrThrow({
      where: {
        id: body.assignmentId,
        userId: authUser.id,
        status: "ACTIVE",
        program: {
          status: "PUBLISHED",
          isActive: true
        }
      },
      include: {
        program: {
          include: {
            days: true
          }
        }
      }
    });

    if (assignment.program.sourceType === "PLATFORM") {
      const hasPlatformTraining = await userHasPlanFeature(authUser.id, "fixed_training_programs");
      const athlete = await prisma.user.findUnique({
        where: { id: authUser.id },
        select: { studentAccessProfile: true }
      });
      if (isCoachManagedAthlete(athlete ?? { studentAccessProfile: "PLATFORM_FULL" }) && !hasPlatformTraining) {
        throw httpError(403, COACH_MANAGED_CHECKOUT_HINT);
      }
    }

    const requestedDay = body.dayNumber ?? assignment.currentDay;
    if (requestedDay !== assignment.currentDay) {
      throw httpError(400, "Conclua o dia atual antes de iniciar outro treino.");
    }

    const programDay = await prisma.programDayWorkout.findFirstOrThrow({
      where: {
        programId: assignment.programId,
        dayNumber: requestedDay
      },
      orderBy: {
        order: "asc"
      }
    });

    // Sem resume: qualquer IN_PROGRESS anterior é resetado; sempre começa limpo.
    await resetAbandonedSessionsForUser(authUser.id, assignment.id);

    const session = await prisma.workoutSession.create({
      data: {
        userId: authUser.id,
        assignmentId: assignment.id,
        programId: assignment.programId,
        workoutBlockId: programDay.workoutBlockId,
        dayNumber: programDay.dayNumber
      }
    });

    return { session };
  });

  app.post("/student/workout/cancel-session", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const body = cancelWorkoutSessionSchema.parse(request.body);

    const currentSession = await prisma.workoutSession.findFirst({
      where: {
        id: body.sessionId,
        userId: authUser.id,
        status: "IN_PROGRESS"
      }
    });

    if (!currentSession) {
      return { session: null, reset: false };
    }

    await prisma.userProgress.deleteMany({
      where: { sessionId: currentSession.id, userId: authUser.id }
    });

    const session = await prisma.workoutSession.update({
      where: { id: currentSession.id },
      data: {
        status: "CANCELED",
        finishedAt: new Date()
      }
    });

    return { session, reset: true };
  });

  app.post("/student/workout/reset-abandoned", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const resetCount = await resetAbandonedSessionsForUser(authUser.id);
    return { ok: true, resetCount };
  });

  app.post("/student/workout/exercise-progress", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const body = exerciseProgressSchema.parse(request.body);
    const session = await prisma.workoutSession.findFirst({
      where: {
        id: body.sessionId,
        userId: authUser.id,
        status: "IN_PROGRESS"
      },
      include: {
        workoutBlock: {
          include: {
            exercises: {
              select: {
                id: true,
                exerciseId: true
              }
            }
          }
        }
      }
    });

    if (!session) {
      throw httpError(409, "Inicie o treino antes de registrar exercícios concluídos.");
    }

    const workoutExercise = session.workoutBlock?.exercises.find(
      (item) => item.exerciseId === body.exerciseId && (!body.prescriptionId || item.id === body.prescriptionId)
    );

    if (!workoutExercise) {
      throw httpError(400, "Este exercício não pertence ao bloco de treino iniciado.");
    }

    await prisma.userProgress.deleteMany({
      where: {
        userId: authUser.id,
        sessionId: session.id,
        workoutBlockExerciseId: workoutExercise.id
      }
    });

    if (!body.completed) {
      return {
        completed: false,
        progress: []
      };
    }

    const progress = await prisma.$transaction(
      Array.from({ length: body.sets }).map((_, index) =>
        prisma.userProgress.create({
          data: {
            userId: authUser.id,
            exerciseId: body.exerciseId,
            sessionId: session.id,
            workoutBlockExerciseId: workoutExercise.id,
            weightUsed: body.weightUsed,
            repsCompleted: body.repsCompleted,
            durationSeconds: body.durationSeconds,
            distanceMeters: body.distanceMeters,
            roundsCompleted: body.roundsCompleted,
            perceivedExertion: body.perceivedExertion,
            notes: body.notes,
            seriesIndex: index + 1
          }
        })
      )
    );

    return {
      completed: true,
      progress
    };
  });

  app.get("/student/workout/consistency", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const query = consistencyQuerySchema.parse(request.query);
    const now = new Date();
    const year = query.year ?? now.getUTCFullYear();
    const month = query.month ?? now.getUTCMonth() + 1;
    const startsAt = new Date(Date.UTC(year, month - 1, 1));
    const endsAt = new Date(Date.UTC(year, month, 1));
    const historyStartsAt = new Date(Date.UTC(year - 1, month - 1, 1));

    const [sessions, historySessions, outdoorHistory, userPrograms] = await Promise.all([
      prisma.workoutSession.findMany({
        where: {
          userId: authUser.id,
          status: "COMPLETED",
          finishedAt: {
            gte: startsAt,
            lt: endsAt
          }
        },
        orderBy: {
          finishedAt: "asc"
        }
      }),
      prisma.workoutSession.findMany({
        where: {
          userId: authUser.id,
          status: "COMPLETED",
          finishedAt: {
            gte: historyStartsAt,
            lt: endsAt
          }
        },
        select: {
          finishedAt: true,
          durationSeconds: true
        },
        orderBy: {
          finishedAt: "asc"
        }
      }),
      prisma.outdoorActivity.findMany({
        where: {
          userId: authUser.id,
          status: "COMPLETED",
          finishedAt: {
            gte: historyStartsAt,
            lt: endsAt
          }
        },
        select: {
          sport: true,
          finishedAt: true,
          distanceMeters: true,
          elapsedSeconds: true,
          calories: true
        },
        orderBy: {
          finishedAt: "asc"
        }
      }),
      prisma.userProgram.findMany({
        where: {
          userId: authUser.id,
          status: {
            in: ["ACTIVE", "COMPLETED"]
          },
          program: {
            days: {
              some: {}
            }
          }
        },
        include: {
          program: {
            include: {
              days: true
            }
          }
        }
      })
    ]);

    const isoDay = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);
    const dayKinds = new Map<string, Set<"WORKOUT" | "RUN" | "WALK" | "RIDE">>();
    function markDay(date: string | null, kind: "WORKOUT" | "RUN" | "WALK" | "RIDE") {
      if (!date) return;
      const set = dayKinds.get(date) ?? new Set();
      set.add(kind);
      dayKinds.set(date, set);
    }

    const completedDateSet = new Set<string>();
    sessions.forEach((session) => {
      const day = isoDay(session.finishedAt);
      if (day) {
        completedDateSet.add(day);
        markDay(day, "WORKOUT");
      }
    });
    const historyDateSet = new Set<string>();
    historySessions.forEach((session) => {
      const day = isoDay(session.finishedAt);
      if (day) {
        historyDateSet.add(day);
        markDay(day, "WORKOUT");
      }
    });
    outdoorHistory.forEach((activity) => {
      const day = isoDay(activity.finishedAt);
      if (!day) return;
      historyDateSet.add(day);
      if (activity.finishedAt && activity.finishedAt >= startsAt && activity.finishedAt < endsAt) {
        completedDateSet.add(day);
      }
      markDay(day, activity.sport);
    });

    const totalWorkoutDays = userPrograms.reduce((total, assignment) => total + assignment.totalWorkouts, 0);
    const completedWorkoutCount = userPrograms.reduce(
      (total, assignment) => total + Math.min(assignment.completedWorkouts, assignment.totalWorkouts),
      0
    );

    const sportTotals = {
      WORKOUT: { count: historySessions.length, km: 0, minutes: 0, calories: 0 },
      RUN: { count: 0, km: 0, minutes: 0, calories: 0 },
      WALK: { count: 0, km: 0, minutes: 0, calories: 0 },
      RIDE: { count: 0, km: 0, minutes: 0, calories: 0 }
    };
    historySessions.forEach((session) => {
      sportTotals.WORKOUT.minutes += Math.round((session.durationSeconds ?? 0) / 60);
    });
    outdoorHistory.forEach((activity) => {
      const bucket = sportTotals[activity.sport];
      bucket.count += 1;
      bucket.km += activity.distanceMeters / 1000;
      bucket.minutes += Math.round(activity.elapsedSeconds / 60);
      bucket.calories += activity.calories;
    });

    const weekMap = new Map<string, { workouts: number; outdoorKm: number; minutes: number }>();
    function weekStart(iso: string) {
      const date = new Date(`${iso}T00:00:00.000Z`);
      const weekday = date.getUTCDay();
      date.setUTCDate(date.getUTCDate() - weekday);
      return date.toISOString().slice(0, 10);
    }
    historySessions.forEach((session) => {
      const day = isoDay(session.finishedAt);
      if (!day) return;
      const key = weekStart(day);
      const row = weekMap.get(key) ?? { workouts: 0, outdoorKm: 0, minutes: 0 };
      row.workouts += 1;
      row.minutes += Math.round((session.durationSeconds ?? 0) / 60);
      weekMap.set(key, row);
    });
    outdoorHistory.forEach((activity) => {
      const day = isoDay(activity.finishedAt);
      if (!day) return;
      const key = weekStart(day);
      const row = weekMap.get(key) ?? { workouts: 0, outdoorKm: 0, minutes: 0 };
      row.outdoorKm += activity.distanceMeters / 1000;
      row.minutes += Math.round(activity.elapsedSeconds / 60);
      weekMap.set(key, row);
    });

    return {
      year,
      month,
      completedWorkoutCount,
      totalWorkoutDays,
      completedDates: Array.from(completedDateSet).sort(),
      historyDates: Array.from(historyDateSet).sort(),
      dayKinds: Object.fromEntries(
        [...dayKinds.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, kinds]) => [date, [...kinds]])
      ),
      sportTotals: {
        WORKOUT: sportTotals.WORKOUT,
        RUN: { ...sportTotals.RUN, km: Number(sportTotals.RUN.km.toFixed(2)) },
        WALK: { ...sportTotals.WALK, km: Number(sportTotals.WALK.km.toFixed(2)) },
        RIDE: { ...sportTotals.RIDE, km: Number(sportTotals.RIDE.km.toFixed(2)) }
      },
      weeklyVolume: [...weekMap.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-12)
        .map(([weekStartDate, row]) => ({
          weekStart: weekStartDate,
          workouts: row.workouts,
          outdoorKm: Number(row.outdoorKm.toFixed(2)),
          minutes: row.minutes
        })),
      sessions: sessions.map((session) => ({
        id: session.id,
        dayNumber: session.dayNumber,
        startedAt: session.startedAt,
        finishedAt: session.finishedAt,
        durationSeconds: session.durationSeconds
      }))
    };
  });

  app.post("/student/workout/substitute", async (request) => {
    requireDatabase();
    await requireActiveEnrollment(app, request);
    const body = substituteSchema.parse(request.body);

    const current = await prisma.exercise.findUniqueOrThrow({
      where: { id: body.exerciseId, deletedAt: null },
      include: {
        alternatives: true
      }
    });

    const directAlternatives = current.alternatives;
    const tagAlternatives =
      directAlternatives.length > 0
        ? []
        : await prisma.exercise.findMany({
            where: {
              id: {
                not: current.id
              },
              workoutDayId: null,
              deletedAt: null,
              targetMuscles: {
                hasSome: current.targetMuscles
              },
              NOT: current.equipmentTags.map((tag) => ({
                equipmentTags: {
                  has: tag
                }
              }))
            },
            take: 8
          });

    return {
      alternatives: [...directAlternatives, ...tagAlternatives].map((exercise) => ({
        id: exercise.id,
        title: exercise.title ?? exercise.name ?? "Alternativa",
        videoUrl: exercise.videoUrl ?? "",
        audioUrl: exercise.audioUrl ?? "",
        materialUrl: exercise.materialUrl ?? "",
        targetMuscles: exercise.targetMuscles,
        equipmentTags: exercise.equipmentTags
      }))
    };
  });

  app.post("/student/workout/complete-day", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const body = completeWorkoutSchema.parse(request.body);

    const assignment = await prisma.userProgram.findFirstOrThrow({
      where: {
        id: body.assignmentId,
        userId: authUser.id,
        status: "ACTIVE",
        program: {
          status: "PUBLISHED",
          isActive: true
        }
      },
      include: {
        program: {
          include: {
            days: true,
            modality: true
          }
        }
      }
    });

    const session = await prisma.workoutSession.findFirst({
      where: {
        id: body.sessionId,
        userId: authUser.id,
        assignmentId: assignment.id,
        status: "IN_PROGRESS"
      },
      include: {
        workoutBlock: {
          select: {
            title: true,
            structureType: true,
            _count: { select: { exercises: true } }
          }
        }
      }
    });

    if (!session) {
      throw httpError(409, "Nenhum treino em andamento para concluir.");
    }

    if (session.dayNumber !== assignment.currentDay) {
      throw httpError(400, "Esta sessão não corresponde ao dia atual do programa.");
    }

    await assertSessionProgressComplete(session.id, session.workoutBlockId);

    if (body.publish) {
      await assertModuleEnabled("module_social_publicar", "Publicações desativadas.");
    }

    const finishedAt = new Date();
    const completedDayNumber = session.dayNumber;
    const programDays = [...assignment.program.days].sort(
      (first, second) => first.dayNumber - second.dayNumber || first.order - second.order
    );
    const totalDays = programDays.length;
    const currentIndex = Math.max(
      0,
      programDays.findIndex((day) => day.dayNumber === completedDayNumber)
    );
    const nextDayNumber =
      totalDays > 0
        ? programDays[(currentIndex + 1) % totalDays]?.dayNumber ?? completedDayNumber
        : completedDayNumber;
    const countCanExceedTarget =
      assignment.program.completionMode === "BY_DATE" || assignment.program.completionMode === "MANUAL";
    const completedWorkouts = countCanExceedTarget
      ? assignment.completedWorkouts + 1
      : Math.min(assignment.completedWorkouts + 1, assignment.totalWorkouts);
    const isLastWorkout = isProgramComplete({
      completionMode: assignment.program.completionMode,
      completedSessions: completedWorkouts,
      plannedSessions: assignment.totalWorkouts,
      plannedEndsAt: assignment.plannedEndsAt,
      now: finishedAt
    });

    const durationSeconds = Math.max(
      1,
      Math.round((finishedAt.getTime() - session.startedAt.getTime()) / 1000)
    );
    const exerciseCount = Math.max(0, body.exerciseCount ?? session.workoutBlock?._count.exercises ?? 0);
    const programTitle = assignment.program.title;
    const blockTitle = session.workoutBlock?.title || programTitle;
    const caption =
      body.caption?.trim() ||
      `Concluí ${blockTitle} (${programTitle}) em ${formatWorkoutDuration(durationSeconds)} · ${exerciseCount} exercício${
        exerciseCount === 1 ? "" : "s"
      }`;
    const mediaItems = workoutShareMediaItems(body);
    const first = mediaItems[0] ?? null;
    const workoutSnapshot = {
      programTitle,
      blockTitle,
      dayNumber: completedDayNumber,
      exerciseCount,
      durationSeconds,
      structureType: session.workoutBlock?.structureType ?? null
    };

    const { updatedAssignment, completedSession, post } = await prisma.$transaction(async (tx) => {
      const updatedAssignment = await tx.userProgram.update({
        where: { id: assignment.id },
        data: {
          currentDay: isLastWorkout ? completedDayNumber : nextDayNumber,
          completedWorkouts,
          status: isLastWorkout ? "COMPLETED" : "ACTIVE",
          completedAt: isLastWorkout ? finishedAt : null
        }
      });
      const completedSession = await tx.workoutSession.update({
        where: { id: session.id },
        data: {
          status: "COMPLETED",
          finishedAt,
          durationSeconds
        }
      });
      if (!body.publish) {
        return { updatedAssignment, completedSession, post: null as { id: string } | null };
      }
      const created = await tx.socialPost.create({
        data: {
          authorId: authUser.id,
          kind: "WORKOUT",
          body: caption,
          mediaUrl: first?.url ?? null,
          mediaType: first?.type ?? null,
          mediaItems: mediaItems.length ? mediaItems : undefined,
          workoutSessionId: completedSession.id,
          workout: workoutSnapshot
        },
        select: { id: true }
      });
      return { updatedAssignment, completedSession, post: created };
    });

    try {
      const today = new Date(
        Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())
      );
      await prisma.attendanceRecord.upsert({
        where: {
          userId_date: {
            userId: authUser.id,
            date: today
          }
        },
        create: {
          userId: authUser.id,
          date: today
        },
        update: {}
      });
    } catch (attendanceError) {
      request.log.warn({ err: attendanceError }, "Falha ao registrar presença após concluir treino.");
    }

    if (isLastWorkout) {
      const metadata = parseProgramMetadata(assignment.program.description);
      try {
        await recordProgramCycleCompletion({
          userId: authUser.id,
          programId: assignment.programId,
          programTitle: assignment.program.title,
          modalityId: assignment.program.modalityId ?? null,
          modalityName: assignment.program.modality?.name ?? metadata.modality,
          completedAt: finishedAt
        });
      } catch (completionError) {
        request.log.warn({ err: completionError }, "Falha ao registrar selo de conclusão do programa.");
      }
    }

    return {
      assignment: updatedAssignment,
      session: completedSession,
      completed: isLastWorkout,
      nextDayNumber: isLastWorkout ? null : nextDayNumber,
      post
    };
  });

  app.post("/student/workout/repeat", async (request) => {
    requireDatabase();
    const authUser = await requireActiveEnrollment(app, request);
    const body = repeatWorkoutSchema.parse(request.body);

    const assignment = await prisma.userProgram.findFirstOrThrow({
      where: {
        id: body.assignmentId,
        userId: authUser.id,
        status: "COMPLETED",
        program: {
          status: "PUBLISHED",
          isActive: true
        }
      },
      include: {
        program: {
          include: {
            days: true
          }
        }
      }
    });

    const startedAt = new Date();
    const firstDay =
      [...assignment.program.days].sort((first, second) => first.dayNumber - second.dayNumber)[0]?.dayNumber ?? 1;

    const updated = await prisma.userProgram.update({
      where: { id: assignment.id },
      data: {
        status: "ACTIVE",
        currentDay: firstDay,
        completedWorkouts: 0,
        completedAt: null,
        startedAt,
        plannedEndsAt: calculateProgramEndDate(startedAt, {
          years: assignment.program.durationYears,
          months: assignment.program.durationMonths,
          weeks: assignment.program.durationWeeks,
          days: assignment.program.durationExtraDays
        })
      }
    });

    return {
      assignment: updated,
      repeated: true
    };
  });

  const studentPaymentCardSchema = z.object({
    brand: z.string().optional(),
    lastFour: z.string().length(4),
    holderName: z.string().optional(),
    isDefault: z.boolean().default(false)
  });

  const studentRatingSchema = z.object({
    score: z.number().int().min(1).max(5),
    comment: z.string().max(500).optional(),
    targetType: z.string().min(1).default("WORKOUT"),
    targetId: z.string().optional(),
    productId: z.string().optional()
  });

  app.get("/student/payment-cards", async (request) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const paymentCards = await prisma.paymentCard.findMany({
      where: { userId: authUser.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }]
    });

    return { paymentCards };
  });

  app.post("/student/payment-cards", async (request, reply) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    assertNotAdminPreview(authUser);
    const body = studentPaymentCardSchema.parse(request.body);
    if (body.isDefault) {
      await prisma.paymentCard.updateMany({
        where: { userId: authUser.id },
        data: { isDefault: false }
      });
    }
    const paymentCard = await prisma.paymentCard.create({
      data: { ...body, userId: authUser.id }
    });

    return reply.code(201).send({ paymentCard });
  });

  app.delete("/student/payment-cards/:id", async (request) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    assertNotAdminPreview(authUser);
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    await prisma.paymentCard.deleteMany({ where: { id, userId: authUser.id } });

    return { ok: true };
  });

  app.post("/student/ratings", async (request, reply) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const body = studentRatingSchema.parse(request.body);
    const rating = await prisma.rating.create({
      data: {
        userId: authUser.id,
        score: body.score,
        comment: body.comment,
        targetType: body.targetType,
        targetId: body.targetId,
        productId: body.productId || null
      }
    });

    return reply.code(201).send({ rating });
  });

  const studentPurchaseSchema = z.object({
    productId: z.string().min(1),
    billingType: z.enum(["BOLETO", "CREDIT_CARD", "PIX", "UNDEFINED"]).default("UNDEFINED"),
    fulfillmentMethod: z.enum(["PICKUP", "DELIVERY"]).optional(),
    destination: z
      .object({
        postalCode: z.string().trim().optional(),
        street: z.string().trim().max(200).optional(),
        number: z.string().trim().max(40).optional(),
        complement: z.string().trim().max(120).optional(),
        neighborhood: z.string().trim().max(120).optional(),
        city: z.string().trim().max(120).optional(),
        state: z.string().trim().max(2).optional()
      })
      .optional(),
    shippingServiceId: z.string().trim().max(80).nullable().optional(),
    shippingServiceName: z.string().trim().max(120).nullable().optional(),
    shippingCarrier: z.string().trim().max(120).nullable().optional()
  });

  const studentPurchaseCheckoutSchema = z.object({
    billingType: z.enum(["BOLETO", "CREDIT_CARD", "PIX", "UNDEFINED"]).default("PIX"),
    cpfCnpj: z.string().trim().optional()
  });

  const storeCardPaymentSchema = z.object({
    holderName: z.string().trim().min(3, "Informe o nome impresso no cartão."),
    number: z.string().trim().min(13, "Informe o número do cartão."),
    expiryMonth: z.string().trim().min(2).max(2),
    expiryYear: z.string().trim().min(2).max(4),
    ccv: z.string().trim().min(3).max(4),
    holderEmail: z.string().trim().pipe(z.email("Informe um e-mail válido.")),
    holderCpfCnpj: z
      .string()
      .trim()
      .min(11, "Informe o CPF do titular.")
      .refine((value) => isValidCpf(value), "Informe um CPF valido."),
    holderPostalCode: z.string().trim().min(8, "Informe o CEP."),
    holderAddressNumber: z.string().trim().min(1, "Informe o número do endereço."),
    holderPhone: z.string().trim().min(8, "Informe o telefone do titular."),
    installmentCount: z.coerce.number().int().min(1).max(12).optional()
  });

  app.get("/student/products", async (request) => {
    requireDatabase();
    await assertModuleEnabled("module_products");
    const authUser = await requireAuth(app, request);
    const [products, openPurchases, favoritedProductIds, ratedProductIds] = await Promise.all([
      prisma.product.findMany({
        where: {
          isActive: true,
          deletedAt: null
        },
        include: {
          _count: {
            select: { purchases: true, favorites: true, ratings: true }
          }
        },
        orderBy: {
          createdAt: "desc"
        }
      }),
      prisma.purchase.findMany({
        where: {
          userId: authUser.id,
          deletedAt: null,
          status: { in: ["PENDING", "CONFIRMED", "READY", "DELIVERED"] }
        },
        select: {
          productId: true,
          status: true
        }
      }),
      prisma.favorite.findMany({
        where: {
          userId: authUser.id,
          deletedAt: null
        },
        select: {
          productId: true
        }
      }),
      prisma.rating.findMany({
        where: {
          userId: authUser.id,
          targetType: "PRODUCT",
          productId: { not: null },
          deletedAt: null
        },
        select: {
          productId: true
        }
      })
    ]);

    return {
      products: products.map((product) => {
        const blocking = blockingPurchaseStatusesForProduct(product.kind);
        const purchasedByMe = openPurchases.some(
          (item) => item.productId === product.id && blocking.includes(item.status)
        );
        return {
          ...product,
          purchasedByMe,
          favoritedByMe: favoritedProductIds.some((item) => item.productId === product.id),
          ratedByMe: ratedProductIds.some((item) => item.productId === product.id),
          outOfStock: product.stock != null && product.stock <= 0
        };
      })
    };
  });

  app.get("/student/favorites", async (request) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const favorites = await prisma.favorite.findMany({
      where: {
        userId: authUser.id
      },
      include: {
        product: true
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return { favorites };
  });

  app.post("/student/favorites/:productId", async (request, reply) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const { productId } = z.object({ productId: z.string().min(1) }).parse(request.params);
    const existing = await prisma.favorite.findFirst({
      where: {
        userId: authUser.id,
        productId
      }
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
      return { favorited: false };
    }

    await prisma.favorite.create({
      data: {
        userId: authUser.id,
        productId
      }
    });

    return reply.code(201).send({ favorited: true });
  });

  app.get("/student/ratings", async (request) => {
    requireDatabase();
    const authUser = await requireAuth(app, request);
    const ratings = await prisma.rating.findMany({
      where: {
        userId: authUser.id,
        targetType: "PRODUCT",
        productId: { not: null }
      },
      include: {
        product: true
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 50
    });

    return { ratings };
  });

  app.post("/student/purchases", async (request, reply) => {
    requireDatabase();
    await assertModuleEnabled("module_purchases");
    const authUser = await requireAuth(app, request);
    assertNotAdminPreview(authUser);
    const body = studentPurchaseSchema.parse(request.body);
    const product = await prisma.product.findFirstOrThrow({
      where: {
        id: body.productId,
        isActive: true,
        deletedAt: null
      }
    });

    if (product.stock != null && product.stock <= 0) {
      const error = new Error("Produto sem estoque no momento.") as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const blockingStatuses = blockingPurchaseStatusesForProduct(product.kind);
    const existingOpen = await prisma.purchase.findFirst({
      where: {
        userId: authUser.id,
        productId: product.id,
        deletedAt: null,
        status: { in: blockingStatuses }
      },
      select: { id: true }
    });
    if (existingOpen) {
      const error = new Error(
        product.kind === "DIGITAL"
          ? "Você já possui este produto digital."
          : "Você já tem um pedido em andamento para este produto."
      ) as Error & { statusCode: number };
      error.statusCode = 409;
      throw error;
    }

    const shippingQuote = await quoteShipping({
      items: [productToShippingInput(product, 1)],
      fulfillmentMethod: body.fulfillmentMethod ?? null,
      destination: body.destination ?? null,
      selectedServiceId: body.shippingServiceId ?? null
    });
    const shippingLine = shippingQuote.itemLines[0];
    const amountInCents = product.priceInCents + shippingQuote.shippingInCents;
    const formattedAddress = formatShippingAddress(body.destination ?? {});

    if (shippingQuote.shippingMethod === "DELIVERY") {
      if (!body.destination?.postalCode || !body.destination?.street || !body.destination?.number) {
        const error = new Error("Informe CEP, rua e número para entrega.") as Error & { statusCode: number };
        error.statusCode = 400;
        throw error;
      }
    }

    const purchase = await prisma.purchase.create({
      data: {
        userId: authUser.id,
        productId: product.id,
        amountInCents,
        quantity: 1,
        status: "PENDING",
        shippingInCents: shippingQuote.shippingInCents,
        shippingMethod: shippingQuote.shippingMethod,
        shippingAddress: shippingQuote.shippingMethod === "DELIVERY" ? formattedAddress : null,
        destinationPostalCode: body.destination?.postalCode ?? null,
        destinationStreet: body.destination?.street ?? null,
        destinationNumber: body.destination?.number ?? null,
        destinationComplement: body.destination?.complement ?? null,
        destinationNeighborhood: body.destination?.neighborhood ?? null,
        destinationCity: body.destination?.city ?? null,
        destinationState: body.destination?.state ?? null,
        shippingCarrier: body.shippingCarrier ?? shippingLine?.carrier ?? null,
        shippingServiceId: body.shippingServiceId ?? shippingLine?.serviceId ?? null,
        shippingServiceName: body.shippingServiceName ?? shippingLine?.serviceName ?? null,
        shippingQuoteSource: shippingQuote.quoteSource,
        paymentMethod: body.billingType === "UNDEFINED" ? null : body.billingType
      },
      include: {
        product: true
      }
    });

    const amountError = getAsaasCheckoutAmountError(purchase.amountInCents);
    if (amountError) {
      await prisma.purchase.delete({ where: { id: purchase.id } });
      const error = new Error(amountError) as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const cpfResolution = await resolveStorePixCpf(authUser.id, body.billingType);
    const checkoutResult = await finalizeNativePurchaseCheckout({
      purchase,
      userId: authUser.id,
      billingType: body.billingType,
      cpfCnpj: "error" in cpfResolution ? null : cpfResolution.cpfCnpj
    });

    return reply.code(201).send(checkoutResult);
  });

  app.post("/student/purchases/:id/checkout", async (request, reply) => {
    requireDatabase();
    await assertModuleEnabled("module_purchases");
    const authUser = await requireAuth(app, request);
    assertNotAdminPreview(authUser);
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = studentPurchaseCheckoutSchema.parse(request.body ?? {});

    const purchase = await prisma.purchase.findFirst({
      where: {
        id,
        userId: authUser.id,
        deletedAt: null
      },
      include: { product: true }
    });

    if (!purchase) {
      const error = new Error("Pedido não encontrado.") as Error & { statusCode: number };
      error.statusCode = 404;
      throw error;
    }

    if (PURCHASE_PAID_STATUSES.includes(purchase.status)) {
      return { purchase, alreadyPaid: true };
    }

    if (purchase.status !== "PENDING") {
      const error = new Error("Este pedido não pode mais ser pago.") as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const amountError = getAsaasCheckoutAmountError(purchase.amountInCents);
    if (amountError) {
      const error = new Error(amountError) as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const cpfResolution = await resolveStorePixCpf(authUser.id, body.billingType, body.cpfCnpj);
    if ("error" in cpfResolution && cpfResolution.error) {
      const error = new Error(cpfResolution.error) as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    return finalizeNativePurchaseCheckout({
      purchase,
      userId: authUser.id,
      billingType: body.billingType,
      cpfCnpj: cpfResolution.cpfCnpj
    });
  });

  app.post("/student/purchases/:id/payment/session", async (request, reply) => {
    requireDatabase();
    await assertModuleEnabled("module_purchases");
    const authUser = await requireAuth(app, request);
    assertNotAdminPreview(authUser);
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = studentPurchaseCheckoutSchema.parse(request.body ?? {});

    const purchase = await prisma.purchase.findFirst({
      where: {
        id,
        userId: authUser.id,
        deletedAt: null
      },
      include: { product: true }
    });

    if (!purchase) {
      const error = new Error("Pedido não encontrado.") as Error & { statusCode: number };
      error.statusCode = 404;
      throw error;
    }

    if (PURCHASE_PAID_STATUSES.includes(purchase.status)) {
      return buildStorePurchaseCheckoutResponse({ purchase, alreadyPaid: true });
    }

    if (purchase.status !== "PENDING") {
      const error = new Error("Este pedido não pode mais ser pago.") as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const amountError = getAsaasCheckoutAmountError(purchase.amountInCents);
    if (amountError) {
      const error = new Error(amountError) as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const cpfResolution = await resolveStorePixCpf(authUser.id, body.billingType, body.cpfCnpj);
    if ("error" in cpfResolution && cpfResolution.error) {
      const error = new Error(cpfResolution.error) as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    return finalizeNativePurchaseCheckout({
      purchase,
      userId: authUser.id,
      billingType: body.billingType,
      cpfCnpj: cpfResolution.cpfCnpj
    });
  });

  app.get("/student/purchases/:id/payment/status", async (request) => {
    requireDatabase();
    await assertModuleEnabled("module_purchases");
    const authUser = await requireAuth(app, request);
    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);

    let purchase = await prisma.purchase.findFirst({
      where: { id, userId: authUser.id, deletedAt: null },
      include: { product: true }
    });

    if (!purchase) {
      const error = new Error("Pedido não encontrado.") as Error & { statusCode: number };
      error.statusCode = 404;
      throw error;
    }

    if (purchase.status === "PENDING") {
      try {
        const synced = await syncPurchasePaymentFromAsaas(purchase);
        if (synced) purchase = synced.purchase;
      } catch (error) {
        request.log.warn({ err: error, purchaseId: purchase.id }, "Asaas purchase status sync failed");
      }
    }

    return {
      purchase,
      alreadyPaid: PURCHASE_PAID_STATUSES.includes(purchase.status),
      syncedFromAsaas: PURCHASE_PAID_STATUSES.includes(purchase.status)
    };
  });

  app.post("/student/purchases/:id/payment/card", async (request, reply) => {
    requireDatabase();
    await assertModuleEnabled("module_purchases");
    const authUser = await requireAuth(app, request);
    assertNotAdminPreview(authUser);

    const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
    const body = storeCardPaymentSchema.parse(request.body);

    const purchase = await prisma.purchase.findFirst({
      where: { id, userId: authUser.id, deletedAt: null, status: "PENDING" },
      include: { product: true }
    });

    if (!purchase) {
      const error = new Error("Pedido não encontrado.") as Error & { statusCode: number };
      error.statusCode = 404;
      throw error;
    }

    if (PURCHASE_PAID_STATUSES.includes(purchase.status)) {
      return buildStorePurchaseCheckoutResponse({ purchase, alreadyPaid: true });
    }

    const installmentResolution = resolveStoreCardInstallment({
      installmentCount: body.installmentCount,
      amountInCents: purchase.amountInCents
    });
    if (!installmentResolution.ok) {
      const error = new Error(installmentResolution.error) as Error & { statusCode: number };
      error.statusCode = 400;
      throw error;
    }

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: authUser.id },
      include: { profile: true }
    });

    const cardResult = await payNativePurchaseWithCard({
      purchase,
      user,
      creditCard: {
        holderName: body.holderName,
        number: body.number,
        expiryMonth: body.expiryMonth,
        expiryYear: body.expiryYear,
        ccv: body.ccv
      },
      creditCardHolderInfo: {
        name: body.holderName,
        email: body.holderEmail,
        cpfCnpj: body.holderCpfCnpj,
        postalCode: body.holderPostalCode,
        addressNumber: body.holderAddressNumber,
        phone: body.holderPhone
      },
      remoteIp: request.ip,
      installmentCount: installmentResolution.installmentCount
    });

    return buildStorePurchaseCheckoutResponse({
      purchase: cardResult.purchase,
      alreadyPaid: PURCHASE_PAID_STATUSES.includes(cardResult.purchase.status),
      paymentProviderError: cardResult.providerError
    });
  });

  app.get("/student/purchases", async (request) => {
    requireDatabase();
    await assertModuleEnabled("module_purchases");
    const authUser = await requireAuth(app, request);
    const purchases = await prisma.purchase.findMany({
      where: {
        userId: authUser.id,
        deletedAt: null
      },
      include: {
        product: true
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 50
    });

    return { purchases };
  });

  app.get("/student/locations", async (request) => {
    requireDatabase();
    await requireAuth(app, request);
    const locations = await prisma.location.findMany({
      where: {
        isActive: true,
        deletedAt: null
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
    });

    return { locations };
  });

  attachCoachRoutes(app, "/student/coach");
}
