/**
 * Regras puras da recorrência automática no Asaas (sem Prisma/env, para
 * teste unitário isolado).
 *
 * Referência oficial: POST /v3/subscriptions com billingType CREDIT_CARD
 * valida/tokeniza o cartão na criação e o Asaas gera e processa as
 * cobranças de cada ciclo no vencimento. Webhooks de cobrança trazem o
 * campo `subscription` identificando a recorrência de origem.
 * https://docs.asaas.com/docs/criando-assinatura-com-cartao-de-credito
 */

export type AsaasSubscriptionCycle = "MONTHLY" | "YEARLY";

export type AsaasCreditCardPayload = {
  holderName: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  ccv: string;
};

export type AsaasCreditCardHolderPayload = {
  name: string;
  email: string;
  cpfCnpj: string;
  postalCode: string;
  addressNumber: string;
  phone: string;
};

export type CreateAsaasSubscriptionInput = {
  customerId: string;
  amountInCents: number;
  /** Primeiro vencimento (YYYY-MM-DD). Hoje = primeira cobrança imediata. */
  nextDueDate: string;
  cycle: AsaasSubscriptionCycle;
  description: string;
  /** Identificador no nosso sistema: id da Membership. */
  externalReference: string;
  creditCard: AsaasCreditCardPayload;
  creditCardHolderInfo: AsaasCreditCardHolderPayload;
  /** IP do pagador (nunca o IP do servidor). */
  remoteIp: string;
};

export function buildAsaasSubscriptionPayload(input: CreateAsaasSubscriptionInput) {
  return {
    customer: input.customerId,
    billingType: "CREDIT_CARD" as const,
    nextDueDate: input.nextDueDate,
    value: input.amountInCents / 100,
    cycle: input.cycle,
    description: input.description,
    externalReference: input.externalReference,
    creditCard: input.creditCard,
    creditCardHolderInfo: input.creditCardHolderInfo,
    remoteIp: input.remoteIp
  };
}

export function buildAsaasSubscriptionCardUpdatePayload(input: {
  creditCard: AsaasCreditCardPayload;
  creditCardHolderInfo: AsaasCreditCardHolderPayload;
  remoteIp: string;
}) {
  return {
    creditCard: input.creditCard,
    creditCardHolderInfo: input.creditCardHolderInfo,
    remoteIp: input.remoteIp
  };
}

/**
 * Cartão no plano mensal é recorrência automática (assinatura no Asaas).
 * Cartão no anual segue cobrança única parcelável, como antes.
 */
export function isRecurringCardCheckout(
  billingCycle: string | null | undefined,
  billingType: string
): boolean {
  return billingType === "CREDIT_CARD" && billingCycle === "MONTHLY";
}

export type RenewalPaymentCandidate = {
  id: string;
  status: string;
  amountInCents: number;
  asaasPaymentId: string | null;
};

/**
 * Decide o que fazer com uma cobrança de assinatura recebida por webhook
 * que ainda não está vinculada a um Payment local:
 * - "reuse": existe Payment pendente/vencido da Membership sem vínculo
 *   com o Asaas e com o mesmo valor (primeiro ciclo, webhook chegou antes
 *   de gravarmos o asaasPaymentId) — reutiliza em vez de duplicar.
 * - "create": é um ciclo novo de renovação — cria o Payment do ciclo.
 */
export function resolveRenewalPaymentAction(input: {
  candidates: RenewalPaymentCandidate[];
  amountInCents: number | null;
}): { action: "reuse"; paymentId: string } | { action: "create" } {
  const reusable = input.candidates.find(
    (candidate) =>
      !candidate.asaasPaymentId &&
      ["PENDING", "OVERDUE"].includes(candidate.status) &&
      (input.amountInCents == null || candidate.amountInCents === input.amountInCents)
  );
  if (reusable) return { action: "reuse", paymentId: reusable.id };
  return { action: "create" };
}

/**
 * Cancelar a recorrência não encerra o acesso já pago: o cliente mantém
 * o acesso até endsAt e só não é cobrado nos próximos ciclos.
 */
export function recurrenceCancelKeepsAccess(input: {
  membershipStatus: string;
  endsAt: Date | null;
  now?: Date;
}): boolean {
  if (input.membershipStatus !== "ACTIVE") return false;
  if (!input.endsAt) return true;
  return input.endsAt > (input.now ?? new Date());
}

/** Janela em que um mensal vencido ainda pode migrar sem novo checkout. */
export const RECURRENCE_MIGRATION_OVERDUE_WINDOW_DAYS = 30;

export type RecurrenceMigrationEligibility =
  | { eligible: true; nextDueDate: string }
  | {
      eligible: false;
      reason:
        | "not_monthly"
        | "already_recurring"
        | "not_active_or_recently_overdue"
        | "no_paid_cycle_end";
    };

function toDateOnlyUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Primeira cobrança automática da migração, sem duplicar o ciclo já pago:
 * - ciclo vigente: cobra no vencimento (endsAt);
 * - vencido recente: cobra amanhã (dá tempo de o cliente ler o aviso e
 *   o acesso volta na confirmação pelo webhook, sem cobrar o passado).
 */
export function resolveRecurrenceMigrationNextDueDate(
  endsAt: Date | null,
  now: Date = new Date()
): string | null {
  if (!endsAt) return null;
  if (endsAt.getTime() > now.getTime()) return toDateOnlyUtc(endsAt);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return toDateOnlyUtc(tomorrow);
}

/**
 * Quem pode migrar para a recorrência automática: plano mensal, ciclo
 * pago vigente (ACTIVE com endsAt futuro) ou vencido há no máximo
 * RECURRENCE_MIGRATION_OVERDUE_WINDOW_DAYS dias, ainda sem assinatura
 * ativa no Asaas. Assinatura cancelada pode migrar de novo.
 */
export function resolveRecurrenceMigrationEligibility(input: {
  billingCycle: string | null | undefined;
  membershipStatus: string;
  endsAt: Date | null;
  asaasSubscriptionId: string | null | undefined;
  recurrenceCanceledAt: Date | null | undefined;
  now?: Date;
}): RecurrenceMigrationEligibility {
  const now = input.now ?? new Date();
  if (input.billingCycle !== "MONTHLY") return { eligible: false, reason: "not_monthly" };
  if (input.asaasSubscriptionId && !input.recurrenceCanceledAt) {
    return { eligible: false, reason: "already_recurring" };
  }
  if (!input.endsAt) return { eligible: false, reason: "no_paid_cycle_end" };

  const overdueLimit =
    now.getTime() - RECURRENCE_MIGRATION_OVERDUE_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const activePaidCycle =
    input.membershipStatus === "ACTIVE" && input.endsAt.getTime() > now.getTime();
  const recentlyOverdue =
    ["ACTIVE", "OVERDUE"].includes(input.membershipStatus) &&
    input.endsAt.getTime() <= now.getTime() &&
    input.endsAt.getTime() >= overdueLimit;
  if (!activePaidCycle && !recentlyOverdue) {
    return { eligible: false, reason: "not_active_or_recently_overdue" };
  }

  const nextDueDate = resolveRecurrenceMigrationNextDueDate(input.endsAt, now);
  if (!nextDueDate) return { eligible: false, reason: "no_paid_cycle_end" };
  return { eligible: true, nextDueDate };
}

/** Convite de migração não repete dentro da janela (anti-spam). */
export function shouldSendRecurrenceMigrationInvite(input: {
  lastInviteAt: Date | null | undefined;
  now?: Date;
  windowDays?: number;
  force?: boolean;
}): boolean {
  if (input.force) return true;
  if (!input.lastInviteAt) return true;
  const windowMs = (input.windowDays ?? 30) * 24 * 60 * 60 * 1000;
  return (input.now ?? new Date()).getTime() - input.lastInviteAt.getTime() >= windowMs;
}
