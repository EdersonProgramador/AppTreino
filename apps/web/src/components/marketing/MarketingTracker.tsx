import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { initAnalytics, trackPageView } from "../../lib/analytics";
import { CONSENT_CHANGED_EVENT, hasAdsConsent } from "../../lib/consent";
import { captureMarketingAttributionFromLocation } from "../../lib/marketing-attribution-storage";

/** Remove parâmetros sensíveis da URL antes de qualquer tag disparar. */
function scrubSensitiveParams() {
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of ["reset", "token", "invite_token", "password"]) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (changed) {
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // ignore
  }
}

export function MarketingTracker() {
  const location = useLocation();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    scrubSensitiveParams();
    if (hasAdsConsent()) {
      captureMarketingAttributionFromLocation(location.search, location.pathname);
    }
    trackPageView(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onConsent = () => {
      initAnalytics();
      if (hasAdsConsent()) {
        captureMarketingAttributionFromLocation(window.location.search, window.location.pathname);
      }
      trackPageView(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener(CONSENT_CHANGED_EVENT, onConsent);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onConsent);
  }, []);

  return null;
}
