import { hasAdsConsent } from "./consent";

/**
 * Meta Pixel (dataset ATLLY) — carregado somente quando
 * `VITE_META_PIXEL_ID` é um ID numérico válido E o visitante concedeu
 * consentimento de publicidade (ver consent.ts).
 *
 * Sem PII no browser: `autoConfig` desligado (sem Advanced Matching
 * automático) e nenhum e-mail/telefone é enviado. `eventID` é estável
 * para Purchase (`atlly_purchase_<transactionId>`) para deduplicação
 * futura com a Conversions API (CAPI).
 */

export function isValidMetaPixelId(id: string | null | undefined): boolean {
  return typeof id === "string" && /^\d{5,20}$/.test(id.trim());
}

export function resolveMetaPixelId(): string | null {
  const raw = import.meta.env.VITE_META_PIXEL_ID?.trim();
  return isValidMetaPixelId(raw) ? raw!.trim() : null;
}

export function metaPurchaseEventId(transactionId: string): string {
  return `atlly_purchase_${transactionId}`;
}

export function newMetaEventId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `atlly_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

type MetaPayloadInput = {
  planCode?: string | null;
  planName?: string | null;
  valueCents?: number | null;
  transactionId?: string | null;
};

export function buildMetaPayload(input: MetaPayloadInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (input.planCode) {
    payload.content_ids = [input.planCode];
    payload.content_type = "product";
  }
  if (input.planName) payload.content_name = input.planName;
  if (input.valueCents != null) {
    payload.value = input.valueCents / 100;
    payload.currency = "BRL";
  }
  if (input.transactionId) payload.order_id = input.transactionId;
  return payload;
}

let initializedPixelId: string | null = null;
let lastPageViewPath: string | null = null;

function ensureFbqStub() {
  if (typeof window.fbq === "function") return;
  const stub = function (...args: unknown[]) {
    (stub as unknown as { queue: unknown[] }).queue.push(args);
  } as unknown as ((...args: unknown[]) => void) & { queue: unknown[]; loaded?: boolean; version?: string };
  stub.queue = [];
  stub.loaded = true;
  stub.version = "2.0";
  window.fbq = stub;
}

/**
 * Inicializa o Pixel (idempotente). Retorna false — sem carregar nada —
 * quando o ID está ausente/inválido ou sem consentimento de ads.
 */
export function initMetaPixel(): boolean {
  if (typeof document === "undefined") return false;
  const pixelId = resolveMetaPixelId();
  if (!pixelId) return false;
  if (!hasAdsConsent()) return false;
  if (initializedPixelId === pixelId) return true;

  ensureFbqStub();
  window.fbq!("set", "autoConfig", false, pixelId);
  window.fbq!("consent", "grant");
  window.fbq!("init", pixelId);

  if (!document.getElementById("atlly-meta-pixel")) {
    const script = document.createElement("script");
    script.id = "atlly-meta-pixel";
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(script);
  }

  initializedPixelId = pixelId;
  return true;
}

function trackMeta(event: string, payload: Record<string, unknown>, eventId?: string): boolean {
  if (!initMetaPixel()) return false;
  if (typeof window.fbq !== "function") return false;
  if (eventId) {
    window.fbq("track", event, payload, { eventID: eventId });
  } else {
    window.fbq("track", event, payload);
  }
  return true;
}

/** PageView SPA-aware: deduplica repetições do mesmo pathname. */
export function trackMetaPageView(pathname: string) {
  if (lastPageViewPath === pathname) return;
  if (!initMetaPixel()) return;
  lastPageViewPath = pathname;
  window.fbq!("track", "PageView");
}

export function trackMetaViewContent(input: MetaPayloadInput & { eventId?: string }): boolean {
  return trackMeta("ViewContent", buildMetaPayload(input), input.eventId ?? newMetaEventId());
}

export function trackMetaCompleteRegistration(input: MetaPayloadInput & { eventId?: string }) {
  trackMeta(
    "CompleteRegistration",
    { ...buildMetaPayload(input), status: true },
    input.eventId ?? newMetaEventId()
  );
}

export function trackMetaInitiateCheckout(input: MetaPayloadInput & { eventId?: string }) {
  trackMeta(
    "InitiateCheckout",
    { ...buildMetaPayload(input), num_items: 1 },
    input.eventId ?? newMetaEventId()
  );
}

export function trackMetaPurchase(input: MetaPayloadInput & { transactionId: string }) {
  trackMeta(
    "Purchase",
    { ...buildMetaPayload(input), num_items: 1 },
    metaPurchaseEventId(input.transactionId)
  );
}
