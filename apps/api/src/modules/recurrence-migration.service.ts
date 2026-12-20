import { prisma } from "../prisma.js";
import {
  tryCreateAsaasSubscription,
  tryFindActiveAsaasSubscriptionByExternalReference,
  type AsaasCreditCardHolderInput,
  type AsaasCreditCardInput
} from "./asaas.client.js";
import {
  buildAsaasSubscriptionPayload,
  resolveRecurrenceMigrationEligibility,
  shouldSendRecurrenceMigrationInvite
} from "./asaas-subscription.utils.js";
import { ensureAsaasCustomerForUser, persistUserCheckoutDocument } from "./checkout.native.js";
import { asaasCheckoutItemDescription } from "./checkout.utils.js";
import { isDeliverableEmail, queueEmail, sendRecurrenceMigrationInviteEmail } from "../email.js";

/**
 * Migração de clientes mensais atuais (Pix manual) para a recorrência
 * automática no cartão. O cliente cadastra o cartão e aceita a cobrança
 * automática; a assinatura no Asaas nasce com nextDueDate no vencimento
 * do ciclo já pago, então ninguém é cobrado duas vezes pelo mesmo mês.
 */

const membershipInclude = { plan: true, user: { include: { profile: true } } } as const;

export async function findRecurrenceMigrationMembership(userId: string) {
  return prisma.membership.findFirst({
    where: {
      userId,
      deletedAt: null,
      status: { in: ["ACTIVE", "OVERDUE"] },
      plan: { billingCycle: "MONTHLY" }
    },
    include: membershipInclude,
    orderBy: [{ endsAt: "desc" }, { createdAt: "desc" }]
  });
}

export type RecurrenceMigrationStatus = {
  eligible: boolean;
  reason?: string;
  recurrenceActive: boolean;
  amountInCents: number | null;
  planName: string | null;
  accessUntil: Date | null;
  nextChargeDate: string | null;
};

export async function getRecurrenceMigrationStatus(
  userId: string
): Promise<RecurrenceMigrationStatus> {
  const membership = await findRecurrenceMigrationMembership(userId);
  if (!membership) {
    return {
      eligible: false,
      reason: "no_monthly_membership",
      recurrenceActive: false,
      amountInCents: null,
      planName: null,
      accessUntil: null,
      nextChargeDate: null
    };
  }

  const eligibility = resolveRecurrenceMigrationEligibility({
    billingCycle: membership.plan.billingCycle,
    membershipStatus: membership.status,
    endsAt: membership.endsAt,
    asaasSubscriptionId: membership.asaasSubscriptionId,
    recurrenceCanceledAt: membership.recurrenceCanceledAt
  });
  const recurrenceActive = Boolean(
    membership.asaasSubscriptionId && !membership.recurrenceCanceledAt
  );

  return {
    eligible: eligibility.eligible,
    reason: eligibility.eligible ? undefined : eligibility.reason,
    recurrenceActive,
    amountInCents: membership.plan.priceInCents,
    planName: membership.plan.name,
    accessUntil: membership.endsAt,
    nextChargeDate: eligibility.eligible
      ? eligibility.nextDueDate
      : recurrenceActive && membership.endsAt
        ? membership.endsAt.toISOString().slice(0, 10)
        : null
  };
}

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export async function activateRecurrenceMigration(input: {
  userId: string;
  creditCard: AsaasCreditCardInput;
  creditCardHolderInfo: AsaasCreditCardHolderInput;
  remoteIp: string;
}) {
  const membership = await findRecurrenceMigrationMembership(input.userId);
  if (!membership) {
    return { ok: false as const, statusCode: 404, message: "Nenhum plano mensal encontrado para a sua conta." };
  }

  // Idempotência: já migrou (clique duplo/retry) — não cria outra.
  if (membership.asaasSubscriptionId && !membership.recurrenceCanceledAt) {
    return {
      ok: true as const,
      alreadyActive: true,
      membership,
      nextChargeDate: membership.endsAt?.toISOString().slice(0, 10) ?? null
    };
  }

  const eligibility = resolveRecurrenceMigrationEligibility({
    billingCycle: membership.plan.billingCycle,
    membershipStatus: membership.status,
    endsAt: membership.endsAt,
    asaasSubscriptionId: membership.asaasSubscriptionId,
    recurrenceCanceledAt: membership.recurrenceCanceledAt
  });
  if (!eligibility.eligible) {
    return {
      ok: false as const,
      statusCode: 400,
      message: "Sua assinatura atual não está elegível para ativar a renovação automática."
    };
  }

  const documentResult = await persistUserCheckoutDocument(
    input.userId,
    input.creditCardHolderInfo.cpfCnpj
  );
  if (!documentResult.ok) {
    return { ok: false as const, statusCode: 400, message: documentResult.error };
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: input.userId },
    include: { profile: true }
  });
  const customerId = await ensureAsaasCustomerForUser(user, documentResult.cpfCnpj);
  if (!customerId) {
    return {
      ok: false as const,
      statusCode: 503,
      message: "Pagamento online indisponível no momento. Tente novamente em instantes."
    };
  }

  // Retry após timeout/queda: se a assinatura já foi criada no Asaas para
  // esta Membership, reutiliza em vez de duplicar a recorrência.
  const existing = await tryFindActiveAsaasSubscriptionByExternalReference(membership.id);
  let subscriptionId = existing.subscription?.id ?? null;
  let subscriptionStatus = existing.subscription?.status ?? null;
  let nextChargeDate = existing.subscription?.nextDueDate ?? eligibility.nextDueDate;

  if (!subscriptionId) {
    const created = await tryCreateAsaasSubscription(
      buildAsaasSubscriptionPayload({
        customerId,
        amountInCents: membership.plan.priceInCents,
        nextDueDate: eligibility.nextDueDate,
        cycle: "MONTHLY",
        description: asaasCheckoutItemDescription(membership.plan.name),
        externalReference: membership.id,
        creditCard: { ...input.creditCard, number: onlyDigits(input.creditCard.number) },
        creditCardHolderInfo: {
          ...input.creditCardHolderInfo,
          cpfCnpj: onlyDigits(input.creditCardHolderInfo.cpfCnpj),
          postalCode: onlyDigits(input.creditCardHolderInfo.postalCode),
          phone: onlyDigits(input.creditCardHolderInfo.phone)
        },
        remoteIp: input.remoteIp
      })
    );
    if (!created.subscription?.id) {
      // Cartão recusado/inválido: nada é gravado; o cliente pode tentar
      // outro cartão sem duplicar assinatura.
      return {
        ok: false as const,
        statusCode: 402,
        message:
          created.providerError ??
          "Não foi possível ativar a renovação automática com este cartão."
      };
    }
    subscriptionId = created.subscription.id;
    subscriptionStatus = created.subscription.status ?? "ACTIVE";
    nextChargeDate = created.subscription.nextDueDate ?? eligibility.nextDueDate;
  }

  const updated = await prisma.membership.update({
    where: { id: membership.id },
    data: {
      asaasSubscriptionId: subscriptionId,
      asaasSubscriptionStatus: subscriptionStatus ?? "ACTIVE",
      recurrenceCanceledAt: null
    },
    include: membershipInclude
  });

  return { ok: true as const, alreadyActive: false, membership: updated, nextChargeDate };
}

export const RECURRENCE_MIGRATION_INVITE_TYPE = "RECURRENCE_MIGRATION_INVITE";

/**
 * Convite (e-mail + notificação no app) para pagantes mensais sem
 * recorrência. Não envia sozinho: só roda quando o admin dispara o
 * endpoint. Anti-reenvio: registra a notificação e pula quem recebeu
 * convite nos últimos 30 dias (salvo force).
 */
export async function sendRecurrenceMigrationInvites(input: {
  dryRun?: boolean;
  force?: boolean;
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 100, 1), 500);
  const memberships = await prisma.membership.findMany({
    where: {
      deletedAt: null,
      status: { in: ["ACTIVE", "OVERDUE"] },
      plan: { billingCycle: "MONTHLY" },
      OR: [{ asaasSubscriptionId: null }, { recurrenceCanceledAt: { not: null } }]
    },
    include: membershipInclude,
    orderBy: { endsAt: "asc" },
    take: limit
  });

  let eligible = 0;
  let invited = 0;
  let skippedRecentInvite = 0;
  let skippedIneligible = 0;

  for (const membership of memberships) {
    const eligibility = resolveRecurrenceMigrationEligibility({
      billingCycle: membership.plan.billingCycle,
      membershipStatus: membership.status,
      endsAt: membership.endsAt,
      asaasSubscriptionId: membership.asaasSubscriptionId,
      recurrenceCanceledAt: membership.recurrenceCanceledAt
    });
    if (!eligibility.eligible || !isDeliverableEmail(membership.user.email)) {
      skippedIneligible += 1;
      continue;
    }
    eligible += 1;

    const lastInvite = await prisma.studentNotification.findFirst({
      where: {
        userId: membership.userId,
        type: RECURRENCE_MIGRATION_INVITE_TYPE,
        sourceType: "membership",
        sourceId: membership.id
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true }
    });
    if (
      !shouldSendRecurrenceMigrationInvite({
        lastInviteAt: lastInvite?.createdAt ?? null,
        force: input.force
      })
    ) {
      skippedRecentInvite += 1;
      continue;
    }
    if (input.dryRun) continue;

    await prisma.studentNotification.create({
      data: {
        userId: membership.userId,
        type: RECURRENCE_MIGRATION_INVITE_TYPE,
        title: "Ative a renovação automática",
        message:
          "Cadastre seu cartão uma vez e a ATLLY renova sozinha todo mês, sem você precisar pagar o Pix manualmente. A primeira cobrança automática é só no vencimento do ciclo já pago.",
        targetSection: "settings",
        sourceType: "membership",
        sourceId: membership.id
      }
    });

    const recipient = membership.user;
    queueEmail(
      () =>
        sendRecurrenceMigrationInviteEmail({
          to: recipient.email!,
          userName: recipient.name,
          planName: membership.plan.name,
          amountInCents: membership.plan.priceInCents,
          nextChargeDate: eligibility.nextDueDate
        }),
      "recurrence-migration-invite"
    );
    invited += 1;
  }

  return {
    dryRun: Boolean(input.dryRun),
    scanned: memberships.length,
    eligible,
    invited,
    skippedRecentInvite,
    skippedIneligible
  };
}
