import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAsaasSubscriptionCardUpdatePayload,
  buildAsaasSubscriptionPayload,
  isRecurringCardCheckout,
  recurrenceCancelKeepsAccess,
  resolveRecurrenceMigrationEligibility,
  resolveRecurrenceMigrationNextDueDate,
  resolveRenewalPaymentAction,
  shouldSendRecurrenceMigrationInvite
} from "./asaas-subscription.utils.js";

const card = {
  holderName: "Cliente Teste",
  number: "5162306219378829",
  expiryMonth: "05",
  expiryYear: "2030",
  ccv: "318"
};
const holder = {
  name: "Cliente Teste",
  email: "cliente@example.com",
  cpfCnpj: "24971563792",
  postalCode: "89223005",
  addressNumber: "277",
  phone: "47998781877"
};

describe("buildAsaasSubscriptionPayload", () => {
  it("monta assinatura mensal no cartão conforme a API do Asaas", () => {
    const payload = buildAsaasSubscriptionPayload({
      customerId: "cus_123",
      amountInCents: 8700,
      nextDueDate: "2026-12-20",
      cycle: "MONTHLY",
      description: "Assinatura ATLLY · PRO",
      externalReference: "membership_123",
      creditCard: card,
      creditCardHolderInfo: holder,
      remoteIp: "203.0.113.10"
    });

    assert.deepEqual(payload, {
      customer: "cus_123",
      billingType: "CREDIT_CARD",
      nextDueDate: "2026-12-20",
      value: 87,
      cycle: "MONTHLY",
      description: "Assinatura ATLLY · PRO",
      externalReference: "membership_123",
      creditCard: card,
      creditCardHolderInfo: holder,
      remoteIp: "203.0.113.10"
    });
  });

  it("troca de cartão da recorrência não inclui valor nem ciclo", () => {
    const payload = buildAsaasSubscriptionCardUpdatePayload({
      creditCard: card,
      creditCardHolderInfo: holder,
      remoteIp: "203.0.113.10"
    });
    assert.deepEqual(Object.keys(payload).sort(), [
      "creditCard",
      "creditCardHolderInfo",
      "remoteIp"
    ]);
  });
});

describe("isRecurringCardCheckout", () => {
  it("mensal no cartão é recorrência automática", () => {
    assert.equal(isRecurringCardCheckout("MONTHLY", "CREDIT_CARD"), true);
  });

  it("anual no cartão e mensal no Pix não são recorrência Asaas", () => {
    assert.equal(isRecurringCardCheckout("YEARLY", "CREDIT_CARD"), false);
    assert.equal(isRecurringCardCheckout("MONTHLY", "PIX"), false);
  });
});

describe("resolveRenewalPaymentAction", () => {
  it("reutiliza Payment pendente sem vínculo no primeiro ciclo", () => {
    const action = resolveRenewalPaymentAction({
      candidates: [
        { id: "pay_1", status: "PENDING", amountInCents: 8700, asaasPaymentId: null }
      ],
      amountInCents: 8700
    });
    assert.deepEqual(action, { action: "reuse", paymentId: "pay_1" });
  });

  it("cria Payment novo no ciclo de renovação", () => {
    const action = resolveRenewalPaymentAction({
      candidates: [
        { id: "pay_1", status: "CONFIRMED", amountInCents: 8700, asaasPaymentId: "pay_asaas_1" }
      ],
      amountInCents: 8700
    });
    assert.deepEqual(action, { action: "create" });
  });

  it("não reutiliza pendente de valor diferente", () => {
    const action = resolveRenewalPaymentAction({
      candidates: [
        { id: "pay_1", status: "PENDING", amountInCents: 9700, asaasPaymentId: null }
      ],
      amountInCents: 8700
    });
    assert.deepEqual(action, { action: "create" });
  });
});

describe("recurrenceCancelKeepsAccess", () => {
  it("cancelar mantém acesso até o fim do ciclo pago", () => {
    assert.equal(
      recurrenceCancelKeepsAccess({
        membershipStatus: "ACTIVE",
        endsAt: new Date("2027-01-20T00:00:00Z"),
        now: new Date("2026-12-20T00:00:00Z")
      }),
      true
    );
  });

  it("sem ciclo pago vigente não há acesso a manter", () => {
    assert.equal(
      recurrenceCancelKeepsAccess({
        membershipStatus: "OVERDUE",
        endsAt: new Date("2026-12-01T00:00:00Z"),
        now: new Date("2026-12-20T00:00:00Z")
      }),
      false
    );
  });
});

describe("migração de clientes atuais para a recorrência", () => {
  const now = new Date("2026-12-20T12:00:00.000Z");

  it("mensal ativo no Pix migra cobrando só no vencimento do ciclo pago", () => {
    const result = resolveRecurrenceMigrationEligibility({
      billingCycle: "MONTHLY",
      membershipStatus: "ACTIVE",
      endsAt: new Date("2027-01-05T00:00:00.000Z"),
      asaasSubscriptionId: null,
      recurrenceCanceledAt: null,
      now
    });
    assert.deepEqual(result, { eligible: true, nextDueDate: "2027-01-05" });
  });

  it("vencido recente migra com primeira cobrança amanhã, sem cobrar o passado", () => {
    const result = resolveRecurrenceMigrationEligibility({
      billingCycle: "MONTHLY",
      membershipStatus: "OVERDUE",
      endsAt: new Date("2026-12-15T00:00:00.000Z"),
      asaasSubscriptionId: null,
      recurrenceCanceledAt: null,
      now
    });
    assert.deepEqual(result, { eligible: true, nextDueDate: "2026-12-21" });
    assert.equal(
      resolveRecurrenceMigrationNextDueDate(new Date("2026-12-20T00:00:00.000Z"), now),
      "2026-12-21"
    );
  });

  it("não migra anual, quem já tem recorrência ativa nem vencido antigo", () => {
    const base = {
      membershipStatus: "ACTIVE",
      endsAt: new Date("2027-01-05T00:00:00.000Z"),
      asaasSubscriptionId: null,
      recurrenceCanceledAt: null,
      now
    };
    assert.equal(
      resolveRecurrenceMigrationEligibility({ ...base, billingCycle: "YEARLY" }).eligible,
      false
    );
    assert.deepEqual(
      resolveRecurrenceMigrationEligibility({
        ...base,
        billingCycle: "MONTHLY",
        asaasSubscriptionId: "sub_123"
      }),
      { eligible: false, reason: "already_recurring" }
    );
    assert.equal(
      resolveRecurrenceMigrationEligibility({
        ...base,
        billingCycle: "MONTHLY",
        membershipStatus: "OVERDUE",
        endsAt: new Date("2026-10-01T00:00:00.000Z")
      }).eligible,
      false
    );
  });

  it("quem cancelou a recorrência pode migrar de novo", () => {
    const result = resolveRecurrenceMigrationEligibility({
      billingCycle: "MONTHLY",
      membershipStatus: "ACTIVE",
      endsAt: new Date("2027-01-05T00:00:00.000Z"),
      asaasSubscriptionId: "sub_old",
      recurrenceCanceledAt: new Date("2026-12-01T00:00:00.000Z"),
      now
    });
    assert.equal(result.eligible, true);
  });

  it("convite de migração não repete dentro de 30 dias, salvo force", () => {
    assert.equal(shouldSendRecurrenceMigrationInvite({ lastInviteAt: null, now }), true);
    assert.equal(
      shouldSendRecurrenceMigrationInvite({
        lastInviteAt: new Date("2026-12-10T00:00:00.000Z"),
        now
      }),
      false
    );
    assert.equal(
      shouldSendRecurrenceMigrationInvite({
        lastInviteAt: new Date("2026-12-10T00:00:00.000Z"),
        now,
        force: true
      }),
      true
    );
  });
});
