import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuth } from "../auth.js";
import { prisma } from "../prisma.js";
import { assertModuleEnabled, isModuleEnabled } from "./commerce.utils.js";
import { loadCoachContext } from "./coach/context.js";
import { llmStatus, transcribeAudio, whisperConfigured } from "./coach/llm.js";
import { runCoachAgent } from "./coach/agent/loop.js";
import { isAdminStudentPreview } from "../auth.js";
import { validActiveMembershipWhere } from "./membership.utils.js";

async function requireCoachAccess(user: { id: string }) {
  if (isAdminStudentPreview(user as never)) return;
  const [dbUser, activeMembership] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { enrollmentStatus: true, studentAccessProfile: true }
    }),
    prisma.membership.findFirst({
      where: { userId: user.id, ...validActiveMembershipWhere() },
      select: { id: true }
    })
  ]);
  const allowed =
    Boolean(activeMembership) ||
    (dbUser?.studentAccessProfile === "COACH_MANAGED" && dbUser.enrollmentStatus === "ACTIVE");
  if (!allowed) {
    const error = new Error("Acesso bloqueado. Matrícula inativa.") as Error & { statusCode: number; code: string };
    error.statusCode = 402;
    error.code = "ENROLLMENT_INACTIVE";
    throw error;
  }
}

const coachWeatherSchema = z
  .object({
    tempC: z.number(),
    label: z.string().optional(),
    code: z.number().optional()
  })
  .optional();

const chatBodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(4000)
      })
    )
    .min(1)
    .max(40),
  weather: coachWeatherSchema
});

/**
 * Attach Coach IA under one prefix. Called from student.routes and user.routes
 * so a failed extra plugin cannot leave POST /student/coach/chat unregistered.
 */
export function attachCoachRoutes(app: FastifyInstance, prefix: string) {
  app.get(`${prefix}/status`, async (request) => {
    await requireAuth(app, request);
    const enabled = await isModuleEnabled("module_ai");
    const status = llmStatus();
    return { enabled, llm: enabled && status.llm, voice: enabled && status.voice, agent: true };
  });

  app.get(`${prefix}/runs`, async (request) => {
    const authUser = await requireAuth(app, request);
    await assertModuleEnabled("module_ai", "Coach IA desativado.");
    try {
      const store = prisma as unknown as {
        coachAgentRun?: {
          findMany: (args: object) => Promise<unknown[]>;
        };
      };
      const rows =
        (await store.coachAgentRun?.findMany({
          where: { userId: authUser.id },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            agentKind: true,
            pattern: true,
            iterations: true,
            toolCalls: true,
            blocked: true,
            blockReason: true,
            replyPreview: true,
            createdAt: true
          }
        })) ?? [];
      return { runs: rows };
    } catch {
      return { runs: [] };
    }
  });

  app.post(`${prefix}/chat`, { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (request, reply) => {
    const authUser = await requireAuth(app, request);
    await requireCoachAccess(authUser);
    await assertModuleEnabled("module_ai", "Coach IA desativado.");
    const body = chatBodySchema.parse(request.body);
    const ctx = await loadCoachContext(authUser.id, { weather: body.weather ?? null });
    const result = await runCoachAgent(ctx, body.messages, { userId: authUser.id });
    let savedPlanId: string | undefined;
    if (result.plan) {
      const saved = await prisma.aiWorkoutPlan.create({
        data: {
          userId: authUser.id,
          objective: ctx.objective,
          level: ctx.level,
          daysPerWeek: ctx.daysPerWeek,
          focus: ctx.focus,
          plan: result.plan
        }
      });
      savedPlanId = saved.id;
    }

    const llm = llmStatus();
    return reply.send({
      reply: result.reply,
      source: result.source,
      plan: result.plan ?? null,
      diet: result.diet ?? null,
      savedPlanId: savedPlanId ?? null,
      biotype: ctx.biotype,
      streakDays: ctx.streakDays,
      agent: result.agent ?? null
    });
  });

  app.post(`${prefix}/transcribe`, { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request, reply) => {
    const authUser = await requireAuth(app, request);
    await requireCoachAccess(authUser);
    await assertModuleEnabled("module_ai", "Coach IA desativado.");
    if (!whisperConfigured()) {
      return reply.code(501).send({
        message:
          "Transcrição de voz precisa de OPENAI_API_KEY (Whisper). Enquanto isso, fale pelo teclado — o TTS já responde.",
        error:
          "Transcrição de voz precisa de OPENAI_API_KEY (Whisper). Enquanto isso, fale pelo teclado — o TTS já responde."
      });
    }
    const file = await request.file({ limits: { fileSize: 12 * 1024 * 1024, files: 1 } });
    if (!file) {
      return reply.code(400).send({ message: "Envie um áudio.", error: "Envie um áudio." });
    }
    const chunks: Buffer[] = [];
    for await (const chunk of file.file) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const audio = Buffer.concat(chunks);
    if (audio.byteLength < 1800) {
      return reply.code(422).send({
        message: "Áudio muito curto. Segure o microfone, fale e solte para enviar.",
        error: "Áudio muito curto. Segure o microfone, fale e solte para enviar."
      });
    }
    const text = await transcribeAudio(audio, file.filename || "audio.m4a", file.mimetype);
    if (!text) {
      return reply.code(422).send({
        message: "Não deu para transcrever. Fale um pouco mais perto do microfone e envie de novo.",
        error: "Não deu para transcrever. Fale um pouco mais perto do microfone e envie de novo."
      });
    }
    return { text };
  });
}

export async function registerCoachRoutes(app: FastifyInstance) {
  attachCoachRoutes(app, "/student/coach");
  attachCoachRoutes(app, "/user/coach");
}
