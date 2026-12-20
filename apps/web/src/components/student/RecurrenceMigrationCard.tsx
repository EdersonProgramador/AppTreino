import { useEffect, useState } from "react";
import { formatCpf, formatPriceInBRL, isValidCpf } from "@app-treino/shared";
import { CreditCard, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { apiGet, apiPost } from "../../api";

type MigrationStatus = {
  eligible: boolean;
  reason?: string;
  recurrenceActive: boolean;
  amountInCents: number | null;
  planName: string | null;
  accessUntil: string | null;
  nextChargeDate: string | null;
};

type CardForm = {
  holderName: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  ccv: string;
  holderEmail: string;
  holderCpfCnpj: string;
  holderPostalCode: string;
  holderAddressNumber: string;
  holderPhone: string;
};

const emptyForm: CardForm = {
  holderName: "",
  number: "",
  expiryMonth: "",
  expiryYear: "",
  ccv: "",
  holderEmail: "",
  holderCpfCnpj: "",
  holderPostalCode: "",
  holderAddressNumber: "",
  holderPhone: ""
};

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  return date.toLocaleDateString("pt-BR", { dateStyle: "long" });
}

const inputClass =
  "w-full rounded-xl border border-[color:var(--app-border)] bg-[color:var(--app-elev)] px-3 py-2.5 text-sm text-[color:var(--app-text)] outline-none focus:border-brand-gold/60";

/**
 * Card de migração para a renovação automática (clientes mensais atuais)
 * e de cancelamento da recorrência para quem já migrou. Some para quem
 * não é elegível (anual, sem plano mensal, vencido há muito tempo).
 */
export function RecurrenceMigrationCard({
  token,
  defaultName,
  defaultEmail,
  defaultPhone,
  defaultDocument
}: {
  token: string;
  defaultName?: string | null;
  defaultEmail?: string | null;
  defaultPhone?: string | null;
  defaultDocument?: string | null;
}) {
  const [status, setStatus] = useState<MigrationStatus | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [form, setForm] = useState<CardForm>({
    ...emptyForm,
    holderName: defaultName ?? "",
    holderEmail: defaultEmail ?? "",
    holderPhone: defaultPhone ?? "",
    holderCpfCnpj: defaultDocument && isValidCpf(defaultDocument) ? formatCpf(defaultDocument) : ""
  });
  const [acceptRecurrence, setAcceptRecurrence] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function loadStatus() {
    try {
      const response = await apiGet<MigrationStatus>("/checkout/subscription/migration", token);
      setStatus(response);
    } catch {
      setStatus(null);
    }
  }

  useEffect(() => {
    void loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (!status || (!status.eligible && !status.recurrenceActive)) return null;

  const amount = status.amountInCents != null ? formatPriceInBRL(status.amountInCents) : "";

  async function handleActivate() {
    setError(null);
    if (!acceptRecurrence) {
      setError("Aceite a cobrança automática mensal para continuar.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await apiPost<{ nextChargeDate: string | null }>(
        "/checkout/subscription/migrate",
        { ...form, acceptRecurrence: true },
        token
      );
      setSuccess(
        `Renovação automática ativa. A primeira cobrança automática será em ${formatDate(response.nextChargeDate)}, sem cobrança agora.`
      );
      setShowForm(false);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível ativar agora. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel() {
    setError(null);
    setSubmitting(true);
    try {
      const response = await apiPost<{ accessUntil: string | null }>(
        "/checkout/subscription/cancel",
        {},
        token
      );
      setSuccess(
        `Renovação automática cancelada. Seu acesso continua até ${formatDate(response.accessUntil)} e nada mais será cobrado.`
      );
      setConfirmCancel(false);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível cancelar agora. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  const fields: Array<{ key: keyof CardForm; label: string; placeholder: string; inputMode?: "numeric" | "email" | "tel" }> = [
    { key: "holderName", label: "Nome impresso no cartão", placeholder: "Como está no cartão" },
    { key: "number", label: "Número do cartão", placeholder: "0000 0000 0000 0000", inputMode: "numeric" },
    { key: "expiryMonth", label: "Mês (MM)", placeholder: "05", inputMode: "numeric" },
    { key: "expiryYear", label: "Ano (AAAA)", placeholder: "2030", inputMode: "numeric" },
    { key: "ccv", label: "CVV", placeholder: "123", inputMode: "numeric" },
    { key: "holderEmail", label: "E-mail do titular", placeholder: "voce@email.com", inputMode: "email" },
    { key: "holderCpfCnpj", label: "CPF do titular", placeholder: "000.000.000-00", inputMode: "numeric" },
    { key: "holderPostalCode", label: "CEP", placeholder: "00000-000", inputMode: "numeric" },
    { key: "holderAddressNumber", label: "Número do endereço", placeholder: "123" },
    { key: "holderPhone", label: "Telefone do titular", placeholder: "(00) 00000-0000", inputMode: "tel" }
  ];

  return (
    <section className="rounded-2xl border border-brand-gold/40 bg-gradient-to-r from-brand-gold/15 via-brand-coral/10 to-transparent px-5 py-4">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-gold/20 text-brand-gold">
          <RefreshCw size={22} />
        </span>
        <div className="grid min-w-0 gap-1">
          <strong className="text-base font-extrabold text-[color:var(--app-text)]">
            {status.recurrenceActive ? "Renovação automática ativa" : "Ativar renovação automática"}
          </strong>
          <span className="text-sm text-[color:var(--app-text-faint)]">
            {status.recurrenceActive
              ? `Seu plano ${status.planName ?? ""} (${amount}/mês) renova sozinho no cartão. Próxima cobrança em ${formatDate(status.nextChargeDate)}.`
              : `Cadastre seu cartão uma vez e o plano ${status.planName ?? ""} (${amount}/mês) renova sozinho, sem Pix manual todo mês. A primeira cobrança automática será em ${formatDate(status.nextChargeDate)}, no vencimento do ciclo que você já pagou. Nada é cobrado agora.`}
          </span>
        </div>
      </div>

      {error ? <div className="activate-funnel-error mt-3">{error}</div> : null}
      {success ? <div className="success-box mt-3">{success}</div> : null}

      {status.recurrenceActive ? (
        confirmCancel ? (
          <div className="mt-4 grid gap-3">
            <p className="text-sm text-[color:var(--app-text)]">
              Cancelar a renovação automática? Seu acesso continua até{" "}
              <strong>{formatDate(status.accessUntil)}</strong> e nenhuma nova cobrança será feita.
              Depois disso, para continuar você precisará pagar manualmente.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCancel()}
                className="rounded-xl bg-red-500/90 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {submitting ? "Cancelando…" : "Sim, cancelar renovação"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmCancel(false)}
                className="rounded-xl border border-[color:var(--app-border)] px-4 py-2.5 text-sm font-bold text-[color:var(--app-text)]"
              >
                Manter renovação
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmCancel(true)}
            className="mt-4 rounded-xl border border-[color:var(--app-border)] px-4 py-2.5 text-sm font-bold text-[color:var(--app-text)]"
          >
            Cancelar renovação automática
          </button>
        )
      ) : showForm ? (
        <div className="mt-4 grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            {fields.map((field) => (
              <label
                key={field.key}
                className={`grid gap-1 text-xs font-semibold text-[color:var(--app-text-faint)] ${
                  ["holderName", "number", "holderEmail"].includes(field.key) ? "col-span-2" : ""
                }`}
              >
                {field.label}
                <input
                  className={inputClass}
                  placeholder={field.placeholder}
                  inputMode={field.inputMode}
                  autoComplete="off"
                  value={form[field.key]}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                />
              </label>
            ))}
          </div>
          <label className="flex items-start gap-2 text-sm text-[color:var(--app-text)]">
            <input
              type="checkbox"
              className="mt-1"
              checked={acceptRecurrence}
              onChange={(event) => setAcceptRecurrence(event.target.checked)}
            />
            <span>
              Autorizo a cobrança automática de <strong>{amount} por mês</strong> neste cartão,
              com a primeira cobrança em <strong>{formatDate(status.nextChargeDate)}</strong>.
              Posso cancelar quando quiser nesta tela, mantendo o acesso até o fim do período já
              pago.
            </span>
          </label>
          <p className="flex items-center gap-2 text-xs text-[color:var(--app-text-faint)]">
            <ShieldCheck size={16} /> Os dados do cartão são processados pelo Asaas e não ficam
            salvos na ATLLY.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleActivate()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-teal to-brand-mint px-4 py-2.5 text-sm font-extrabold text-black disabled:opacity-50"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />}
              {submitting ? "Ativando…" : "Ativar renovação automática"}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-[color:var(--app-border)] px-4 py-2.5 text-sm font-bold text-[color:var(--app-text)]"
            >
              Agora não
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowForm(true)}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-teal to-brand-mint px-4 py-2.5 text-sm font-extrabold text-black"
        >
          <CreditCard size={16} /> Ativar com cartão
        </button>
      )}
    </section>
  );
}
