import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { formatPriceInBRL } from "@app-treino/shared";
import { brand } from "../../lib/brand";
import { heroTrustItems } from "../../lib/home-content";
import {
  formatPlanPriceLines,
  getCheckoutMinimumAmountMessage,
  getDefaultPlanCode,
  getEffectivePriceCents,
  getMonthlyBaseline,
  isCheckoutEligiblePlan,
  planAllowsCreditCardCheckout,
  planHasPromoDiscount,
  resolveFunnelDisplayPlans,
  resolvePlanCodeInCatalog,
  visibleCardBenefits,
  type CatalogPlan
} from "../../lib/plan-catalog";
import { NativeCheckoutPayment, type NativeBillingType } from "./NativeCheckoutPayment";
import type { CheckoutSessionResponse, NativeCheckoutPayload, PaymentRow } from "../../types/shared";

export type BillingType = "BOLETO" | "CREDIT_CARD" | "PIX" | "UNDEFINED";

type SubscriptionFunnelPanelProps = {
  step: 1 | 2 | 3;
  plans: CatalogPlan[];
  plansLoading?: boolean;
  plansError?: string | null;
  onRetryPlans?: () => void;
  monthlyBaseline?: CatalogPlan | null;
  selectedPlanCode: string;
  onSelectPlan: (code: string) => void;
  billingType: BillingType;
  onBillingTypeChange: (value: BillingType) => void;
  checkoutLoading?: boolean;
  pendingPayment?: PaymentRow | null;
  nativeCheckout?: NativeCheckoutPayload | null;
  checkoutToken?: string | null;
  payerName?: string | null;
  payerEmail?: string | null;
  payerPhone?: string | null;
  payerDocument?: string | null;
  error?: string | null;
  onContinuePlan?: () => void;
  onPrepareCheckout?: (input?: { cpfCnpj?: string }) => void;
  onCheckoutSessionResponse?: (response: CheckoutSessionResponse) => void;
  onPaymentConfirmed?: () => void;
  onCheckoutError?: (message: string) => void;
  onConfirmSandbox?: () => void;
  showSandbox?: boolean;
  showPaymentStep?: boolean;
  onBackToAccount?: () => void;
  accountSlot?: ReactNode;
  couponCode?: string | null;
  /** Cupom da URL/intent ainda em validação ou aguardando plano compatível. */
  stagedCouponCode?: string | null;
  couponDraft?: string;
  onCouponDraftChange?: (value: string) => void;
  onApplyCoupon?: () => void;
  onRemoveCoupon?: () => void;
  couponFeedback?: string | null;
  couponApplying?: boolean;
  couponValidForSelection?: boolean | null;
  rejectedCouponCode?: string | null;
  onRejectedCouponDismissed?: () => void;
  selectedPlanHasDiscount?: boolean;
  /** Indicador visual (pode divergir de `step` quando conta já existe no app aluno). */
  stepIndicator?: 1 | 2 | 3;
  variant?: "activate" | "student";
  planStageEyebrow?: string | null;
  planStageTitle?: string;
  planStageCopy?: string;
  /** No app aluno: plano primeiro, pagamento só após continuar. */
  sequentialCheckout?: boolean;
  paymentStageOpen?: boolean;
  onOpenPaymentStage?: () => void;
};

const STEPS = [
  { id: 1, label: "Plano" },
  { id: 2, label: "Conta" },
  { id: 3, label: "Pagamento" }
] as const;

function toNativeBillingType(value: BillingType): NativeBillingType | null {
  if (value === "CREDIT_CARD") return "CREDIT_CARD";
  if (value === "PIX") return "PIX";
  return null;
}

function PlanCard({
  plan,
  catalogPlans,
  monthlyBaseline,
  selected,
  onSelect
}: {
  plan: CatalogPlan;
  catalogPlans: CatalogPlan[];
  monthlyBaseline: CatalogPlan | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const priceLines = formatPlanPriceLines(plan, monthlyBaseline);
  const visibleBenefits = visibleCardBenefits(plan, catalogPlans);
  const benefits = visibleBenefits.length > 0 ? visibleBenefits : ["Acesso completo ao ecossistema ATLLY"];
  const featured = plan.isFeatured || Boolean(plan.badgeLabel);
  const minimumMessage = getCheckoutMinimumAmountMessage(plan);
  const hasPromoPrice = Boolean(priceLines.anchor);

  return (
    <button
      type="button"
      className={`activate-plan-card${featured ? " is-featured" : ""}${selected ? " is-selected" : ""}${minimumMessage ? " is-below-minimum" : ""}${hasPromoPrice ? " has-promo-price" : ""}${plan.badgeLabel ? " has-badge" : ""}`}
      onClick={onSelect}
    >
      {plan.badgeLabel ? <span className="activate-plan-card__badge">{plan.badgeLabel}</span> : null}
      <div className="activate-plan-card__head">
        <strong>{plan.name}</strong>
        {plan.description ? <span>{plan.description}</span> : null}
      </div>
      <div className="activate-plan-card__price">
        {priceLines.anchor ? <span className="activate-plan-card__anchor">{priceLines.anchor}</span> : null}
        <div className="activate-plan-card__price-main">
          <span className="activate-plan-card__amount">{priceLines.primary}</span>
          <span className="activate-plan-card__cycle">{priceLines.secondary}</span>
        </div>
        {priceLines.discountLabel ? <span className="activate-plan-card__discount">{priceLines.discountLabel}</span> : null}
        {minimumMessage ? <span className="activate-plan-card__minimum">{minimumMessage}</span> : null}
      </div>
      <ul className="activate-plan-perks">
        {benefits.map((perk) => (
          <li key={perk}>
            <Check size={14} />
            <span>{perk}</span>
          </li>
        ))}
      </ul>
    </button>
  );
}

export function SubscriptionFunnelPanel({
  step,
  plans,
  plansLoading,
  plansError = null,
  onRetryPlans,
  monthlyBaseline = null,
  selectedPlanCode,
  onSelectPlan,
  billingType,
  onBillingTypeChange,
  checkoutLoading,
  pendingPayment,
  nativeCheckout = null,
  checkoutToken,
  payerName,
  payerEmail,
  payerPhone,
  payerDocument,
  error,
  onContinuePlan,
  onPrepareCheckout,
  onCheckoutSessionResponse,
  onPaymentConfirmed,
  onCheckoutError,
  onConfirmSandbox,
  showSandbox,
  showPaymentStep = false,
  onBackToAccount,
  accountSlot,
  couponCode,
  stagedCouponCode = null,
  couponDraft = "",
  onCouponDraftChange,
  onApplyCoupon,
  onRemoveCoupon,
  couponFeedback,
  couponApplying = false,
  couponValidForSelection = false,
  rejectedCouponCode = null,
  onRejectedCouponDismissed,
  selectedPlanHasDiscount = false,
  stepIndicator,
  variant = "activate",
  planStageEyebrow,
  planStageTitle,
  planStageCopy,
  sequentialCheckout = false,
  paymentStageOpen = false,
  onOpenPaymentStage
}: SubscriptionFunnelPanelProps) {
  const progressStep = stepIndicator ?? step;
  const resolvedPlanEyebrow =
    planStageEyebrow === null
      ? null
      : planStageEyebrow ?? (variant === "student" ? "Plano ATLLY" : "Passo 1 de 3 · Plano");
  const resolvedPlanTitle = planStageTitle ?? "Escolha seu plano";
  const resolvedPlanCopy =
    planStageCopy ??
    (variant === "student"
      ? "Corrida, outdoor e catálogo de treinos após confirmação do pagamento."
      : "Acesso imediato após confirmação do pagamento.");
  // Preços sempre visíveis (mesmo mecanismo da home): sem resposta da
  // API, exibimos o fallback real; a seleção é permitida, mas a
  // continuação/checkout só liberam com o catálogo confirmado pela API,
  // para nunca concluir compra com dado de fallback divergente.
  const { displayPlans, usingFallback } = resolveFunnelDisplayPlans(plans);
  const displayMonthlyBaseline = monthlyBaseline ?? getMonthlyBaseline(displayPlans);
  const resolvedSelectedPlanCode = resolvePlanCodeInCatalog(selectedPlanCode, displayPlans);
  const effectiveSelectedPlanCode = displayPlans.some((plan) => plan.code === resolvedSelectedPlanCode)
    ? resolvedSelectedPlanCode
    : getDefaultPlanCode(displayPlans);
  const selectedPlan = displayPlans.find((plan) => plan.code === effectiveSelectedPlanCode) ?? null;
  const showPlanSection = (step === 1 || showPaymentStep) && (!sequentialCheckout || !paymentStageOpen);
  const showPaymentSection =
    Boolean(showPaymentStep && step === 3 && selectedPlan && checkoutToken) &&
    !usingFallback &&
    (!sequentialCheckout || paymentStageOpen);
  const selectedPlanCheckoutError = selectedPlan ? getCheckoutMinimumAmountMessage(selectedPlan) : null;
  const canCheckoutSelectedPlan =
    !usingFallback && selectedPlan ? isCheckoutEligiblePlan(selectedPlan) : false;
  const couponBlocksCheckout = Boolean(stagedCouponCode) && couponValidForSelection === null;
  const resolvedSelectedPlanHasDiscount = selectedPlanHasDiscount || planHasPromoDiscount(selectedPlan);
  const nativeBillingType = toNativeBillingType(billingType);
  const selectedPlanAllowsCreditCard = planAllowsCreditCardCheckout(selectedPlan);
  const visibleCouponCode = couponCode ?? stagedCouponCode;
  const showRejectedCouponRow = Boolean(rejectedCouponCode);
  const showAppliedCouponRow =
    showRejectedCouponRow ||
    Boolean(stagedCouponCode && (couponValidForSelection === true || couponValidForSelection === null));
  const couponStatusClass = showRejectedCouponRow
    ? " is-rejected"
    : couponValidForSelection === null
      ? " is-validating"
      : couponValidForSelection === true
        ? " is-applied"
        : "";
  const couponFeedbackIsError = Boolean(
    couponFeedback && (showRejectedCouponRow || couponFeedback.toLowerCase().includes("inválido") || couponFeedback.includes("não vale"))
  );

  useEffect(() => {
    if (!rejectedCouponCode) return;
    const timer = window.setTimeout(() => onRejectedCouponDismissed?.(), 1400);
    return () => window.clearTimeout(timer);
  }, [onRejectedCouponDismissed, rejectedCouponCode]);

  useEffect(() => {
    if (!selectedPlan || selectedPlanAllowsCreditCard || billingType !== "CREDIT_CARD") return;
    onBillingTypeChange("PIX");
  }, [billingType, onBillingTypeChange, selectedPlan, selectedPlanAllowsCreditCard]);

  return (
    <div className={`activate-funnel-panel${variant === "student" ? " is-student-portal" : ""}`}>
      <div className="activate-funnel-steps" aria-label="Progresso da ativação">
        {STEPS.map((item) => (
          <div
            key={item.id}
            className={`activate-funnel-step${progressStep >= item.id ? " is-active" : ""}${progressStep === item.id ? " is-current" : ""}`}
          >
            <span className="activate-funnel-step__dot">{item.id}</span>
            <span className="activate-funnel-step__label">{item.label}</span>
          </div>
        ))}
      </div>

      {error ? <div className="activate-funnel-error">{error}</div> : null}

      {showPlanSection ? (
        <section className="activate-plan-stage">
          <header className="activate-plan-stage__head">
            {resolvedPlanEyebrow ? <span className="home-telemetry-label">{resolvedPlanEyebrow}</span> : null}
            <h2 className="activate-plan-stage__title">{resolvedPlanTitle}</h2>
            <p className="activate-plan-stage__copy">{resolvedPlanCopy}</p>
          </header>

          <div className="activate-plan-grid" aria-busy={usingFallback && plansLoading ? true : undefined}>
            {displayPlans.map((plan) => (
              <PlanCard
                key={plan.code}
                plan={plan}
                catalogPlans={displayPlans}
                monthlyBaseline={displayMonthlyBaseline}
                selected={effectiveSelectedPlanCode === plan.code}
                onSelect={() => onSelectPlan(plan.code)}
              />
            ))}
          </div>

          {usingFallback ? (
            <p className="activate-plan-loading activate-plan-fallback-hint" role="status">
              {plansLoading
                ? "Atualizando preços…"
                : plansError
                  ? "Não foi possível atualizar os preços agora — exibindo os valores vigentes. A ativação libera assim que a confirmação voltar."
                  : "Confirmando os preços para liberar a ativação."}{" "}
              {!plansLoading && onRetryPlans ? (
                <button type="button" className="activate-plan-retry" onClick={onRetryPlans}>
                  Tentar novamente
                </button>
              ) : null}
            </p>
          ) : null}

          {(step === 1 || showPaymentStep) && onApplyCoupon && onCouponDraftChange ? (
            <div className="activate-coupon-box">
              {showAppliedCouponRow && (showRejectedCouponRow ? rejectedCouponCode : visibleCouponCode) ? (
                <div className="activate-coupon-applied-row">
                  <span className={`activate-coupon-applied${couponStatusClass}`}>
                    Cupom <strong>{showRejectedCouponRow ? rejectedCouponCode : visibleCouponCode}</strong>{" "}
                    {showRejectedCouponRow ? "inválido" : couponValidForSelection === null ? "validando…" : "aplicado"}
                  </span>
                  {onRemoveCoupon && couponValidForSelection === true ? (
                    <button type="button" className="activate-coupon-apply" onClick={onRemoveCoupon}>
                      Remover
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="activate-coupon-field">
                  <span className="activate-coupon-field__hint">Tem um cupom?</span>
                  <div className="activate-coupon-field__row">
                    <input
                      value={couponDraft}
                      onChange={(event) => onCouponDraftChange(event.target.value.toUpperCase())}
                      placeholder="Código"
                      autoComplete="off"
                      aria-label="Código do cupom"
                      disabled={couponApplying}
                    />
                    <button
                      type="button"
                      className="activate-coupon-apply"
                      onClick={onApplyCoupon}
                      disabled={couponApplying || !couponDraft.trim()}
                    >
                      {couponApplying ? "…" : "Aplicar"}
                    </button>
                  </div>
                </div>
              )}
              {couponFeedback && !showRejectedCouponRow ? (
                <p className={`activate-coupon-feedback${couponFeedbackIsError ? " is-error" : ""}`}>{couponFeedback}</p>
              ) : null}
            </div>
          ) : null}

          {step === 1 && onContinuePlan ? (
            <>
              {selectedPlanCheckoutError ? <p className="activate-coupon-feedback is-error">{selectedPlanCheckoutError}</p> : null}
              <button
                type="button"
                className="ui-btn-primary activate-funnel-cta"
                onClick={onContinuePlan}
                disabled={!selectedPlan || !canCheckoutSelectedPlan}
              >
                Ativar agora
                <ArrowRight size={18} />
              </button>
            </>
          ) : null}

          {sequentialCheckout && !paymentStageOpen && showPaymentStep && step === 3 ? (
            <>
              {selectedPlanCheckoutError ? <p className="activate-coupon-feedback is-error">{selectedPlanCheckoutError}</p> : null}
              <button
                type="button"
                className="ui-btn-primary activate-funnel-cta"
                onClick={() => onOpenPaymentStage?.()}
                disabled={!selectedPlan || !canCheckoutSelectedPlan || !onOpenPaymentStage}
              >
                Continuar para pagamento
                <ArrowRight size={18} />
              </button>
            </>
          ) : null}
        </section>
      ) : null}

      {step === 2 && accountSlot ? (
        <section className="activate-account-stage">
          <header className="activate-plan-stage__head">
            <span className="home-telemetry-label">Passo 2 de 3 · Conta</span>
            <h2 className="activate-plan-stage__title">Crie sua conta ou entre</h2>
            <p className="activate-plan-stage__copy">
              Plano selecionado:{" "}
              <strong>
                {selectedPlan
                  ? `${selectedPlan.name} · ${formatPriceInBRL(getEffectivePriceCents(selectedPlan))}`
                  : "—"}
              </strong>
            </p>
          </header>
          {accountSlot}
        </section>
      ) : null}

      {showPaymentSection && selectedPlan && checkoutToken ? (
        <section className="activate-payment-stage">
          <header className="activate-plan-stage__head">
            <span className="home-telemetry-label">{variant === "student" ? "Pagamento" : "Passo 3 de 3 · Pagamento"}</span>
            <h2 className="activate-plan-stage__title">
              {variant === "student" ? "Finalize sua assinatura" : "Finalize sua ativação"}
            </h2>
            <p className="activate-plan-stage__copy">
              Pagamento 100% {brand.name}
              {selectedPlanAllowsCreditCard ? " · Pix ou cartão de crédito na mesma tela." : " · Pix na mesma tela."}
            </p>
          </header>

          <NativeCheckoutPayment
            token={checkoutToken}
            planName={selectedPlan.name}
            amountInCents={pendingPayment?.amountInCents ?? getEffectivePriceCents(selectedPlan)}
            billingCycle={selectedPlan.billingCycle}
            payment={pendingPayment ?? null}
            nativeCheckout={nativeCheckout}
            billingType={nativeBillingType}
            onBillingTypeChange={(value) => onBillingTypeChange(value)}
            loading={Boolean(checkoutLoading)}
            prepareDisabled={!canCheckoutSelectedPlan || couponBlocksCheckout}
            defaultEmail={payerEmail}
            defaultPhone={payerPhone}
            defaultName={payerName}
            defaultDocument={payerDocument}
            onPrepareCheckout={onPrepareCheckout}
            onSessionResponse={(response) => onCheckoutSessionResponse?.(response)}
            onPaymentConfirmed={() => onPaymentConfirmed?.()}
            onError={(message) => onCheckoutError?.(message)}
          />

          {couponBlocksCheckout ? (
            <p className="activate-coupon-feedback">Aguarde a validação do cupom para gerar o pagamento.</p>
          ) : null}

          {showSandbox && onConfirmSandbox ? (
            <button type="button" className="ui-btn-secondary activate-funnel-secondary" onClick={onConfirmSandbox} disabled={Boolean(checkoutLoading)}>
              Finalizar sandbox (dev)
            </button>
          ) : null}

          {onBackToAccount ? (
            <button type="button" className="activate-back-step" onClick={onBackToAccount}>
              {sequentialCheckout ? "← Voltar para o plano" : "← Voltar para Conta"}
            </button>
          ) : null}
        </section>
      ) : null}

      <div className="activate-funnel-trust">
        {heroTrustItems.slice(0, 3).map((item) => (
          <span key={item}>
            <Check size={12} />
            {item}
          </span>
        ))}
      </div>

      <div className="activate-funnel-guarantee">
        <strong>Garantia {brand.name} · 7 dias</strong>
        <span>Experimente na sua rotina. Cancele conforme as condições se não fizer sentido.</span>
      </div>

      <div className="activate-funnel-ai-note">
        <Sparkles size={16} />
        <span>
          Inclui {brand.aiCoach} para assinantes com matrícula ativa · treinos, corrida e performance em um
          único sistema.
        </span>
      </div>
    </div>
  );
}
