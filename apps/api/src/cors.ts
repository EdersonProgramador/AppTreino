/**
 * Métodos liberados no preflight CORS.
 *
 * O default do @fastify/cors é apenas "GET,HEAD,POST". Sem declarar os
 * demais métodos aqui, o navegador bloqueia PUT/PATCH/DELETE antes de a
 * requisição chegar à API — foi o que quebrou editar/excluir produto e
 * unidade no admin (criar via POST funcionava). Manter a lista completa
 * de métodos que a API expõe.
 */
export const CORS_ALLOWED_METHODS = [
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS"
] as const;

export function buildCorsOptions(
  allowedOrigins: string[],
  isDevLanOrigin: (origin: string) => boolean
) {
  return {
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow: boolean) => void
    ) => {
      if (!origin || allowedOrigins.includes(origin) || isDevLanOrigin(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origem nao permitida pelo CORS."), false);
    },
    methods: [...CORS_ALLOWED_METHODS],
    credentials: true
  };
}
