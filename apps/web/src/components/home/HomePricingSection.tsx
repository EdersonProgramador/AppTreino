import { Check, Minus, RotateCcw, ShieldCheck } from "lucide-react";
import {
  buildPlanComparison,
  FALLBACK_CATALOG_PLANS,
  planCountTitle,
  type CatalogPlan
} from "../../lib/plan-catalog";
import { PlanShowcaseCard } from "./PlanShowcaseCard";

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return <span className="home-telemetry-label">{children}</span>;
}

type HomePricingSectionProps = {
  plans: CatalogPlan[];
  loading: boolean;
  slowLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  monthlyBaseline: CatalogPlan | null;
  onStart: (planCode?: string) => void;
};

function isCoachPlan(plan: CatalogPlan): boolean {
  return `${plan.code} ${plan.name}`.toLowerCase().includes("coach");
}

export function HomePricingSection({
  plans,
  loading,
  slowLoading = false,
  error = null,
  onRetry,
  monthlyBaseline,
  onStart
}: HomePricingSectionProps) {
  // Preços sempre visíveis: enquanto a API não responde (ou se ela
  // falhar), exibimos os planos reais de fallback; a resposta da API
  // substitui sem apagar o conteúdo.
  const usingFallback = plans.length === 0;
  const displayPlans = usingFallback ? FALLBACK_CATALOG_PLANS : plans;
  const displayBaseline = monthlyBaseline ?? displayPlans.find((plan) => plan.billingCycle === "MONTHLY") ?? null;
  const showComparison = displayPlans.length >= 2;
  const comparisonRows = showComparison ? buildPlanComparison(displayPlans) : [];
  const hasCoachPlan = displayPlans.some(isCoachPlan);
  const title = planCountTitle(displayPlans.length);

  return (
    <section id="planos" className="home-pricing-cinema">
      <div className="home-pricing-cinema__backdrop" aria-hidden="true">
        <div className="home-pricing-cinema__glow" />
        <div className="home-pricing-cinema__grid" />
        <div className="home-pricing-cinema__scan" />
      </div>

      <div className="home-pricing-cinema__content">
        <header className="home-pricing-cinema__head">
          <SectionEyebrow>Planos ATLLY</SectionEyebrow>
          <h2 className="home-pricing-cinema__title ui-display">
            {title}. Uma evolução.
            <span className="home-pricing-cinema__title-accent">Escolha seu comando.</span>
          </h2>
          <p className="home-pricing-cinema__copy">
            Do primeiro passo à performance completa — com o ATLLY AI Coach incluído para assinantes com
            matrícula ativa. Acesso imediato após confirmação.
          </p>
        </header>

        <div className="home-plan-showcase-grid">
          {displayPlans.map((plan) => (
            <PlanShowcaseCard
              key={plan.code}
              plan={plan}
              catalogPlans={displayPlans}
              monthlyBaseline={displayBaseline}
              onActivate={() => onStart(plan.code)}
            />
          ))}
        </div>

        {usingFallback && (error || slowLoading) ? (
          <p className="home-plan-loading__hint" role="status">
            {error
              ? "Não foi possível atualizar os preços agora — exibindo os valores vigentes. "
              : "Atualizando preços… "}
            {onRetry ? (
              <button type="button" className="home-plan-retry-btn" onClick={onRetry}>
                <RotateCcw size={14} />
                Tentar novamente
              </button>
            ) : null}
          </p>
        ) : null}

        {showComparison ? (
          <div className="home-plan-comparison">
            <div className="home-plan-comparison__head">
              <SectionEyebrow>Comparativo</SectionEyebrow>
              <h3 className="home-plan-comparison__title">O que muda em cada plano</h3>
            </div>
            <p className="home-plan-comparison__scroll-hint" aria-hidden="true">
              Deslize para ver todos os planos →
            </p>
            <div className="home-plan-comparison__table-shell">
              <div
                className="home-plan-comparison__table-wrap"
                role="region"
                aria-label="Tabela comparativa de planos (rolável na horizontal em telas estreitas)"
                tabIndex={0}
              >
              <table className="home-plan-comparison__table">
                <thead>
                  <tr>
                    <th scope="col">Recurso</th>
                    {displayPlans.map((plan) => (
                      <th key={plan.code} scope="col">
                        {plan.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row">{row.feature}</th>
                      {displayPlans.map((plan, index) => {
                        const included = row.included[index] ?? false;
                        return (
                          <td key={`${row.feature}-${plan.code}`}>
                            {included ? (
                              <span className="home-plan-comparison__yes">
                                <Check size={16} aria-hidden="true" />
                                <span className="sr-only">Incluído</span>
                              </span>
                            ) : (
                              <span className="home-plan-comparison__no">
                                <Minus size={16} aria-hidden="true" />
                                <span className="sr-only">Não incluído</span>
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
            {hasCoachPlan ? (
              <p className="home-plan-comparison__note">
                Os recursos de atleta valem para o assinante de cada plano. No plano para profissionais, os
                alunos vinculados ao coach têm acesso conforme o vínculo — veja os benefícios no card do plano.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="home-pricing-trust">
          <div className="home-pricing-trust__icon" aria-hidden="true">
            <ShieldCheck size={24} />
          </div>
          <div>
            <strong>Garantia ATLLY · 7 dias</strong>
            <p>Experimente na sua rotina. Se não fizer sentido, cancele conforme as condições do plano.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
