-- Recorrência automática no Asaas (cartão mensal): vínculo da Membership
-- com a assinatura criada via POST /v3/subscriptions.
ALTER TABLE "memberships" ADD COLUMN "asaas_subscription_id" TEXT;
ALTER TABLE "memberships" ADD COLUMN "asaas_subscription_status" TEXT;
ALTER TABLE "memberships" ADD COLUMN "recurrence_canceled_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "memberships_asaas_subscription_id_key" ON "memberships"("asaas_subscription_id");
