import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isRetryableGetStatus } from "../api.js";
import {
  buildPlanComparison,
  normalizeCatalogPlan,
  planCountTitle,
  resolvePlanFeatureKeys,
  visibleCardBenefits
} from "./plan-catalog.js";

// Espelha o catálogo real de produção (GET /plans, 2026-12-15):
// Pro com todas as features; Coach Pro sem features registradas.
const proPlan = normalizeCatalogPlan({
  code: "Pro",
  name: "Pro",
  priceInCents: 8700,
  billingCycle: "MONTHLY",
  description: "Treino + corrida + dados em um só lugar",
  cardBenefits: [
    "Tudo do plano Start",
    "Corrida, caminhada e ciclismo com GPS",
    "Histórico completo de atividades",
    "Acompanhamento de progresso e evolução",
    "Eventos, desafios e suporte prioritário"
  ],
  isFeatured: true,
  sortOrder: 0,
  showOnFunnel: true,
  featureKeys: [
    "activity_history",
    "fixed_training_programs",
    "walking_engine",
    "running_engine",
    "cycling_engine",
    "progress_tracking"
  ]
});

const coachPlan = normalizeCatalogPlan({
  code: "COACH_PRO_ANNUAL",
  name: "Coach ATLLY Profissional",
  priceInCents: 130000,
  billingCycle: "YEARLY",
  description: "Painel coach, cadastro de alunos, estúdio de treinos e operação anual.",
  cardBenefits: [
    "Painel Coach ATLLY e estúdio de treinos",
    "Cadastro de alunos vinculados ao coach (sem plano individual)",
    "Distribuição de programas e agenda",
    "Corrida, treino ATLLY e histórico para seus alunos"
  ],
  badgeLabel: "Coach Pro",
  sortOrder: 90,
  showOnFunnel: true,
  featureKeys: []
});

describe("normalizeCatalogPlan", () => {
  it("preserva featureKeys e showOnFunnel vindos da API", () => {
    assert.deepEqual(proPlan.featureKeys, [
      "activity_history",
      "fixed_training_programs",
      "walking_engine",
      "running_engine",
      "cycling_engine",
      "progress_tracking"
    ]);
    assert.equal(proPlan.showOnFunnel, true);
  });

  it("trata featureKeys ausente como lista vazia", () => {
    const plan = normalizeCatalogPlan({ code: "x", name: "X", priceInCents: 1000 });
    assert.deepEqual(plan.featureKeys, []);
  });
});

describe("resolvePlanFeatureKeys", () => {
  it("plano sem features registradas concede todas (regra do servidor)", () => {
    assert.equal(resolvePlanFeatureKeys(coachPlan).length, 6);
  });

  it("respeita subconjunto registrado", () => {
    const restricted = normalizeCatalogPlan({
      code: "start",
      name: "Start",
      priceInCents: 4990,
      featureKeys: ["fixed_training_programs"]
    });
    assert.deepEqual(resolvePlanFeatureKeys(restricted), ["fixed_training_programs"]);
  });
});

describe("buildPlanComparison", () => {
  const rows = buildPlanComparison([proPlan, coachPlan]);
  const row = (feature: string) => rows.find((item) => item.feature === feature);

  it("marca GPS, histórico e progresso como incluídos no Pro", () => {
    assert.deepEqual(row("Corrida, caminhada e ciclismo com GPS")?.included, [true, true]);
    assert.deepEqual(row("Histórico completo de atividades")?.included, [true, true]);
    assert.deepEqual(row("Acompanhamento de progresso e evolução")?.included, [true, true]);
  });

  it("inclui ATLLY AI Coach para assinantes ativos dos dois planos", () => {
    assert.deepEqual(row("ATLLY AI Coach")?.included, [true, true]);
  });

  it("suporte prioritário segue o benefício do card (Pro sim, Coach não)", () => {
    assert.deepEqual(row("Suporte prioritário")?.included, [true, false]);
  });

  it("eventos e desafios seguem o card (Pro sim, Coach não)", () => {
    assert.deepEqual(row("Eventos e desafios")?.included, [true, false]);
  });

  it("recursos Coach têm linha própria e só valem para o plano Coach", () => {
    assert.deepEqual(row("Painel Coach ATLLY e estúdio de treinos")?.included, [false, true]);
    assert.deepEqual(
      row("Cadastro de alunos vinculados ao coach (sem plano individual)")?.included,
      [false, true]
    );
    assert.deepEqual(row("Distribuição de programas e agenda")?.included, [false, true]);
    assert.deepEqual(row("Corrida, treino ATLLY e histórico para seus alunos")?.included, [false, true]);
  });

  it("todo benefício visível dos cards aparece em alguma linha", () => {
    const catalog = [proPlan, coachPlan];
    for (const plan of catalog) {
      for (const benefit of visibleCardBenefits(plan, catalog)) {
        const covered = rows.some(
          (item) =>
            item.feature === benefit ||
            (benefit.includes("GPS") && item.feature.includes("GPS")) ||
            (benefit.includes("Histórico") && item.feature.includes("Histórico")) ||
            (benefit.includes("progresso") && item.feature.includes("progresso")) ||
            (benefit.includes("Eventos") && item.feature === "Eventos e desafios") ||
            (benefit.includes("suporte prioritário") && item.feature === "Suporte prioritário")
        );
        assert.equal(covered, true, `benefício sem linha: ${benefit}`);
      }
    }
  });

  it("não emite linhas sem lastro nos cards nem nos entitlements", () => {
    assert.equal(row("Registro de cargas e séries"), undefined);
    assert.equal(row("Avaliação física e BioCore"), undefined);
    assert.equal(row("Comunidade e desafios"), undefined);
    assert.equal(rows.some((item) => item.feature.includes("Start")), false);
  });

  it("benefício de card sem linha canônica vira linha própria", () => {
    const withExtra = normalizeCatalogPlan({
      code: "extra",
      name: "Extra",
      priceInCents: 9990,
      cardBenefits: ["Acesso a lives semanais exclusivas"],
      featureKeys: ["fixed_training_programs"]
    });
    const extraRows = buildPlanComparison([withExtra, proPlan]);
    const extra = extraRows.find((item) => item.feature === "Acesso a lives semanais exclusivas");
    assert.deepEqual(extra?.included, [true, false]);
  });

  it("plano restrito sem engines GPS não marca GPS como incluído, mesmo com o benefício no card", () => {
    const restricted = normalizeCatalogPlan({
      code: "start",
      name: "Start",
      priceInCents: 4990,
      cardBenefits: ["Corrida, caminhada e ciclismo com GPS"],
      featureKeys: ["fixed_training_programs", "running_engine"]
    });
    const restrictedRows = buildPlanComparison([restricted]);
    const gps = restrictedRows.find((item) => item.feature === "Corrida, caminhada e ciclismo com GPS");
    assert.deepEqual(gps?.included, [false]);
  });
});

describe("visibleCardBenefits", () => {
  it("remove 'Tudo do plano Start' quando Start não existe no catálogo", () => {
    const benefits = visibleCardBenefits(proPlan, [proPlan, coachPlan]);
    assert.equal(benefits.includes("Tudo do plano Start"), false);
    assert.equal(benefits.length, proPlan.cardBenefits.length - 1);
  });

  it("mantém 'Tudo do plano X' quando X existe no catálogo", () => {
    const startPlan = normalizeCatalogPlan({ code: "start", name: "Start", priceInCents: 4990 });
    const benefits = visibleCardBenefits(proPlan, [startPlan, proPlan]);
    assert.equal(benefits.includes("Tudo do plano Start"), true);
  });
});

describe("planCountTitle", () => {
  it("usa a quantidade real de planos", () => {
    assert.equal(planCountTitle(2), "Dois níveis");
    assert.equal(planCountTitle(3), "Três níveis");
    assert.equal(planCountTitle(1), "Um nível");
    assert.equal(planCountTitle(0), "Planos para cada momento");
  });
});

describe("isRetryableGetStatus", () => {
  it("repete em cold start e falha de rede/timeout", () => {
    assert.equal(isRetryableGetStatus(0), true);
    assert.equal(isRetryableGetStatus(502), true);
    assert.equal(isRetryableGetStatus(503), true);
    assert.equal(isRetryableGetStatus(504), true);
  });

  it("não repete em respostas definitivas", () => {
    assert.equal(isRetryableGetStatus(200), false);
    assert.equal(isRetryableGetStatus(400), false);
    assert.equal(isRetryableGetStatus(404), false);
    assert.equal(isRetryableGetStatus(500), false);
  });
});
