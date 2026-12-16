import type { MarketingAttribution } from "@app-treino/shared";
import { applyStoredConsent, hasAdsConsent } from "./consent";
import {
  initGoogleAdsAndGa4,
  trackGa4FunnelEvent,
  trackGa4ViewItem,
  trackGoogleAdsConversion,
  trackGoogleAdsConversionPathHit,
  trackGoogleAdsPageView
} from "./google-ads";
import {
  initMetaPixel,
  metaPurchaseEventId,
  newMetaEventId,
  trackMetaCompleteRegistration,
  trackMetaInitiateCheckout,
  trackMetaPageView,
  trackMetaPurchase,
  trackMetaViewContent
} from "./meta-pixel";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

const PURCHASE_DEDUPE_KEY = "atlly-analytics-purchase-ids";
const CHECKOUT_EVENT_ID_PREFIX = "atlly-checkout-event-";

/** Parâmetros de URL seguros para analytics (nunca tokens/PII). */
const SAFE_QUERY_PARAMS = ["plan", "step", "section"] as const;

/**
 * Sanitiza um caminho antes de enviar a qualquer tag: mantém apenas o
 * pathname + parâmetros allowlisted. Tokens de reset/convite, cupons e
 * UTMs arbitrárias nunca vazam para Google/Meta/GTM.
 */
export function sanitizeAnalyticsPath(rawPath: string): string {
  try {
    const url = new URL(rawPath, "https://atlly.local");
    const safe = new URLSearchParams();
    for (const key of SAFE_QUERY_PARAMS) {
      const value = url.searchParams.get(key);
      if (value) safe.set(key, value.slice(0, 64));
    }
    const query = safe.toString();
    return query ? `${url.pathname}?${query}` : url.pathname;
  } catch {
    return rawPath.split("?")[0] || "/";
  }
}

export function isValidGtmId(id: string | null | undefined): boolean {
  return typeof id === "string" && /^GTM-[A-Z0-9]+$/i.test(id.trim());
}

function ensureDataLayer() {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer ?? [];
}

export function initAnalytics() {
  if (typeof document === "undefined") return;

  applyStoredConsent();
  initGoogleAdsAndGa4();
  initMetaPixel();

  // GTM pode conter tags arbitrárias: só carrega com consentimento de ads.
  if (!hasAdsConsent()) return;

  const gtmId = import.meta.env.VITE_GTM_ID?.trim();
  if (!isValidGtmId(gtmId) || document.getElementById("atlly-gtm")) return;

  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });

  const script = document.createElement("script");
  script.id = "atlly-gtm";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId!)}`;
  document.head.appendChild(script);

  const noscript = document.createElement("noscript");
  const iframe = document.createElement("iframe");
  iframe.src = `https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId!)}`;
  iframe.height = "0";
  iframe.width = "0";
  iframe.style.display = "none";
  iframe.style.visibility = "hidden";
  noscript.appendChild(iframe);
  document.body.prepend(noscript);
}

export function trackAnalyticsEvent(
  event: string,
  params?: Record<string, unknown>,
  attribution?: MarketingAttribution | null
) {
  ensureDataLayer();
  if (!window.dataLayer) return;

  const payload: Record<string, unknown> = {
    event,
    ...params
  };

  if (attribution?.utmSource) payload.utm_source = attribution.utmSource;
  if (attribution?.utmMedium) payload.utm_medium = attribution.utmMedium;
  if (attribution?.utmCampaign) payload.utm_campaign = attribution.utmCampaign;
  if (attribution?.utmContent) payload.utm_content = attribution.utmContent;
  if (attribution?.utmTerm) payload.utm_term = attribution.utmTerm;

  window.dataLayer.push(payload);
}

export function trackPageView(path: string, title?: string) {
  const safePath = sanitizeAnalyticsPath(path);
  trackAnalyticsEvent("page_view", {
    page_path: safePath,
    page_title: title ?? document.title
  });
  trackGoogleAdsPageView(safePath, title);
  trackGoogleAdsConversionPathHit(safePath);
  trackMetaPageView(safePath.split("?")[0]);
}

export function trackViewContent(input: {
  planCode: string;
  planName?: string | null;
  valueCents?: number | null;
}): boolean {
  const eventId = newMetaEventId();
  trackAnalyticsEvent("view_item", {
    plan_code: input.planCode,
    value: input.valueCents != null ? input.valueCents / 100 : undefined,
    currency: "BRL",
    meta_event_id: eventId
  });
  trackGa4ViewItem(input);
  return trackMetaViewContent({ ...input, eventId });
}

export function trackCompleteRegistration(planCode?: string | null, valueCents?: number | null) {
  const eventId = newMetaEventId();
  trackAnalyticsEvent("complete_registration", {
    plan_code: planCode ?? undefined,
    value: valueCents != null ? valueCents / 100 : undefined,
    currency: valueCents != null ? "BRL" : undefined,
    meta_event_id: eventId
  });
  trackGoogleAdsConversion("signup", { planCode: planCode ?? undefined, valueCents });
  trackGa4FunnelEvent("sign_up", { planCode: planCode ?? undefined, valueCents });
  trackMetaCompleteRegistration({ planCode, valueCents, eventId });
}

function checkoutEventId(planCode: string): string {
  const key = `${CHECKOUT_EVENT_ID_PREFIX}${planCode}`;
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const created = newMetaEventId();
    window.sessionStorage.setItem(key, created);
    return created;
  } catch {
    return newMetaEventId();
  }
}

export function trackInitiateCheckout(input: { planCode: string; valueCents?: number | null }) {
  const eventId = checkoutEventId(input.planCode);
  trackAnalyticsEvent("begin_checkout", {
    plan_code: input.planCode,
    value: input.valueCents != null ? input.valueCents / 100 : undefined,
    currency: "BRL",
    meta_event_id: eventId
  });
  trackGoogleAdsConversion("begin_checkout", {
    planCode: input.planCode,
    valueCents: input.valueCents
  });
  trackGa4FunnelEvent("begin_checkout", {
    planCode: input.planCode,
    valueCents: input.valueCents
  });
  trackMetaInitiateCheckout({ planCode: input.planCode, valueCents: input.valueCents, eventId });
}

function purchaseAlreadyTracked(transactionId: string): boolean {
  try {
    const raw = window.sessionStorage.getItem(PURCHASE_DEDUPE_KEY);
    const seen = raw ? (JSON.parse(raw) as string[]) : [];
    return seen.includes(transactionId);
  } catch {
    return false;
  }
}

function markPurchaseTracked(transactionId: string) {
  try {
    const raw = window.sessionStorage.getItem(PURCHASE_DEDUPE_KEY);
    const seen = raw ? (JSON.parse(raw) as string[]) : [];
    const next = [...seen, transactionId].slice(-40);
    window.sessionStorage.setItem(PURCHASE_DEDUPE_KEY, JSON.stringify(next));
  } catch {
    // ignore dedupe errors
  }
}

export function trackPurchase(input: {
  transactionId: string;
  planCode?: string | null;
  valueCents?: number | null;
}) {
  if (purchaseAlreadyTracked(input.transactionId)) return;

  const eventId = metaPurchaseEventId(input.transactionId);

  trackAnalyticsEvent("purchase", {
    transaction_id: input.transactionId,
    plan_code: input.planCode ?? undefined,
    value: input.valueCents != null ? input.valueCents / 100 : undefined,
    currency: "BRL",
    meta_event_id: eventId
  });

  trackGoogleAdsConversion("purchase", {
    transactionId: input.transactionId,
    planCode: input.planCode,
    valueCents: input.valueCents
  });
  trackGa4FunnelEvent("purchase", {
    transactionId: input.transactionId,
    planCode: input.planCode,
    valueCents: input.valueCents
  });
  trackMetaPurchase({
    transactionId: input.transactionId,
    planCode: input.planCode,
    valueCents: input.valueCents
  });

  markPurchaseTracked(input.transactionId);
}
