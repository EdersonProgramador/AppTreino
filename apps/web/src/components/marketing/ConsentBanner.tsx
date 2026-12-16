import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { readConsent, saveConsent } from "../../lib/consent";

export function ConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(readConsent() === null);
  }, []);

  if (!visible) return null;

  const choose = (granted: boolean) => {
    saveConsent({ analytics: granted, ads: granted });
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
      <div className="mt-3 flex flex-wrap gap-2">
        <button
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
