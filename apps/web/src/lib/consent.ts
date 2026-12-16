/**
 * Consentimento LGPD para cookies/tags de marketing e analytics.
 *
 * Estado persistido em `atlly-consent-v1`. Sem escolha registrada, o
 * Consent Mode do Google permanece "denied" (default em index.html) e o
 * Meta Pixel/GTM não são carregados.
 */

export type ConsentState = {
  analytics: boolean;
  ads: boolean;
  ts: number;
  version: 1;
};

export const CONSENT_STORAGE_KEY = "atlly-consent-v1";
export const CONSENT_CHANGED_EVENT = "atlly-consent-changed";
export const CONSENT_REOPEN_EVENT = "atlly-consent-reopen";

export function parseConsent(raw: string | null | undefined): ConsentState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ConsentState>;
    if (typeof parsed.analytics !== "boolean" || typeof parsed.ads !== "boolean") return null;
    return {
      analytics: parsed.analytics,
      ads: parsed.ads,
      ts: typeof parsed.ts === "number" ? parsed.ts : 0,
      version: 1
    };
  } catch {
    return null;
  }
}

export function readConsent(): ConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function hasAdsConsent(): boolean {
  return readConsent()?.ads === true;
}

export function hasAnalyticsConsent(): boolean {
  return readConsent()?.analytics === true;
}

function gtagConsentUpdate(state: ConsentState) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("consent", "update", {
    ad_storage: state.ads ? "granted" : "denied",
    ad_user_data: state.ads ? "granted" : "denied",
    ad_personalization: state.ads ? "granted" : "denied",
    analytics_storage: state.analytics ? "granted" : "denied"
  });
}

function fbqConsentUpdate(state: ConsentState) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  window.fbq("consent", state.ads ? "grant" : "revoke");
}

/** Aplica o consentimento salvo às tags já carregadas (Consent Mode v2). */
export function applyStoredConsent() {
  const state = readConsent();
  if (!state) return;
  gtagConsentUpdate(state);
  fbqConsentUpdate(state);
}

export function saveConsent(choice: { analytics: boolean; ads: boolean }): ConsentState {
  const state: ConsentState = { ...choice, ts: Date.now(), version: 1 };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage bloqueado: mantém apenas o efeito nesta sessão
  }
  gtagConsentUpdate(state);
  fbqConsentUpdate(state);
  if (!state.ads) {
    try {
      window.localStorage.removeItem("atlly-marketing-attribution");
    } catch {
      // ignore
    }
  }
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: state }));
  return state;
}

/**
 * Reabre o banner de consentimento (controle "Preferências de cookies"
 * no rodapé). Apenas mostra o banner: a escolha salva continua valendo
 * até o visitante aceitar ou recusar de novo.
 */
export function requestConsentReview(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CONSENT_REOPEN_EVENT));
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}
