import assert from "node:assert/strict";
import test from "node:test";
import { FALLBACK_CATALOG_PLANS, formatPlanPriceLines, resolveFunnelDisplayPlans } from "./plan-catalog";

test("fallback da home tem exatamente os dois planos reais, sem Start", () => {
  assert.deepEqual(
    FALLBACK_CATALOG_PLANS.map((plan) => plan.code),
    ["Pro", "COACH_PRO_ANNUAL"]
  );
  assert.ok(!JSON.stringify(FALLBACK_CATALOG_PLANS).includes("Start"));
});

test("fallback Pro é R$ 87,00/mês", () => {
  const pro = FALLBACK_CATALOG_PLANS[0];
  const lines = formatPlanPriceLines(pro, pro);
  assert.ok(lines.primary.includes("87"), lines.primary);
  assert.equal(lines.secondary, "/ mês");
});

test("fallback Coach é 12× R$ 108,33 ou R$ 1.300,00 à vista", () => {
  const coach = FALLBACK_CATALOG_PLANS[1];
  const lines = formatPlanPriceLines(coach, FALLBACK_CATALOG_PLANS[0]);
  assert.ok(lines.primary.includes("12×"), lines.primary);
  assert.ok(lines.primary.includes("108,33"), lines.primary);
  assert.ok(lines.secondary.includes("1.300"), lines.secondary);
});

test("funil /ativar sem resposta da API exibe fallback e marca usingFallback", () => {
  const result = resolveFunnelDisplayPlans([]);
  assert.equal(result.usingFallback, true);
  assert.deepEqual(
    result.displayPlans.map((plan) => plan.code),
    ["Pro", "COACH_PRO_ANNUAL"]
  );
});

test("funil /ativar com catálogo da API usa os planos reais, sem fallback", () => {
  const apiPlans = [{ ...FALLBACK_CATALOG_PLANS[0], priceInCents: 9700 }];
  const result = resolveFunnelDisplayPlans(apiPlans);
  assert.equal(result.usingFallback, false);
  assert.equal(result.displayPlans[0].priceInCents, 9700);
});
