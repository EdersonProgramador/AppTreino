import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CONSENT_REOPEN_EVENT, readConsent, saveConsent, type ConsentState } from "../../lib/consent";

export function ConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState<ConsentState | null>(null);
  const acceptRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setVisible(readConsent() === null);
    const reopen = () => {
      setCurrent(readConsent());
      setVisible(true);
    };
    window.addEventListener(CONSENT_REOPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_REOPEN_EVENT, reopen);
  }, []);

  useEffect(() => {
    if (visible && current !== null) acceptRef.current?.focus();
  }, [visible, current]);

  if (!visible) return null;

  const choose = (granted: boolean) => {
    saveConsent({ analytics: granted, ads: granted });
    setCurrent(null);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Consentimento de cookies"
      className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-xl rounded-2xl border border-white/15 bg-[#101418]/95 p-4 text-sm text-sand shadow-2xl backdrop-blur sm:inset-x-6"
    >
      <p className="leading-relaxed text-sand-muted">
        Usamos cookies de medição e publicidade (Google e Meta) para entender o uso da ATLLY e
        melhorar nossas campanhas. Você pode aceitar ou recusar — o essencial para login e
        segurança funciona de qualquer forma. Saiba mais na{" "}
        <Link to="/privacidade" className="font-bold text-brand-gold underline">
          Política de Privacidade
        </Link>
        .
      </p>
      {current !== null ? (
        <p className="mt-2 leading-relaxed text-sand-muted">
          Sua escolha atual: {current.ads ? "aceitar" : "recusar"} cookies de medição e publicidade.
          Ela continua valendo até você escolher de novo.
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          ref={acceptRef}
          type="button"
          onClick={() => choose(true)}
          className="rounded-full bg-brand-gold px-4 py-2 font-bold text-black"
        >
          Aceitar
        </button>
        <button
          type="button"
          onClick={() => choose(false)}
          className="rounded-full border border-white/25 px-4 py-2 font-bold text-sand"
        >
          Recusar
        </button>
      </div>
    </div>
  );
}
