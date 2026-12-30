import { CONSENT_CHANGED_EVENT, hasAdsConsent } from "./consent";

/**
 * Google AdSense do blog — preparação sem conta ainda.
 *
 * Publisher ID real da conta ATLLY (criada em 2026-12-30):
 * ca-pub-7496982913016063 — usado como default; `VITE_ADSENSE_CLIENT_ID`
 * na Vercel pode sobrescrever. O script só carrega
 * nas páginas do blog e somente após o consentimento LGPD de anúncios
 * (`hasAdsConsent`), seguindo o mesmo padrão do Meta Pixel/gtag.
 */

export type AdSlotPosition = "top" | "middle" | "bottom";

const SLOT_ENV: Record<AdSlotPosition, string | undefined> = {
  top: import.meta.env.VITE_ADSENSE_SLOT_TOP,
  middle: import.meta.env.VITE_ADSENSE_SLOT_MIDDLE,
  bottom: import.meta.env.VITE_ADSENSE_SLOT_BOTTOM
};

export function adsenseClientId(): string | null {
  const raw = import.meta.env.VITE_ADSENSE_CLIENT_ID?.trim() || "ca-pub-7496982913016063";
  if (!raw || !/^ca-pub-\d+$/.test(raw)) return null;
  return raw;
}

export function adsenseSlotId(position: AdSlotPosition): string | null {
  const raw = SLOT_ENV[position]?.trim();
  if (!raw || !/^\d+$/.test(raw)) return null;
  return raw;
}

let scriptPromise: Promise<boolean> | null = null;

function injectScript(clientId: string): Promise<boolean> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
    );
    if (existing) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/** Carrega o AdSense se houver client ID e consentimento de anúncios. */
export async function ensureAdSenseLoaded(): Promise<boolean> {
  const clientId = adsenseClientId();
  if (!clientId || typeof window === "undefined") return false;
  if (!hasAdsConsent()) return false;
  return injectScript(clientId);
}

/** Observa a mudança de consentimento e tenta carregar quando concedido. */
export function onAdsConsentGranted(callback: () => void): () => void {
  const handler = () => {
    if (hasAdsConsent()) callback();
  };
  window.addEventListener(CONSENT_CHANGED_EVENT, handler);
  return () => window.removeEventListener(CONSENT_CHANGED_EVENT, handler);
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export function pushAd(): void {
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch {
    // Anúncio é acessório: nunca quebrar a leitura do artigo.
  }
}
