import { useEffect, useRef, useState } from "react";
import {
  adsenseClientId,
  adsenseSlotId,
  ensureAdSenseLoaded,
  onAdsConsentGranted,
  pushAd,
  type AdSlotPosition
} from "../../lib/adsense";

/**
 * Slot de anúncio do blog. Sem VITE_ADSENSE_CLIENT_ID/slot configurados,
 * ou sem consentimento LGPD de anúncios, renderiza nada (sem layout shift:
 * o contêiner só existe quando o anúncio pode carregar).
 */
export function AdSlot({ position }: { position: AdSlotPosition }) {
  const clientId = adsenseClientId();
  const slotId = adsenseSlotId(position);
  const [ready, setReady] = useState(false);
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!clientId || !slotId) return;
    let cancelled = false;
    const tryLoad = () => {
      void ensureAdSenseLoaded().then((loaded) => {
        if (!cancelled && loaded) setReady(true);
      });
    };
    tryLoad();
    const off = onAdsConsentGranted(tryLoad);
    return () => {
      cancelled = true;
      off();
    };
  }, [clientId, slotId]);

  useEffect(() => {
    if (ready && !pushedRef.current) {
      pushedRef.current = true;
      pushAd();
    }
  }, [ready]);

  if (!clientId || !slotId || !ready) return null;

  return (
    <aside aria-label="Publicidade" className="my-8 min-h-[100px] w-full overflow-hidden">
      <ins
        className="adsbygoogle block"
        data-ad-client={clientId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
