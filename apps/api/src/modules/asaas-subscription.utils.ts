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
