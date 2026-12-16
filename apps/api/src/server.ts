import { Prisma } from "@prisma/client";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import staticFiles from "@fastify/static";
import Fastify from "fastify";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ZodError } from "zod";
import { env } from "./env.js";
import { ensureSchemaCompatibility } from "./ensure-schema.js";
import { prisma } from "./prisma.js";
import { mediaCacheControl } from "./media-optimize.js";
import { registerAdminRoutes } from "./modules/admin.routes.js";
import { registerAsaasRoutes } from "./modules/asaas.routes.js";
import { registerAuthRoutes } from "./modules/auth.routes.js";
import { registerCheckoutRoutes } from "./modules/checkout.routes.js";
import { registerMediaRoutes } from "./modules/media.routes.js";
import { registerPublicRoutes } from "./modules/public.routes.js";
import { registerStudentRoutes } from "./modules/student.routes.js";
import { registerSocialRoutes } from "./modules/social.routes.js";
import { registerSocialInfraRoutes } from "./modules/social-infra.routes.js";
import { registerSocialSockets } from "./modules/social-socket.js";
import { registerCommerceRoutes } from "./modules/commerce.routes.js";
import { startMembershipMaintenanceJobs } from "./modules/membership-jobs.js";
import { startEmailJobs } from "./email-jobs.js";
import { ensurePlatformOwnerAccount } from "./platform-owner.js";
import { registerMusicRoutes } from "./modules/music.routes.js";
import { registerUserRoutes } from "./modules/user.routes.js";
import { registerOrgRoutes } from "./modules/org.routes.js";
import { registerCoachAthleteRoutes } from "./modules/coach-athlete.routes.js";
import { registerOrgTrainingRoutes } from "./modules/org-training.routes.js";
import { registerCoachAffiliateRoutes } from "./modules/coach-affiliate.routes.js";
import { registerAgendaRoutes } from "./modules/agenda.routes.js";
import { registerAppleIapRoutes } from "./modules/apple-iap.routes.js";
import type { IncomingMessage, Server as HttpServer, ServerResponse } from "node:http";

function sanitizeLogUrl(url: string) {
  try {
    const parsed = new URL(url, "http://localhost");
    for (const key of ["reset", "token", "invite_token", "password", "code"]) {
      if (parsed.searchParams.has(key)) parsed.searchParams.set(key, "[redacted]");
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url.split("?")[0];
  }
}

const app = Fastify<HttpServer, IncomingMessage, ServerResponse>({
  logger: {
    serializers: {
      req(request) {
        return {
          method: request.method,
          url: sanitizeLogUrl(request.url),
          hostname: request.hostname,
          remoteAddress: request.ip
        };
      }
    }
  },
  // Render fica na frente (1 hop). Confiar só no primeiro proxy evita
  // spoofing de X-Forwarded-For por clientes diretos.
  trustProxy: (_address, hop) => hop < 1,
  // Corpos JSON grandes não são necessários (uploads vão por multipart,
  // com limite próprio). 10 MB cobre trilhas GPS extensas com folga.
  bodyLimit: 10 * 1024 * 1024
});

console.log("[Env Check] ASAAS_API_KEY present:", Boolean(env.ASAAS_API_KEY));
console.log("[Env Check] ASAAS_API_URL:", env.ASAAS_API_URL);
console.log("[Env Check] WEB_ORIGIN:", env.WEB_ORIGIN);

const uploadsDir = resolve(dirname(fileURLToPath(import.meta.url)), "../uploads");
const allowedOrigins = env.WEB_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

function isDevLanOrigin(origin: string) {
  if (env.NODE_ENV === "production") return false;
  try {
    const url = new URL(origin);
    const lan = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(url.hostname);
    const vitePort = url.port === "5173" || url.port === "5174";
    return lan && url.protocol === "http:" && vitePort;
  } catch {
    return false;
  }
}

mkdirSync(uploadsDir, { recursive: true });

if (env.DATABASE_URL) {
  try {
    await ensureSchemaCompatibility();
  } catch (error) {
    app.log.error({ err: error }, "schema compatibility check failed");
    process.exit(1);
  }
}

app.setErrorHandler((error, _request, reply) => {
  if (error instanceof ZodError) {
    const first = error.issues[0];
    const path = first?.path?.length ? ` (${first.path.join(".")})` : "";
    return reply.code(400).send({
      message: first?.message ?? `Dados inválidos${path}.`,
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") {
      return reply.code(404).send({
        message: "Registro não encontrado."
      });
    }

    if (error.code === "P2003") {
      return reply.code(400).send({
        message: "Registro referenciado não existe."
      });
    }

    if (error.code === "P2002") {
      const target = error.meta?.target;
      const fields = Array.isArray(target) ? target.map(String) : [];
      const message = fields.includes("code")
        ? "Já existe um cupom com este código."
        : fields.includes("slug")
          ? "Já existe uma organização com este slug."
          : "Registro já cadastrado.";
      return reply.code(409).send({ message });
    }
  }

  const err = (error ?? {}) as { statusCode?: unknown; message?: unknown };
  const statusCode = typeof err.statusCode === "number" ? err.statusCode : 500;
  const errorMessage = typeof err.message === "string" ? err.message : "";
  const isCorsOriginError = errorMessage.includes("Origem nao permitida pelo CORS");

  app.log.error({ err: error }, "request error");

  if (isCorsOriginError) {
    return reply.code(403).send({
      message: "Origem nao permitida pelo CORS. Atualize WEB_ORIGIN e reinicie a API."
    });
  }

  if (statusCode >= 500) {
    return reply.code(statusCode).send({
      message: "Erro interno do servidor."
    });
  }

  return reply.code(statusCode).send({
    message: errorMessage || "Erro interno do servidor."
  });
});

await app.register(cors, {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || isDevLanOrigin(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error("Origem nao permitida pelo CORS."), false);
  },
  credentials: true
});

function rateLimitKey(request: { ip: string }) {
  const ip = request.ip ?? "unknown";
  // IPv6: agrupa por /64 para impedir rotação de endereços do mesmo cliente.
  if (ip.includes(":")) {
    const parts = ip.split(":");
    return `v6:${parts.slice(0, 4).join(":")}`;
  }
  return ip;
}

await app.register(rateLimit, {
  max: 300,
  timeWindow: "1 minute",
  keyGenerator: rateLimitKey,
  // Video players issue many Range GETs; never count public media against the API budget.
  allowList: (request) => {
    const path = String(request.url || "").split("?")[0] || "";
    // Só mídia pública e páginas de compartilhamento ficam fora do limite
    // global (Range GETs de players). Rotas /public/* com banco (convite,
    // planos, config) contam no limite.
    return (
      path.startsWith("/uploads/") ||
      path === "/media" ||
      path.startsWith("/media/") ||
      path === "/health" ||
      path.startsWith("/public/share/") ||
      path.startsWith("/public/posts/")
    );
  },
  errorResponseBuilder: (_request, context) => ({
    statusCode: 429,
    error: "Too Many Requests",
    message: `Muitas requisições. Tente novamente em ${context.after}.`
  })
});

await app.register(jwt, {
  secret: env.JWT_SECRET,
  sign: {
    expiresIn: "7d"
  }
});

await app.register(multipart, {
  limits: {
    fileSize: 250 * 1024 * 1024,
    files: 1,
    fields: 20,
    fieldSize: 1024 * 1024,
    parts: 25
  }
});

// Headers de segurança para respostas da API (JSON não deve ser embutido
// nem farejado; respostas de autenticação nunca são cacheáveis).
const PREVIEW_MUTATION_ALLOWLIST = new Set(["/auth/admin-preview/exit", "/auth/logout"]);

app.addHook("preHandler", async (request, reply) => {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") return;
  const pathname = request.url.split("?")[0];
  if (PREVIEW_MUTATION_ALLOWLIST.has(pathname)) return;
  if (!request.headers.authorization) return;
  try {
    await request.jwtVerify();
    const payload = request.user as { previewMode?: boolean };
    if (payload.previewMode) {
      return reply.code(403).send({
        error: "Modo de visualização do aluno é somente leitura. Saia da visualização para alterar dados.",
        code: "PREVIEW_READ_ONLY"
      });
    }
  } catch {
    // Token inválido é tratado pelas rotas (requireAuth).
  }
});

app.addHook("onSend", async (request, reply, payload) => {
  reply.header("X-Content-Type-Options", "nosniff");
  reply.header("X-Frame-Options", "DENY");
  reply.header("Referrer-Policy", "no-referrer");
  const contentType = String(reply.getHeader("content-type") ?? "");
  if (contentType.includes("application/json")) {
    reply.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  }
  if (contentType.includes("text/html")) {
    reply.header("Content-Security-Policy", "default-src 'none'; sandbox");
  }
  const path = requestPathnameOf(request.url);
  if (path.startsWith("/auth/") || path === "/me") {
    reply.header("Cache-Control", "no-store");
  }
  return payload;
});

function requestPathnameOf(url: string) {
  return (url.split("?")[0] ?? url) || "/";
}

await app.register(staticFiles, {
  root: uploadsDir,
  prefix: "/uploads/",
  // Filenames já são únicos (timestamp + uuid) → cache longo seguro.
  setHeaders: (response, filePath) => {
    response.header("X-Content-Type-Options", "nosniff");
    response.header("Cache-Control", mediaCacheControl(true));
    const isPlayableMedia = /\.(mp4|webm|ogv|mov|mp3|m4a|aac|ogg|wav|flac|opus)$/i.test(filePath);
    const isRasterImage = /\.(jpe?g|png|webp|gif|avif)$/i.test(filePath);
    if (isPlayableMedia || isRasterImage) {
      response.header("Access-Control-Allow-Origin", "*");
    }
    if (isPlayableMedia) {
      // Sem CSP no media: sandbox/default-src no response já quebrou <audio> no Chrome.
      response.header("Accept-Ranges", "bytes");
    } else {
      response.header("Content-Security-Policy", "default-src 'none'; sandbox");
    }
  }
});

app.get("/health", async (request, reply) => {
  if (!env.DATABASE_URL) {
    return reply.code(200).send({
      status: "ok",
      service: "app-treino-api",
      database: "not_configured"
    });
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    return reply.code(503).send({
      status: "error",
      service: "app-treino-api",
      database: "unreachable"
    });
  }

  return reply.code(200).send({
    status: "ok",
    service: "app-treino-api",
    database: "ok"
  });
});

await registerPublicRoutes(app);
await registerMediaRoutes(app);
await registerAuthRoutes(app);
await registerCheckoutRoutes(app);
await registerAppleIapRoutes(app);
await registerAdminRoutes(app);
await registerOrgRoutes(app);
await registerCoachAthleteRoutes(app);
await registerOrgTrainingRoutes(app);
await registerAgendaRoutes(app);
await registerCoachAffiliateRoutes(app);
await registerUserRoutes(app);
await registerStudentRoutes(app);
await registerSocialRoutes(app);
await registerSocialInfraRoutes(app);
await registerMusicRoutes(app);
await registerCommerceRoutes(app);
await registerAsaasRoutes(app);

async function shutdown(signal: string) {
  app.log.info({ signal }, "shutting down");
  try {
    await app.close();
    await prisma.$disconnect();
  } catch (error) {
    app.log.error(error);
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
process.on("unhandledRejection", (reason) => {
  app.log.error({ err: reason }, "unhandledRejection");
});
process.on("uncaughtException", (error) => {
  app.log.error({ err: error }, "uncaughtException");
  void shutdown("uncaughtException");
});

try {
  await ensurePlatformOwnerAccount(app.log);
  await app.listen({
    port: env.API_PORT,
    host: "0.0.0.0"
  });
  const httpServer = app.server as HttpServer;
  registerSocialSockets(app, httpServer);
  startMembershipMaintenanceJobs(app.log);
  startEmailJobs(app.log);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
