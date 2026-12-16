import { DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { env } from "./env.js";

let client: S3Client | null = null;

export function isObjectStorageEnabled() {
  return Boolean(
    env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME &&
      env.R2_PUBLIC_URL
  );
}

function getClient() {
  if (!isObjectStorageEnabled()) {
    throw new Error("Object storage (R2) is not configured.");
  }

  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!
      },
      // AWS SDK 3.7xx+ defaults flexible checksums that Cloudflare R2 rejects → hung PutObject → Render 502.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED"
    });
  }

  return client;
}

export function buildObjectPublicUrl(relativePath: string) {
  const cleaned = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (env.R2_PUBLIC_URL) {
    return `${env.R2_PUBLIC_URL.replace(/\/+$/, "")}/${cleaned}`;
  }
  return cleaned;
}

export async function putObjectFromFile(relativePath: string, absolutePath: string, contentType: string) {
  const key = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const fileStat = await stat(absolutePath);
  const body = createReadStream(absolutePath);

  try {
    await getClient().send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET_NAME!,
        Key: key,
        Body: body,
        ContentLength: fileStat.size,
        ContentType: contentType || "application/octet-stream",
        CacheControl: "public, max-age=31536000, immutable"
      })
    );
  } finally {
    body.destroy();
  }
}

export async function downloadObjectToTemp(relativePath: string) {
  const key = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const response = await getClient().send(
    new GetObjectCommand({
      Bucket: env.R2_BUCKET_NAME!,
      Key: key
    })
  );

  if (!response.Body) {
    throw new Error(`Object not found in R2: ${key}`);
  }

  const tempRoot = join(process.cwd(), ".r2-cache");
  const tempPath = join(tempRoot, key);
  await mkdir(dirname(tempPath), { recursive: true });
  await pipeline(response.Body as NodeJS.ReadableStream, createWriteStream(tempPath));
  return tempPath;
}

export async function removeTempDownload(path: string) {
  if (!path.includes(".r2-cache")) return;
  await rm(path, { force: true }).catch(() => undefined);
}

export type DeleteObjectsResult = {
  deleted: string[];
  failed: Array<{ key: string; error: string }>;
  /** true quando o R2 não está configurado e nenhuma chave foi removida. */
  skipped: boolean;
};

function normalizeObjectKey(key: string) {
  const cleaned = key.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!cleaned || cleaned.split("/").includes("..")) return null;
  return cleaned;
}

/** Remove um objeto do R2. Sem R2 configurado, é no-op. */
export async function deleteObject(key: string) {
  const cleaned = normalizeObjectKey(key);
  if (!cleaned || !isObjectStorageEnabled()) return;
  await getClient().send(
    new DeleteObjectCommand({
      Bucket: env.R2_BUCKET_NAME!,
      Key: cleaned
    })
  );
}

/**
 * Remove objetos do R2 em lote (best-effort): nunca lança por chave individual.
 * Falhas por chave voltam em `failed` para o chamador registrar em log.
 */
export async function deleteObjects(keys: string[]): Promise<DeleteObjectsResult> {
  const unique = [...new Set(keys.map(normalizeObjectKey).filter((key): key is string => Boolean(key)))];
  if (!unique.length) return { deleted: [], failed: [], skipped: false };
  if (!isObjectStorageEnabled()) return { deleted: [], failed: [], skipped: true };

  const deleted: string[] = [];
  const failed: Array<{ key: string; error: string }> = [];
  const bucket = env.R2_BUCKET_NAME!;

  // DeleteObjects aceita no máximo 1000 chaves por requisição.
  for (let start = 0; start < unique.length; start += 1000) {
    const chunk = unique.slice(start, start + 1000);
    try {
      const response = await getClient().send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: {
            Objects: chunk.map((Key) => ({ Key })),
            Quiet: false
          }
        })
      );
      const confirmed = new Set<string>();
      for (const entry of response.Deleted ?? []) {
        if (entry.Key) {
          confirmed.add(entry.Key);
          deleted.push(entry.Key);
        }
      }
      for (const entry of response.Errors ?? []) {
        if (entry.Key) {
          confirmed.add(entry.Key);
          failed.push({ key: entry.Key, error: entry.Message ?? entry.Code ?? "erro desconhecido" });
        }
      }
      for (const key of chunk) {
        if (!confirmed.has(key)) {
          failed.push({ key, error: "R2 não confirmou a remoção" });
        }
      }
    } catch {
      // Lote falhou: tenta chave a chave para não perder as remoções possíveis.
      for (const key of chunk) {
        try {
          await deleteObject(key);
          deleted.push(key);
        } catch (err) {
          failed.push({ key, error: err instanceof Error ? err.message : String(err) });
        }
      }
    }
  }

  return { deleted, failed, skipped: false };
}
