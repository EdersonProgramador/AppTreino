import { formatPriceInBRL, PLAN_FEATURE_KEYS, type PlanFeatureKey } from "@app-treino/shared";

export type CatalogPlan = {
  id?: string;
  code: string;
  name: string;
  priceInCents: number;
  billingCycle: "MONTHLY" | "YEARLY";
  description?: string | null;
  cardBenefits: string[];
  badgeLabel?: string | null;
  isFeatured: boolean;
  sortOrder: number;
  showOnFunnel?: boolean;
  /** Entitlements do plano vindos da API (`PlanFeature`). Ausente/vazio = sem restrição registrada. */
  featureKeys?: string[];
  couponId?: string | null;
  couponCode?: string | null;
  originalPriceInCents?: number;
  effectivePriceInCents?: number;
  discountInCents?: number;
};


/**
 * Planos reais exibidos de imediato na home enquanto a API responde
 * (e mantidos se ela falhar/demorar — ex.: cold start). Espelham o
 * catálogo de produção verificado em 2026-12-30; assim que a API
 * responde, os dados dela substituem este fallback. O checkout
 * continua sempre validado pela API — nada é cobrado daqui.
 * Não existe plano Start.
 */
export const FALLBACK_CATALOG_PLANS: CatalogPlan[] = [
  {
    code: "Pro",
    name: "Pro",
    priceInCents: 8700,
    billingCycle: "MONTHLY",
    description: "Treino + corrida + dados em um só lugar",
    cardBenefits: [
      "Treino, corrida, caminhada e ciclismo com GPS",
      "Histórico completo de atividades",
      "Acompanhamento de progresso e evolução",
      "ATLLY AI Coach incluído com matrícula ativa",
      "Eventos, desafios e suporte prioritário"
    ],
    badgeLabel: null,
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
  },
  {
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
    isFeatured: false,
    sortOrder: 90,
    showOnFunnel: true,
    featureKeys: []
  }
];

/**
 * Planos exibidos no funil (/ativar): enquanto a API não responde (ou
 * se ela falhar), o fallback real fica visível; a resposta da API
 * substitui. `usingFallback` bloqueia a conclusão da compra — seleção
 * é permitida, checkout só com catálogo confirmado pela API.
 */
export function resolveFunnelDisplayPlans(plans: CatalogPlan[]): {
  displayPlans: CatalogPlan[];
  usingFallback: boolean;
} {
  if (plans.length > 0) return { displayPlans: plans, usingFallback: false };
  return { displayPlans: FALLBACK_CATALOG_PLANS, usingFallback: true };
}

export const ASAAS_MIN_CHECKOUT_CENTS = 500;
export const MAX_ANNUAL_CARD_INSTALLMENTS = 12;

export function planAllowsCreditCardCheckout(plan: Pick<CatalogPlan, "billingCycle"> | null | undefined) {
  // Mensal: cartão com cobrança automática recorrente. Anual: parcelável.
  return plan?.billingCycle === "YEARLY" || plan?.billingCycle === "MONTHLY";
}

export function planIsRecurringCardCheckout(plan: Pick<CatalogPlan, "billingCycle"> | null | undefined) {
  return plan?.billingCycle === "MONTHLY";
}

export function listAnnualInstallmentCounts(amountInCents: number, max = MAX_ANNUAL_CARD_INSTALLMENTS) {
  const counts = [1];
  for (let installmentCount = 2; installmentCount <= max; installmentCount += 1) {
    const installmentValueCents = Math.ceil(amountInCents / installmentCount);
    if (installmentValueCents >= ASAAS_MIN_CHECKOUT_CENTS) {
      counts.push(installmentCount);
    }
  }
  return counts;
}

export function formatCardInstallmentLabel(installmentCount: number, amountInCents: number) {
  if (installmentCount === 1) {
    return `À vista — ${formatPriceInBRL(amountInCents)}`;
  }

  const installmentValueCents = Math.ceil(amountInCents / installmentCount);
  return `${installmentCount}× de ${formatPriceInBRL(installmentValueCents)} (total ${formatPriceInBRL(amountInCents)})`;
}

export function defaultAnnualInstallmentCount(amountInCents: number) {
  const available = listAnnualInstallmentCounts(amountInCents);
  return available.includes(MAX_ANNUAL_CARD_INSTALLMENTS)
    ? MAX_ANNUAL_CARD_INSTALLMENTS
    : available[available.length - 1] ?? 1;
}

export function isCheckoutEligiblePlan(plan: CatalogPlan): boolean {
  return getEffectivePriceCents(plan) >= ASAAS_MIN_CHECKOUT_CENTS;
}

export function getCheckoutMinimumAmountMessage(plan: CatalogPlan): string | null {
  const amount = getEffectivePriceCents(plan);
  if (amount >= ASAAS_MIN_CHECKOUT_CENTS) return null;
  return `Pagamento online exige no mínimo ${formatPriceInBRL(ASAAS_MIN_CHECKOUT_CENTS)}. Este plano está em ${formatPriceInBRL(amount)}.`;
}

export function getEffectivePriceCents(plan: CatalogPlan): number {
  return plan.effectivePriceInCents ?? plan.priceInCents;
}

export function planHasPromoDiscount(plan: CatalogPlan | null | undefined): boolean {
  if (!plan) return false;
  return (plan.discountInCents ?? 0) > 0 && getEffectivePriceCents(plan) < getOriginalPriceCents(plan);
}

export function buildCatalogCouponQuery(appliedCoupon: string | null | undefined): string | null {
  if (!appliedCoupon?.trim()) return null;
  return appliedCoupon.trim().toUpperCase();
}

export function couponAppliesToAnyCatalogPlan(allPlans: CatalogPlan[]): boolean {
  return allPlans.some((plan) => planHasPromoDiscount(plan));
}

export function evaluateCouponForSelectedPlan(
  appliedCoupon: string | null | undefined,
  selectedPlanCode: string | null | undefined,
  allPlans: CatalogPlan[],
  options: { couponCatalogReady: boolean; loadedCouponCode: string | null }
): { pending: true } | { pending: false; valid: boolean; feedback: string | null; appliesElsewhere: boolean } {
  if (!options.couponCatalogReady) return { pending: true };

  const expectedCoupon = appliedCoupon?.trim().toUpperCase() || null;
  if (expectedCoupon && options.loadedCouponCode !== expectedCoupon) return { pending: true };

  if (!expectedCoupon) {
    return { pending: false, valid: false, feedback: null, appliesElsewhere: false };
  }

  const planCode = resolvePlanCodeInCatalog(selectedPlanCode, allPlans) || selectedPlanCode || "";
  const plan = allPlans.find((item) => item.code === planCode) ?? null;
  const valid = Boolean(plan && planHasPromoDiscount(plan));
  const appliesElsewhere = !valid && couponAppliesToAnyCatalogPlan(allPlans);

  return {
    pending: false,
    valid,
    appliesElsewhere,
    feedback: valid ? null : "Cupom inválido."
  };
}

export type CouponValidationState = {
  appliedCoupon: string | null;
  couponValidForSelection: boolean | null;
  couponApplying: boolean;
  couponFeedback: string | null;
  clearedInvalidCoupon: boolean;
  rejectedCouponCode: string | null;
};

/** Valida cupom após catálogo carregar; só remove códigos inexistentes. */
export function resolveCouponValidationState(
  appliedCoupon: string | null | undefined,
  selectedPlanCode: string | null | undefined,
  allPlans: CatalogPlan[],
  options: { couponCatalogReady: boolean; loadedCouponCode: string | null }
): CouponValidationState {
  const normalizedCoupon = appliedCoupon?.trim().toUpperCase() || null;

  if (!normalizedCoupon) {
    return {
      appliedCoupon: null,
      couponValidForSelection: false,
      couponApplying: false,
      couponFeedback: null,
      clearedInvalidCoupon: false,
      rejectedCouponCode: null
    };
  }

  const result = evaluateCouponForSelectedPlan(normalizedCoupon, selectedPlanCode, allPlans, options);
  if (result.pending) {
    return {
      appliedCoupon: normalizedCoupon,
      couponValidForSelection: null,
      couponApplying: true,
      couponFeedback: null,
      clearedInvalidCoupon: false,
      rejectedCouponCode: null
    };
  }

  if (!result.valid) {
    return {
      appliedCoupon: null,
      couponValidForSelection: false,
      couponApplying: false,
      couponFeedback: result.feedback ?? "Cupom inválido.",
      clearedInvalidCoupon: true,
      rejectedCouponCode: normalizedCoupon
    };
  }

  return {
    appliedCoupon: normalizedCoupon,
    couponValidForSelection: true,
    couponApplying: false,
    couponFeedback: null,
    clearedInvalidCoupon: false,
    rejectedCouponCode: null
  };
}

export function clearPlanPromoDisplay(plan: CatalogPlan): CatalogPlan {
  const original = getOriginalPriceCents(plan);
  return {
    ...plan,
    effectivePriceInCents: original,
    discountInCents: 0,
    couponCode: null
  };
}

/**
 * Exibe preços no funil de checkout.
 * Regra: cupom é exclusivo por plano — só o card SELECIONADO pode mostrar desconto,
 * e somente após validação (couponValidForSelection === true).
 */
export function plansForCouponDisplay(
  plans: CatalogPlan[],
  selectedPlanCode: string | null | undefined,
  options?: { appliedCoupon?: string | null; couponValidForSelection?: boolean | null }
): CatalogPlan[] {
  const resolvedSelectedCode =
    resolvePlanCodeInCatalog(selectedPlanCode, plans) || selectedPlanCode?.trim() || "";

  const couponActive = Boolean(options?.appliedCoupon?.trim());
  const couponConfirmedOnSelection = options?.couponValidForSelection === true;

  return plans.map((plan) => {
    const isSelected = plan.code === resolvedSelectedCode;
    const mayShowPromo =
      isSelected && (!couponActive || couponConfirmedOnSelection) && planHasPromoDiscount(plan);
    return mayShowPromo ? plan : clearPlanPromoDisplay(plan);
  });
}

export function getOriginalPriceCents(plan: CatalogPlan): number {
  return plan.originalPriceInCents ?? plan.priceInCents;
}

export function normalizeCatalogPlan(plan: Partial<CatalogPlan> & Pick<CatalogPlan, "code" | "name" | "priceInCents">): CatalogPlan {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    priceInCents: plan.priceInCents,
    billingCycle: plan.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY",
    description: plan.description ?? null,
    cardBenefits: Array.isArray(plan.cardBenefits) ? plan.cardBenefits.filter(Boolean) : [],
    badgeLabel: plan.badgeLabel ?? null,
    isFeatured: Boolean(plan.isFeatured),
    sortOrder: typeof plan.sortOrder === "number" ? plan.sortOrder : 0,
    showOnFunnel: plan.showOnFunnel !== false,
    featureKeys: Array.isArray(plan.featureKeys)
      ? plan.featureKeys.filter((key): key is string => typeof key === "string" && key.trim().length > 0)
      : [],
    couponId: plan.couponId ?? null,
    couponCode: plan.couponCode ?? null,
    originalPriceInCents: plan.originalPriceInCents ?? plan.priceInCents,
    effectivePriceInCents: plan.effectivePriceInCents ?? plan.priceInCents,
    discountInCents: plan.discountInCents ?? 0
  };
}

export function sortCatalogPlans(plans: CatalogPlan[]): CatalogPlan[] {
  return [...plans].sort((left, right) => left.sortOrder - right.sortOrder || left.priceInCents - right.priceInCents);
}

export function getFunnelPlans(plans: CatalogPlan[]): CatalogPlan[] {
  return sortCatalogPlans(plans.filter((plan) => plan.showOnFunnel !== false));
}

export function getMonthlyBaseline(plans: CatalogPlan[]): CatalogPlan | null {
  return sortCatalogPlans(plans).find((plan) => plan.billingCycle === "MONTHLY") ?? null;
}

export function getAnnualSavingsCents(plan: CatalogPlan, monthlyBaseline: CatalogPlan | null): number {
  if (plan.billingCycle !== "YEARLY" || !monthlyBaseline) return 0;
  return Math.max(0, monthlyBaseline.priceInCents * 12 - plan.priceInCents);
}

/** Mapeia ?plan=97 ou código parcial para o code real do catálogo. */
export function resolvePlanCodeInCatalog(planRef: string | null | undefined, plans: CatalogPlan[]): string {
  const ref = planRef?.trim();
  if (!ref) return "";
  if (plans.some((plan) => plan.code === ref)) return ref;

  const numeric = Number(ref.replace(",", "."));
  if (Number.isFinite(numeric) && numeric > 0) {
    const asCents = numeric >= 100 ? Math.round(numeric) : Math.round(numeric * 100);
    const match = plans.find(
      (plan) =>
        plan.priceInCents === asCents ||
        getEffectivePriceCents(plan) === asCents ||
        Math.round(plan.priceInCents / 100) === Math.round(asCents / 100)
    );
    if (match) return match.code;
  }

  return ref;
}

export function getDefaultPlanCode(plans: CatalogPlan[], preferredCode?: string | null): string {
  const visible = getFunnelPlans(plans);
  const eligible = visible.filter(isCheckoutEligiblePlan);
  const pool = eligible.length > 0 ? eligible : visible;

  if (preferredCode && pool.some((plan) => plan.code === preferredCode)) {
    return preferredCode;
  }
  const featured = pool.find((plan) => plan.isFeatured);
  if (featured) return featured.code;
  const yearly = pool.find((plan) => plan.billingCycle === "YEARLY");
  if (yearly) return yearly.code;
  return pool[0]?.code ?? "monthly";
}

export function formatPlanPriceLines(plan: CatalogPlan, monthlyBaseline: CatalogPlan | null) {
  const listPrice = getOriginalPriceCents(plan);
  const effectivePrice = getEffectivePriceCents(plan);
  const hasCouponDiscount = (plan.discountInCents ?? 0) > 0 && effectivePrice < listPrice;

  if (plan.billingCycle === "YEARLY") {
    const baselineMonthly = monthlyBaseline ? getEffectivePriceCents(monthlyBaseline) : 0;
    const anchorCents = baselineMonthly ? baselineMonthly * 12 : listPrice;
    const savingsCents = hasCouponDiscount
      ? listPrice - effectivePrice
      : getAnnualSavingsCents({ ...plan, priceInCents: listPrice }, monthlyBaseline);
    const installmentCents = Math.round(effectivePrice / 12);
    return {
      primary: `12× ${formatPriceInBRL(installmentCents)}`,
      secondary: `ou ${formatPriceInBRL(effectivePrice)} à vista${savingsCents > 0 ? ` · economize ${formatPriceInBRL(savingsCents)}` : ""}`,
      anchor: hasCouponDiscount || (anchorCents > 0 && savingsCents > 0) ? formatPriceInBRL(hasCouponDiscount ? listPrice : anchorCents) : null,
      discountLabel: hasCouponDiscount ? `Economia de ${formatPriceInBRL(plan.discountInCents ?? 0)}` : null
    };
  }

  return {
    primary: formatPriceInBRL(effectivePrice),
    secondary: "/ mês",
    anchor: hasCouponDiscount ? formatPriceInBRL(listPrice) : null,
    discountLabel: hasCouponDiscount ? `Economia de ${formatPriceInBRL(plan.discountInCents ?? 0)}` : null
  };
}

/**
 * Entitlements efetivos do plano para exibição pública.
 * Espelha a regra do servidor (apps/api org-auth/entitlements.ts):
 * plano sem nenhuma feature registrada concede todas as PLAN_FEATURE_KEYS.
 */
export function resolvePlanFeatureKeys(plan: CatalogPlan): PlanFeatureKey[] {
  const registered = (plan.featureKeys ?? []).filter((key): key is PlanFeatureKey =>
    (PLAN_FEATURE_KEYS as readonly string[]).includes(key)
  );
  if (registered.length === 0) return [...PLAN_FEATURE_KEYS];
  return PLAN_FEATURE_KEYS.filter((key) => registered.includes(key));
}

export function planIncludesFeature(plan: CatalogPlan, featureKey: PlanFeatureKey): boolean {
  return resolvePlanFeatureKeys(plan).includes(featureKey);
}

export type PlanComparisonRow = {
  feature: string;
  /** Alinhado à ordem dos planos recebidos. */
  included: boolean[];
};

/**
 * Comparativo derivado dos dados reais de cada plano — nunca de uma
 * matriz fixa por posição. A tabela conta a mesma história dos cards:
 *
 * - Cada linha canônica nasce de um benefício de card (pattern) e/ou de
 *   um entitlement da API (featureKeys). A linha só é emitida se algum
 *   plano do catálogo sustenta o benefício ou o entitlement.
 * - Linhas com entitlement mapeado (treinos, GPS, histórico, progresso)
 *   marcam inclusão pelo entitlement — a verdade do servidor —, mesmo
 *   quando o card resume o benefício em outras palavras.
 * - Linhas sem entitlement (eventos, suporte, recursos Coach) marcam
 *   inclusão apenas quando o benefício visível do card a promete.
 * - Benefício visível que não casa com nenhuma linha canônica vira a
 *   própria linha, para nenhum benefício de card ficar fora da tabela.
 * - "ATLLY AI Coach" é a exceção declarada: o texto da seção de preços
 *   promete o AI Coach para assinantes com matrícula ativa e o servidor
 *   libera para qualquer matrícula ativa (requireCoachAccess + módulo
 *   module_ai), sem gate por PlanFeature.
 *
 * Benefícios órfãos ("Tudo do plano Start" sem plano Start) são
 * filtrados por visibleCardBenefits antes de qualquer linha nascer.
 */
type ComparisonRowSpec = {
  feature: string;
  benefitPattern: RegExp;
  /** Entitlement que prova a inclusão; quando presente, ele decide. */
  entitlement?: (plan: CatalogPlan) => boolean;
};

const COMPARISON_ROW_SPECS: ComparisonRowSpec[] = [
  {
    feature: "Treinos digitais e programas",
    benefitPattern: /treinos?\b|programas?\b/i,
    entitlement: (plan) => planIncludesFeature(plan, "fixed_training_programs")
  },
  {
    feature: "Corrida, caminhada e ciclismo com GPS",
    benefitPattern: /gps|ciclismo|caminhada/i,
    entitlement: (plan) =>
      (["running_engine", "walking_engine", "cycling_engine"] as PlanFeatureKey[]).every((key) =>
        planIncludesFeature(plan, key)
      )
  },
  {
    feature: "Histórico completo de atividades",
    benefitPattern: /hist[óo]rico/i,
    entitlement: (plan) => planIncludesFeature(plan, "activity_history")
  },
  {
    feature: "Acompanhamento de progresso e evolução",
    benefitPattern: /progresso|evolu[çc][ãa]o/i,
    entitlement: (plan) => planIncludesFeature(plan, "progress_tracking")
  },
  {
    feature: "Eventos e desafios",
    benefitPattern: /eventos?\b|desafios?\b/i
  },
  {
    feature: "Suporte prioritário",
    benefitPattern: /suporte\s+priorit/i
  },
  {
    feature: "Painel Coach ATLLY e estúdio de treinos",
    benefitPattern: /painel\s+coach|est[úu]dio\s+de\s+treinos/i
  },
  {
    feature: "Cadastro de alunos vinculados ao coach (sem plano individual)",
    benefitPattern: /alunos\s+vinculados|cadastro\s+de\s+alunos/i
  },
  {
    feature: "Distribuição de programas e agenda",
    benefitPattern: /distribui[çc][ãa]o\s+de\s+programas|agenda/i
  },
  {
    feature: "Corrida, treino ATLLY e histórico para seus alunos",
    benefitPattern: /para\s+seus\s+alunos/i
  }
];

export function buildPlanComparison(plans: CatalogPlan[]): PlanComparisonRow[] {
  const visibleBenefits = plans.map((plan) => visibleCardBenefits(plan, plans));
  const mentions = (planIndex: number, pattern: RegExp) =>
    visibleBenefits[planIndex].some((benefit) => pattern.test(benefit));

  const rows: PlanComparisonRow[] = [];
  const coveredBenefits = new Set<string>();

  for (const spec of COMPARISON_ROW_SPECS) {
    const included = plans.map((plan, index) =>
      spec.entitlement ? spec.entitlement(plan) : mentions(index, spec.benefitPattern)
    );
    const sustained = plans.some(
      (plan, index) => mentions(index, spec.benefitPattern) || (spec.entitlement ? spec.entitlement(plan) : false)
    );
    if (!sustained) continue;
    rows.push({ feature: spec.feature, included });
    for (const benefits of visibleBenefits) {
      for (const benefit of benefits) {
        if (spec.benefitPattern.test(benefit)) coveredBenefits.add(benefit);
      }
    }
  }

  // Benefício de card sem linha canônica vira linha própria (mesma
  // história dos cards, sem inventar nem omitir promessa).
  const leftoverBenefits: string[] = [];
  for (const benefits of visibleBenefits) {
    for (const benefit of benefits) {
      if (!coveredBenefits.has(benefit) && !leftoverBenefits.includes(benefit)) {
        leftoverBenefits.push(benefit);
      }
    }
  }
  for (const benefit of leftoverBenefits) {
    rows.push({
      feature: benefit,
      included: visibleBenefits.map((benefits) => benefits.includes(benefit))
    });
  }

  rows.push({ feature: "ATLLY AI Coach", included: plans.map(() => true) });
  return rows;
}

const INHERITED_BENEFIT_PATTERN = /^\s*tudo\s+d[oa]\s+plano\s+(.+?)\s*$/i;

function normalizePlanRef(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Benefícios exibíveis do card. Linhas do tipo "Tudo do plano X" só
 * aparecem quando o plano X existe no catálogo carregado — sem plano de
 * referência, a promessa não tem lastro e sai da vitrine (o texto segue
 * no admin para o dono corrigir na origem).
 */
export function visibleCardBenefits(plan: CatalogPlan, catalogPlans: CatalogPlan[]): string[] {
  const knownRefs = new Set<string>();
  for (const item of catalogPlans) {
    knownRefs.add(normalizePlanRef(item.name));
    knownRefs.add(normalizePlanRef(item.code));
  }

  return plan.cardBenefits.filter((benefit) => {
    const match = INHERITED_BENEFIT_PATTERN.exec(benefit);
    if (!match) return true;
    return knownRefs.has(normalizePlanRef(match[1]));
  });
}

const PLAN_COUNT_WORDS: Record<number, string> = {
  1: "Um nível",
  2: "Dois níveis",
  3: "Três níveis",
  4: "Quatro níveis"
};

/** Título da seção de planos conforme a quantidade real do catálogo. */
export function planCountTitle(planCount: number): string {
  if (planCount <= 0) return "Planos para cada momento";
  return PLAN_COUNT_WORDS[planCount] ?? `${planCount} níveis`;
}

export function parseBenefitsInput(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function formatBenefitsInput(benefits: string[] | undefined): string {
  return (benefits ?? []).join("\n");
}
