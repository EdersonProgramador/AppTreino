import { useState } from "react";
import { Loader2, Mail, RefreshCw, SearchCheck, Send } from "lucide-react";
import { apiPost } from "../../api";
import {
  recurrenceInviteRecipients,
  recurrenceInviteSendSummary,
  recurrenceInviteSimulationSummary,
  type RecurrenceInviteResult
} from "../../lib/recurrence-invites";

type Props = {
  token: string;
};

/**
 * Convite para clientes mensais atuais ativarem a renovação automática.
 * Nada roda ao abrir a tela: simulação e envio são cliques explícitos do
 * admin, e o envio pede confirmação com a contagem da última simulação.
 * Sem force: quem recebeu convite nos últimos 30 dias fica de fora.
 */
export function RecurrenceInvitesAdminPanel({ token }: Props) {
  const [simulation, setSimulation] = useState<RecurrenceInviteResult | null>(null);
  const [sendResult, setSendResult] = useState<RecurrenceInviteResult | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = simulating || sending;
  const recipients = simulation ? recurrenceInviteRecipients(simulation) : null;

  async function simulate(): Promise<RecurrenceInviteResult | null> {
    setSimulating(true);
    setError(null);
    setSendResult(null);
    try {
      const result = await apiPost<RecurrenceInviteResult>(
        "/admin/subscriptions/recurrence-invites",
        { dryRun: true },
        token
      );
      setSimulation(result);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao simular os elegíveis.");
      return null;
    } finally {
      setSimulating(false);
    }
  }

  async function requestSend() {
    setError(null);
    // Sem simulação prévia, simula antes para a confirmação mostrar
    // quantos clientes receberão o convite.
    const current = simulation ?? (await simulate());
    if (current && recurrenceInviteRecipients(current) > 0) {
      setConfirmSend(true);
    }
  }

  async function send() {
    setSending(true);
    setError(null);
    try {
      const result = await apiPost<RecurrenceInviteResult>(
        "/admin/subscriptions/recurrence-invites",
        { dryRun: false },
        token
      );
      setSendResult(result);
      setSimulation(null);
      setConfirmSend(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao enviar os convites.");
    } finally {
      setSending(false);
    }
  }

  const counts = sendResult ?? simulation;

  return (
    <article className="rounded-3xl border border-[color:var(--app-border)] bg-[var(--app-panel)] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-sand">Renovação automática — clientes atuais</h2>
          <p className="text-sm text-sand-muted">
            Convite por e-mail e notificação no app para pagantes mensais sem recorrência
            cadastrarem o cartão. Quem recebeu convite nos últimos 30 dias fica de fora.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="admin-secondary-button"
            disabled={busy}
            onClick={() => {
              setConfirmSend(false);
              void simulate();
            }}
          >
            {simulating ? <Loader2 size={16} className="animate-spin" /> : <SearchCheck size={16} />}
            {simulating ? "Simulando…" : "Simular elegíveis"}
          </button>
          <button
            type="button"
            className="admin-primary-button"
            disabled={busy || recipients === 0}
            onClick={() => void requestSend()}
          >
            <Send size={16} />
            Enviar convites
          </button>
        </div>
      </div>

      {error ? <div className="activate-funnel-error mb-3">{error}</div> : null}

      {sendResult ? (
        <div className="success-box mb-3">{recurrenceInviteSendSummary(sendResult)}</div>
      ) : simulation ? (
        <p className="mb-3 text-sm font-semibold text-sand">
          {recurrenceInviteSimulationSummary(simulation)}
        </p>
      ) : (
        <p className="mb-3 text-sm text-sand-muted">
          Nenhuma simulação ainda. Simule para ver quantos clientes receberiam o convite —
          simular não envia nada.
        </p>
      )}

      {counts ? (
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
          {[
            { label: "Analisados", value: counts.scanned },
            { label: "Elegíveis", value: counts.eligible },
            {
              label: sendResult ? "Convites enviados" : "Receberiam agora",
              value: sendResult ? counts.invited : recurrenceInviteRecipients(counts)
            },
            { label: "Convidados há menos de 30 dias", value: counts.skippedRecentInvite },
            { label: "Fora do critério", value: counts.skippedIneligible }
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-[color:var(--app-border)] px-4 py-3"
            >
              <dd className="text-lg font-bold text-sand">{item.value}</dd>
              <dt className="text-xs text-sand-muted">{item.label}</dt>
            </div>
          ))}
        </dl>
      ) : null}

      {confirmSend && recipients !== null && recipients > 0 ? (
        <div className="mt-4 grid gap-3 rounded-2xl border border-[color:var(--app-border)] px-4 py-3">
          <p className="flex items-start gap-2 text-sm text-sand">
            <Mail size={16} className="mt-0.5 shrink-0" />
            <span>
              Enviar o convite para <strong>{recipients} cliente(s)</strong>? Cada um recebe
              e-mail e notificação no app para ativar a renovação automática. Ninguém é
              cobrado agora: a primeira cobrança automática é só no vencimento do ciclo já
              pago, e só para quem cadastrar o cartão.
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="admin-primary-button"
              disabled={busy}
              onClick={() => void send()}
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {sending ? "Enviando…" : `Sim, enviar para ${recipients}`}
            </button>
            <button
              type="button"
              className="admin-secondary-button"
              disabled={busy}
              onClick={() => setConfirmSend(false)}
            >
              <RefreshCw size={16} />
              Voltar
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
