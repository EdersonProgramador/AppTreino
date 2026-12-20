import type { FastifyInstance } from "fastify";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "../env.js";
import { prisma } from "../prisma.js";
import {
  parseAsaasDueDate,
  parseOrderExternalReference,
  parsePurchaseExternalReference,
  resolveAsaasNetAmounts
} from "./asaas.client.js";
import { applySubscriptionPaymentConfirmation, syncSubscriptionPaymentFromAsaas } from "./asaas-payment-sync.js";
import { resolveRenewalPaymentAction } from "./asaas-subscription.utils.js";
import { notifyOrderStatusChange } from "../email-notifications.js";
import {
  applyOrderStatusSideEffects,
  applyPurchaseStatusSideEffects,
  resolveOrderTimestamps,
  resolvePurchaseTimestamps
} from "./commerce.utils.js";
import type { OrderStatus, PurchaseStatus } from "@prisma/client";

export function asaasStatusToPaymentStatus(status?: string) {
  if (["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(status ?? "")) return "CONFIRMED";
  if (["OVERDUE"].includes(status ?? "")) return "OVERDUE";
  if (["REFUNDED", "REFUND_REQUESTED", "CHARGEBACK_REQUESTED", "CHARGEBACK_DISPUTE"].includes(status ?? "")) {
    return "REFUNDED";
  }
  if (["DELETED"].includes(status ?? "")) return "CANCELED";
  return "PENDING";
}

function checkoutStatusToPaymentStatus(status?: string) {
  if (status === "PAID") return "CONFIRMED";
  if (status === "CANCELLED") return "CANCELED";
  if (status === "EXPIRED") return "OVERDUE";
  return "PENDING";
}

export function shouldActivateMembership(status: string) {
  return status === "CONFIRMED";
}

function mapAsaasStatusToPurchaseStatus(status: string): PurchaseStatus | null {
  if (status === "CONFIRMED") return "CONFIRMED";
  if (status === "REFUNDED") return "REFUNDED";
  if (status === "CANCELED") return "CANCELED";
  return null;
}

function mapAsaasStatusToOrderStatus(status: string): OrderStatus | null {
  if (status === "CONFIRMED") return "CONFIRMED";
  if (status === "REFUNDED") return "REFUNDED";
  if (status === "CANCELED") return "CANCELED";
  return null;
}

export function addCycleDate(start: Date, cycle: "MONTHLY" | "YEARLY") {
  const end = new Date(start);
  if (cycle === "YEARLY") {
    end.setFullYear(end.getFullYear() + 1);
  } else {
    end.setMonth(end.getMonth() + 1);
  }
  return end;
}

const asaasWebhookSchema = z
  .object({
    event: z.string().optional(),
    payment: z
      .object({
        id: z.string().optional(),
        status: z.string().optional(),
        externalReference: z.string().optional(),
        invoiceUrl: z.string().optional(),
        bankSlipUrl: z.string().optional(),
        paymentDate: z.string().optional(),
        confirmedDate: z.string().optional(),
        value: z.union([z.number(), z.string()]).optional(),
        netValue: z.union([z.number(), z.string()]).optional(),
        dueDate: z.string().optional(),
        // Cobrança gerada por assinatura recorrente traz o id da assinatura.
        subscription: z.string().optional()
      })
      .optional(),
    subscription: z
      .object({
        id: z.string().optional(),
        status: z.string().optional(),
        externalReference: z.string().optional()
      })
      .optional(),
    checkout: z
      .object({
        id: z.string().optional(),
        status: z.string().optional(),
        externalReference: z.string().optional(),
        link: z.string().optional()
      })
      .optional()
  })
  .superRefine((data, ctx) => {
    const payment = data.payment;
    const checkout = data.checkout;
    const status = payment
      ? asaasStatusToPaymentStatus(payment.status)
      : checkoutStatusToPaymentStatus(checkout?.status);

    if (shouldActivateMembership(status) && (payment || checkout)) {
      const externalReference = payment?.externalReference ?? checkout?.externalReference;
      const asaasId = payment?.id ?? checkout?.id ?? payment?.subscription;

      if (!externalReference && !asaasId) {
        ctx.addIssue({
          code: "custom",
          path: ["payment"],
          message: "Referência externa do pagamento é obrigatória."
        });
      }
    }
  });

function requireDatabase() {
  if (!env.DATABASE_URL) {
    const error = new Error("Banco de dados não configurado para esta operação.") as Error & {
      statusCode: number;
    };
    error.statusCode = 503;
    throw error;
  }
}

function tokenMatches(candidate: unknown, expected: string): boolean {
  const candidateBuffer = Buffer.from(String(candidate ?? ""));
  const expectedBuffer = Buffer.from(expected);

  return candidateBuffer.length === expectedBuffer.length && timingSafeEqual(candidateBuffer, expectedBuffer);
}

export async function registerAsaasRoutes(app: FastifyInstance) {
  app.get("/webhooks/asaas", async (_request, reply) => {
    return reply.code(200).send({
      received: true
    });
  });

  app.get("/asaas-callback-redirect", async (request, reply) => {
    const webOrigin = env.WEB_ORIGIN.split(",")[0]?.trim() ?? env.WEB_ORIGIN;
    const incoming = new URLSearchParams(request.query as Record<string, string>);
    const safe = new URLSearchParams();
    for (const key of ["plan", "coupon", "step", "section"]) {
      const value = incoming.get(key);
      if (value) safe.set(key, value.slice(0, 64));
    }
    safe.set("asaas_callback", "1");
    return reply.redirect(`${webOrigin}/?${safe.toString()}`);
  });

  app.post("/webhooks/asaas", { config: { rateLimit: { max: 600, timeWindow: "1 minute" } } }, async (request, reply) => {
    const webhookToken = request.headers["asaas-access-token"];

    if (!env.ASAAS_WEBHOOK_TOKEN) {
      return reply.code(401).send({
        error: "Webhook do Asaas não configurado no servidor."
      });
    }

    if (!tokenMatches(webhookToken, env.ASAAS_WEBHOOK_TOKEN)) {
      return reply.code(401).send({
        error: "Invalid webhook token"
      });
    }

    requireDatabase();

    const parsed = asaasWebhookSchema.safeParse(request.body);

    if (!parsed.success) {
      request.log.warn(
        { issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) },
        "Asaas webhook payload ignored"
      );
      return reply.code(200).send({
        received: true,
        ignored: true,
        reason: "invalid_payload"
      });
    }

    const asaasPayment = parsed.data.payment;
    const checkout = parsed.data.checkout;
    const paymentId = asaasPayment?.externalReference ?? checkout?.externalReference ?? null;
    const status = asaasPayment
      ? asaasStatusToPaymentStatus(asaasPayment.status)
      : checkoutStatusToPaymentStatus(checkout?.status);
    const amountInCents =
      asaasPayment?.value != null && asaasPayment.value !== ""
        ? Math.round(Number(asaasPayment.value) * 100)
        : null;

    request.log.info(
      {
        event: parsed.data.event ?? asaasPayment?.status ?? checkout?.status ?? "unknown",
        paymentId: asaasPayment?.id ?? checkout?.id
      },
      "Asaas webhook received"
    );

    if (!paymentId && !asaasPayment?.id && !checkout?.id && !parsed.data.subscription?.id) {
      return reply.code(200).send({
        received: true
      });
    }

    const orderRefId = parseOrderExternalReference(paymentId);
    if (orderRefId) {
      const order = await prisma.order.findFirst({
        where: { id: orderRefId, deletedAt: null },
        include: { items: true, user: true }
      });
      if (!order) {
        request.log.warn({ externalReference: paymentId }, "Asaas webhook order not found");
        return reply.code(200).send({ received: true, ignored: true });
      }
      if (shouldActivateMembership(status) && amountInCents != null && amountInCents !== order.amountInCents) {
        request.log.warn(
          { orderId: order.id, expected: order.amountInCents, received: amountInCents },
          "Asaas webhook order value mismatch ignored"
        );
        return reply.code(200).send({ received: true, ignored: true, reason: "value_mismatch" });
      }
      const nextOrderStatus = mapAsaasStatusToOrderStatus(status);
      const timestamps = resolveOrderTimestamps(nextOrderStatus ?? undefined, {
        paidAt: order.paidAt,
        fulfilledAt: order.fulfilledAt
      });
      const updatedOrder = await prisma.order.update({
        where: { id: order.id },
        data: {
          ...(asaasPayment?.id || checkout?.id
            ? { asaasPaymentId: asaasPayment?.id ?? checkout?.id }
            : {}),
          paymentUrl: asaasPayment?.invoiceUrl ?? asaasPayment?.bankSlipUrl ?? checkout?.link ?? order.paymentUrl,
          ...(nextOrderStatus ? { status: nextOrderStatus, ...timestamps } : {})
        }
      });
      if (nextOrderStatus && nextOrderStatus !== order.status) {
        await applyOrderStatusSideEffects(order, order.status, nextOrderStatus);
        notifyOrderStatusChange({
          order: { ...updatedOrder, user: order.user, items: order.items },
          previousStatus: order.status,
          nextStatus: nextOrderStatus
        });
      }
      return reply.code(200).send({ received: true, orderId: updatedOrder.id });
    }

    const purchaseRefId = parsePurchaseExternalReference(paymentId);
    if (purchaseRefId || !paymentId) {
      const purchase = await prisma.purchase.findFirst({
        where: purchaseRefId
          ? { id: purchaseRefId, deletedAt: null }
          : asaasPayment?.id
            ? { asaasPaymentId: asaasPayment.id, deletedAt: null }
            : { asaasPaymentId: checkout?.id, deletedAt: null }
      });

      if (purchase) {
        if (shouldActivateMembership(status) && amountInCents != null && amountInCents !== purchase.amountInCents) {
          request.log.warn(
            { purchaseId: purchase.id, expected: purchase.amountInCents, received: amountInCents },
            "Asaas webhook purchase value mismatch ignored"
          );
          return reply.code(200).send({ received: true, ignored: true, reason: "value_mismatch" });
        }

        const nextPurchaseStatus = mapAsaasStatusToPurchaseStatus(status);
        const timestamps = resolvePurchaseTimestamps(nextPurchaseStatus ?? undefined, {
          paidAt: purchase.paidAt,
          fulfilledAt: purchase.fulfilledAt
        });

        const updatedPurchase = await prisma.purchase.update({
          where: { id: purchase.id },
          data: {
            ...(asaasPayment?.id || checkout?.id
              ? { asaasPaymentId: asaasPayment?.id ?? checkout?.id }
              : {}),
            paymentUrl: asaasPayment?.invoiceUrl ?? asaasPayment?.bankSlipUrl ?? checkout?.link ?? purchase.paymentUrl,
            ...(nextPurchaseStatus
              ? {
                  status: nextPurchaseStatus,
                  ...timestamps
                }
              : {})
          }
        });

        if (nextPurchaseStatus && nextPurchaseStatus !== purchase.status) {
          await applyPurchaseStatusSideEffects(purchase, purchase.status, nextPurchaseStatus);
        }

        return reply.code(200).send({
          received: true,
          purchaseId: updatedPurchase.id
        });
      }

      if (purchaseRefId) {
        request.log.warn(
          {
            asaasPaymentId: asaasPayment?.id ?? checkout?.id,
            externalReference: paymentId
          },
          "Asaas webhook purchase not found"
        );
        return reply.code(200).send({
          received: true,
          ignored: true
        });
      }
    }

    // Eventos de assinatura (sem cobrança): só sincroniza o status da
    // recorrência. Remover/inativar no Asaas não derruba o acesso já pago.
    const subscriptionEvent = parsed.data.subscription;
    if (!asaasPayment && !checkout && subscriptionEvent?.id) {
      const membership = await prisma.membership.findFirst({
        where: { asaasSubscriptionId: subscriptionEvent.id },
        select: { id: true, recurrenceCanceledAt: true }
      });
      if (!membership) {
        return reply.code(200).send({ received: true, ignored: true });
      }
      const eventName = parsed.data.event ?? "";
      const canceled =
        eventName.includes("DELETED") ||
        eventName.includes("INACTIVATED") ||
        subscriptionEvent.status === "INACTIVE" ||
        subscriptionEvent.status === "EXPIRED";
      await prisma.membership.update({
        where: { id: membership.id },
        data: {
          asaasSubscriptionStatus: subscriptionEvent.status ?? (canceled ? "INACTIVE" : undefined),
          ...(canceled && !membership.recurrenceCanceledAt
            ? { recurrenceCanceledAt: new Date() }
            : {})
        }
      });
      return reply.code(200).send({ received: true, membershipId: membership.id });
    }

    let payment = await prisma.payment.findFirst({
      where: paymentId && !parseOrderExternalReference(paymentId) && !parsePurchaseExternalReference(paymentId)
        ? { OR: [{ id: paymentId }, ...(asaasPayment?.id ? [{ asaasPaymentId: asaasPayment.id }] : [])] }
        : asaasPayment?.id
          ? { asaasPaymentId: asaasPayment.id }
          : { asaasPaymentId: checkout?.id },
      include: {
        membership: {
          include: {
            plan: true
          }
        }
      }
    });

    // Cobrança de ciclo da assinatura recorrente: ainda não existe Payment
    // local para este ciclo (ou o primeiro ciclo chegou antes do vínculo).
    if (!payment && asaasPayment?.subscription) {
      const membership = await prisma.membership.findFirst({
        where: { asaasSubscriptionId: asaasPayment.subscription, deletedAt: null },
        include: {
          plan: true,
          payments: {
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            take: 10
          }
        }
      });

      if (membership) {
        const action = resolveRenewalPaymentAction({
          candidates: membership.payments,
          amountInCents
        });

        if (action.action === "reuse") {
          payment = await prisma.payment.findUnique({
            where: { id: action.paymentId },
            include: { membership: { include: { plan: true } } }
          });
        } else {
          try {
            payment = await prisma.payment.create({
              data: {
                membershipId: membership.id,
                amountInCents: amountInCents ?? membership.plan.priceInCents,
                originalAmountInCents: membership.plan.priceInCents,
                dueDate: asaasPayment.dueDate
                  ? parseAsaasDueDate(asaasPayment.dueDate)
                  : new Date(),
                asaasPaymentId: asaasPayment.id ?? null,
                paymentUrl: asaasPayment.invoiceUrl ?? asaasPayment.bankSlipUrl ?? null
              },
              include: { membership: { include: { plan: true } } }
            });
          } catch (error) {
            // Webhook duplicado/concorrente: asaasPaymentId é único.
            if (asaasPayment.id) {
              payment = await prisma.payment.findFirst({
                where: { asaasPaymentId: asaasPayment.id },
                include: { membership: { include: { plan: true } } }
              });
            }
            if (!payment) throw error;
          }
        }
      }
    }

    if (!payment) {
      request.log.warn(
        {
          asaasPaymentId: asaasPayment?.id ?? checkout?.id,
          externalReference: paymentId
        },
        "Asaas webhook payment not found"
      );
      return reply.code(200).send({
        received: true,
        ignored: true
      });
    }

    if (shouldActivateMembership(status) && amountInCents != null && amountInCents < payment.amountInCents) {
      request.log.warn(
        { paymentId: payment.id, expected: payment.amountInCents, received: amountInCents },
        "Asaas webhook payment underpaid — activation blocked"
      );
      return reply.code(200).send({ received: true, ignored: true, reason: "value_below_expected" });
    }

    const asaasAmounts = resolveAsaasNetAmounts({
      value: asaasPayment?.value,
      netValue: asaasPayment?.netValue,
      fallbackGrossInCents: payment.amountInCents
    });

    try {
      const result = await applySubscriptionPaymentConfirmation(payment, {
        status: asaasPayment?.status ?? checkout?.status ?? payment.status,
        amountInCents: shouldActivateMembership(status) ? amountInCents : null,
        asaasPaymentId: asaasPayment?.id ?? checkout?.id ?? payment.asaasPaymentId,
        paymentUrl: asaasPayment?.invoiceUrl ?? asaasPayment?.bankSlipUrl ?? checkout?.link ?? payment.paymentUrl,
        paidAt: shouldActivateMembership(status)
          ? new Date(asaasPayment?.paymentDate ?? asaasPayment?.confirmedDate ?? Date.now())
          : undefined,
        ...(shouldActivateMembership(status)
          ? {
              netAmountInCents: asaasAmounts.netCents,
              providerFeeInCents: asaasAmounts.feeCents
            }
          : {})
      });

      return reply.code(200).send({
        received: true,
        paymentId: result.payment.id,
        activated: result.activated
      });
    } catch (error) {
      request.log.error({ err: error, paymentId: payment.id }, "Asaas webhook subscription sync failed");
      return reply.code(200).send({
        received: true,
        ignored: true,
        reason: "sync_failed"
      });
    }
  });
}
