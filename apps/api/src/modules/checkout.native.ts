import type { Membership, Payment, Plan, Profile } from "@prisma/client";
import { isValidCpf, normalizeCpfDigits } from "@app-treino/shared";
import { env } from "../env.js";
import { prisma } from "../prisma.js";
import {
  createAsaasCustomer,
  findAsaasCustomerByExternalReference,
  formatAsaasDate,
  listAsaasSubscriptionPayments,
  parseAsaasDueDate,
  resolveAsaasDueDate,
  tryCreateAsaasSubscription,
  tryPayAsaasCreditCard,
  tryPrepareAsaasPixPayment,
  tryUpdateAsaasSubscriptionCreditCard,
  updateAsaasCustomer,
  type AsaasCreditCardHolderInput,
  type AsaasCreditCardInput,
  type AsaasPaymentRecord
} from "./asaas.client.js";
import {
  buildAsaasSubscriptionCardUpdatePayload,
  buildAsaasSubscriptionPayload,
  isRecurringCardCheckout
} from "./asaas-subscription.utils.js";
import { asaasStatusToPaymentStatus } from "./asaas.routes.js";
import {
  asaasCheckoutItemDescription,
  asaasCheckoutItemName,
  resolveNativeCheckoutBillingType
} from "./checkout.utils.js";

export type NativeCheckoutPixPayload = {
  qrCodeBase64: string;
  copyPaste: string;
  expiresAt: string | null;
};

export type NativeCheckoutPayload = {
  billingType: "PIX" | "CREDIT_CARD";
  pix?: NativeCheckoutPixPayload;
};

type CheckoutUser = {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  asaasCustomerId?: string | null;
  profile?: Profile | null;
};
type CheckoutMembership = Membership & { plan?: Plan | null };

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export type PersistCheckoutDocumentResult =
  | { ok: true; cpfCnpj: string }
  | { ok: false; error: string };

export async function persistUserCheckoutDocument(
  userId: string,
  rawDocument: string
): Promise<PersistCheckoutDocumentResult> {
  const cpfCnpj = normalizeCpfDigits(rawDocument);
  if (!isValidCpf(cpfCnpj)) {
    return { ok: false, error: "Informe um CPF válido." };
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      profile: {
        upsert: {
          create: { document: cpfCnpj },
          update: { document: cpfCnpj }
        }
      }
    }
  });

  return { ok: true, cpfCnpj };
}

function resolveCheckoutCpf(user: CheckoutUser, cpfOverride?: string | null) {
  const override = normalizeCpfDigits(cpfOverride ?? "");
  if (override) return override;
  return normalizeCpfDigits(user.profile?.document ?? "");
}

export async function ensureAsaasCustomerForUser(user: CheckoutUser, cpfOverride?: string | null) {
  if (!env.ASAAS_API_KEY) return null;

  const cpfCnpj = resolveCheckoutCpf(user, cpfOverride);
  const phone = user.profile?.phone ?? user.phone ?? null;

  if (user.asaasCustomerId) {
    if (cpfCnpj) {
      try {
        await updateAsaasCustomer(user.asaasCustomerId, {
          name: user.name,
          email: user.email,
          phone,
          cpfCnpj
        });
      } catch (error) {
        console.error("[Asaas Customer] Erro ao atualizar CPF:", error);
      }
    }
    return user.asaasCustomerId;
  }

  const existing = await findAsaasCustomerByExternalReference(user.id);
  if (existing?.id) {
    if (cpfCnpj) {
      try {
        await updateAsaasCustomer(existing.id, {
          name: user.name,
          email: user.email,
          phone,
          cpfCnpj
        });
      } catch (error) {
        console.error("[Asaas Customer] Erro ao atualizar CPF:", error);
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { asaasCustomerId: existing.id }
    });
    return existing.id;
  }

  const created = await createAsaasCustomer({
    name: user.name,
    email: user.email,
    phone,
    cpfCnpj: cpfCnpj || undefined,
    externalReference: user.id
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { asaasCustomerId: created.id }
  });

  return created.id;
}

function paymentDescription(membership: CheckoutMembership, planName: string) {
  return asaasCheckoutItemDescription(planName);
}

async function ensurePaymentDueDateForAsaas(payment: Payment) {
  const dueDateStr = resolveAsaasDueDate(payment.dueDate);
  const storedDay = formatAsaasDate(payment.dueDate);
  if (dueDateStr === storedDay) return payment;

  return prisma.payment.update({
    where: { id: payment.id },
    data: {
      dueDate: parseAsaasDueDate(dueDateStr),
      asaasPaymentId: null,
      paymentUrl: null
    }
  });
}

export async function prepareNativeSubscriptionCheckout(input: {
  payment: Payment;
  membership: CheckoutMembership;
  user: CheckoutUser;
  planName: string;
  billingType: "BOLETO" | "CREDIT_CARD" | "PIX" | "UNDEFINED";
  cpfCnpj?: string | null;
}) {
  const resolvedBillingType = resolveNativeCheckoutBillingType(input.billingType);

  if (resolvedBillingType === "CREDIT_CARD") {
    return {
      payment: input.payment,
      nativeCheckout: {
        billingType: "CREDIT_CARD" as const
      },
      providerError: undefined as string | undefined
    };
  }

  const cpfCnpj = resolveCheckoutCpf(input.user, input.cpfCnpj);
  if (!isValidCpf(cpfCnpj)) {
    return {
      payment: input.payment,
      nativeCheckout: null,
      providerError: "Informe um CPF válido para gerar o Pix."
    };
  }

  const customerId = await ensureAsaasCustomerForUser(input.user, cpfCnpj);
  if (!customerId) {
    return {
      payment: input.payment,
      nativeCheckout: null,
      providerError: "Pagamento online indisponível no momento. Tente novamente em instantes."
    };
  }

  const description = paymentDescription(input.membership, input.planName);
  let payment = await ensurePaymentDueDateForAsaas(input.payment);

  const { payment: asaasPayment, pix, providerError } = await tryPrepareAsaasPixPayment(
    {
      customerId,
      amountInCents: payment.amountInCents,
      dueDate: payment.dueDate,
      externalReference: payment.id,
      description
    },
    { preferredAsaasPaymentId: payment.asaasPaymentId }
  );

  if (asaasPayment?.id) {
    payment = await prisma.payment.update({
      where: { id: input.payment.id },
      data: {
        asaasPaymentId: asaasPayment.id,
        paymentUrl: null,
        status: asaasStatusToPaymentStatus(asaasPayment.status)
      }
    });
  }

  if (!asaasPayment || !pix) {
    return {
      payment,
      nativeCheckout: null,
      providerError: providerError ?? "Não foi possível gerar o Pix."
    };
  }

  const updatedPayment = payment;

  return {
    payment: updatedPayment,
    nativeCheckout: {
      billingType: "PIX" as const,
      pix: {
        qrCodeBase64: pix.encodedImage,
        copyPaste: pix.payload,
        expiresAt: pix.expirationDate ?? null
      }
    },
    providerError: providerError ?? undefined
  };
}

export async function payNativeSubscriptionWithCard(input: {
  payment: Payment;
  membership: CheckoutMembership;
  user: CheckoutUser;
  planName: string;
  creditCard: AsaasCreditCardInput;
  creditCardHolderInfo: AsaasCreditCardHolderInput;
  remoteIp: string;
  installmentCount?: number;
}) {
  const documentResult = await persistUserCheckoutDocument(
    input.user.id,
    input.creditCardHolderInfo.cpfCnpj
  );
  if (!documentResult.ok) {
    return {
      payment: input.payment,
      remoteAsaasStatus: undefined as string | undefined,
      providerError: documentResult.error as string | undefined
    };
  }

  const refreshedUser = await prisma.user.findUniqueOrThrow({
    where: { id: input.user.id },
    include: { profile: true }
  });

  const customerId = await ensureAsaasCustomerForUser(refreshedUser, documentResult.cpfCnpj);
  if (!customerId) {
    return {
      payment: input.payment,
      remoteAsaasStatus: undefined as string | undefined,
      providerError: "Pagamento online indisponível no momento. Tente novamente em instantes." as
        | string
        | undefined
    };
  }

  const description = paymentDescription(input.membership, input.planName);
  const payment = await ensurePaymentDueDateForAsaas(input.payment);

  // Plano mensal no cartão: assinatura recorrente automática no Asaas.
  // O Asaas tokeniza o cartão e cobra cada ciclo sem o cliente voltar.
  if (isRecurringCardCheckout(input.membership.plan?.billingCycle, "CREDIT_CARD")) {
    return payNativeMonthlyRecurringWithCard({
      payment,
      membership: input.membership,
      customerId,
      planName: input.planName,
      description,
      creditCard: {
        ...input.creditCard,
        number: onlyDigits(input.creditCard.number)
      },
      creditCardHolderInfo: {
        ...input.creditCardHolderInfo,
        cpfCnpj: onlyDigits(input.creditCardHolderInfo.cpfCnpj),
        postalCode: onlyDigits(input.creditCardHolderInfo.postalCode),
        phone: onlyDigits(input.creditCardHolderInfo.phone)
      },
      remoteIp: input.remoteIp
    });
  }

  const { payment: asaasPayment, providerError } = await tryPayAsaasCreditCard({
    customerId,
    amountInCents: payment.amountInCents,
    dueDate: payment.dueDate,
    externalReference: payment.id,
    description,
    creditCard: {
      ...input.creditCard,
      number: onlyDigits(input.creditCard.number)
    },
    creditCardHolderInfo: {
      ...input.creditCardHolderInfo,
      cpfCnpj: onlyDigits(input.creditCardHolderInfo.cpfCnpj),
      postalCode: onlyDigits(input.creditCardHolderInfo.postalCode),
      phone: onlyDigits(input.creditCardHolderInfo.phone)
    },
    remoteIp: input.remoteIp,
    installmentCount: input.installmentCount
  });

  if (!asaasPayment) {
    return {
      payment,
      remoteAsaasStatus: undefined as string | undefined,
      providerError: (providerError ?? "Não foi possível processar o cartão.") as string | undefined
    };
  }

  const remoteStatus = asaasStatusToPaymentStatus(asaasPayment.status);
  const updatedPayment = await prisma.payment.update({
    where: { id: input.payment.id },
    data: {
      asaasPaymentId: asaasPayment.id,
      paymentUrl: null,
      ...(remoteStatus !== "CONFIRMED"
        ? {
            status: remoteStatus,
            paidAt: null
          }
        : {})
    }
  });

  return {
    payment: updatedPayment,
    remoteAsaasStatus: asaasPayment.status,
    providerError: providerError ?? undefined
  };
}

async function payNativeMonthlyRecurringWithCard(input: {
  payment: Payment;
  membership: CheckoutMembership;
  customerId: string;
  planName: string;
  description: string;
  creditCard: AsaasCreditCardInput;
  creditCardHolderInfo: AsaasCreditCardHolderInput;
  remoteIp: string;
}) {
  const existingSubscriptionId = input.membership.asaasSubscriptionId ?? null;
  const recurrenceCanceled = Boolean(input.membership.recurrenceCanceledAt);
  let subscriptionId = existingSubscriptionId;
  let subscriptionStatus = input.membership.asaasSubscriptionStatus ?? null;

  if (existingSubscriptionId && !recurrenceCanceled) {
    // Recorrência já criada (ex.: primeira cobrança recusada e cliente
    // tentando outro cartão): troca o cartão da assinatura em vez de
    // criar uma segunda recorrência para a mesma Membership.
    const updated = await tryUpdateAsaasSubscriptionCreditCard(
      existingSubscriptionId,
      buildAsaasSubscriptionCardUpdatePayload({
        creditCard: input.creditCard,
        creditCardHolderInfo: input.creditCardHolderInfo,
        remoteIp: input.remoteIp
      })
    );
    if (!updated.subscription) {
      return {
        payment: input.payment,
        remoteAsaasStatus: undefined as string | undefined,
        providerError: (updated.providerError ??
          "Não foi possível atualizar o cartão da assinatura.") as string | undefined
      };
    }
    subscriptionStatus = updated.subscription.status ?? subscriptionStatus;
  } else {
    const created = await tryCreateAsaasSubscription(
      buildAsaasSubscriptionPayload({
        customerId: input.customerId,
        amountInCents: input.payment.amountInCents,
        nextDueDate: resolveAsaasDueDate(input.payment.dueDate),
        cycle: "MONTHLY",
        description: input.description,
        externalReference: input.membership.id,
        creditCard: input.creditCard,
        creditCardHolderInfo: input.creditCardHolderInfo,
        remoteIp: input.remoteIp
      })
    );
    if (!created.subscription?.id) {
      return {
        payment: input.payment,
        remoteAsaasStatus: undefined as string | undefined,
        providerError: (created.providerError ??
          "Não foi possível criar a assinatura recorrente.") as string | undefined
      };
    }
    subscriptionId = created.subscription.id;
    subscriptionStatus = created.subscription.status ?? "ACTIVE";
  }

  if (!subscriptionId) {
    return {
      payment: input.payment,
      remoteAsaasStatus: undefined as string | undefined,
      providerError: "Não foi possível criar a assinatura recorrente." as string | undefined
    };
  }

  await prisma.membership.update({
    where: { id: input.membership.id },
    data: {
      asaasSubscriptionId: subscriptionId,
      asaasSubscriptionStatus: subscriptionStatus,
      recurrenceCanceledAt: null
    }
  });

  // Vincula a cobrança do primeiro ciclo ao Payment local. Se a listagem
  // falhar ou a cobrança ainda não existir, o webhook de cobrança (campo
  // `subscription`) faz o vínculo e ativa a Membership.
  let firstCharge: AsaasPaymentRecord | null = null;
  try {
    const charges = await listAsaasSubscriptionPayments(subscriptionId);
    firstCharge =
      charges.find((charge) => charge.id === input.payment.asaasPaymentId) ??
      charges
        .slice()
        .sort((a, b) => String(a.dueDate ?? "").localeCompare(String(b.dueDate ?? "")))[0] ??
      null;
  } catch (error) {
    console.warn("[Asaas Assinatura] Falha ao listar cobranças da assinatura:", error);
  }

  if (!firstCharge?.id) {
    return {
      payment: input.payment,
      remoteAsaasStatus: undefined as string | undefined,
      providerError:
        "Assinatura recorrente criada. Aguardando a confirmação da primeira cobrança no cartão."
    };
  }

  const remoteStatus = asaasStatusToPaymentStatus(firstCharge.status);
  const updatedPayment = await prisma.payment.update({
    where: { id: input.payment.id },
    data: {
      asaasPaymentId: firstCharge.id,
      paymentUrl: firstCharge.invoiceUrl ?? null,
      ...(remoteStatus !== "CONFIRMED" ? { status: remoteStatus, paidAt: null } : {})
    }
  });

  return {
    payment: updatedPayment,
    remoteAsaasStatus: firstCharge.status,
    providerError:
      remoteStatus === "CONFIRMED"
        ? undefined
        : "Assinatura recorrente criada. Aguardando a confirmação da cobrança no cartão."
  };
}

export function buildNativeCheckoutResponse(input: {
  membership: CheckoutMembership;
  payment: Payment;
  alreadyActive: boolean;
  nativeCheckout?: NativeCheckoutPayload | null;
  paymentProviderError?: string;
}) {
  return {
    membership: input.membership,
    payment: input.payment,
    alreadyActive: input.alreadyActive,
    nativeCheckout: input.nativeCheckout ?? undefined,
    paymentProviderError: input.paymentProviderError
  };
}

export function subscriptionLineItemName(planName: string) {
  return asaasCheckoutItemName(planName);
}
