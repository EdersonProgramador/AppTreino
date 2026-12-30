import assert from "node:assert/strict";
import { describe, it } from "node:test";
import cors from "@fastify/cors";
import Fastify from "fastify";
import { buildCorsOptions, CORS_ALLOWED_METHODS } from "../cors.ts";

const ORIGIN = "https://www.atlly.com.br";

async function buildApp() {
  const app = Fastify();
  await app.register(cors, buildCorsOptions([ORIGIN], () => false));
  app.put("/admin/products/:id", async () => ({ ok: true }));
  app.delete("/admin/products/:id", async () => ({ ok: true }));
  app.delete("/org/units/:unitId", async () => ({ ok: true }));
  return app;
}

describe("CORS preflight", () => {
  it("declara PUT, PATCH e DELETE além do default GET,HEAD,POST", () => {
    for (const method of ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]) {
      assert.ok(
        (CORS_ALLOWED_METHODS as readonly string[]).includes(method),
        `método ${method} ausente da lista de CORS`
      );
    }
  });

  it("preflight de PUT/DELETE retorna access-control-allow-methods completo", async () => {
    const app = await buildApp();
    try {
      for (const method of ["PUT", "DELETE", "PATCH"]) {
        const response = await app.inject({
          method: "OPTIONS",
          url: "/admin/products/abc",
          headers: {
            origin: ORIGIN,
            "access-control-request-method": method,
            "access-control-request-headers": "authorization,content-type"
          }
        });

        assert.equal(response.statusCode, 204);
        const allowMethods = String(
          response.headers["access-control-allow-methods"] ?? ""
        );
        assert.ok(
          allowMethods.includes(method),
          `preflight ${method}: allow-methods="${allowMethods}" não inclui ${method}`
        );
        assert.equal(
          response.headers["access-control-allow-origin"],
          ORIGIN
        );
      }
    } finally {
      await app.close();
    }
  });

  it("origem fora da lista continua bloqueada", async () => {
    const app = await buildApp();
    try {
      const response = await app.inject({
        method: "OPTIONS",
        url: "/admin/products/abc",
        headers: {
          origin: "https://evil.example.com",
          "access-control-request-method": "PUT"
        }
      });

      assert.notEqual(
        response.headers["access-control-allow-origin"],
        "https://evil.example.com"
      );
    } finally {
      await app.close();
    }
  });
});
