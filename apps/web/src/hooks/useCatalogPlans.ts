import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiGet } from "../api";
import {
  getDefaultPlanCode,
  getFunnelPlans,
  getMonthlyBaseline,
  normalizeCatalogPlan,
  type CatalogPlan
} from "../lib/plan-catalog";

export type { CatalogPlan };

function normalizeCatalogCouponCode(couponCode?: string | null) {
  const trimmed = couponCode?.trim().toUpperCase();
  return trimmed || null;
}

function buildPlansPath(couponCode?: string | null) {
  const normalized = normalizeCatalogCouponCode(couponCode);
  if (!normalized) return "/plans";
  return `/plans?coupon=${encodeURIComponent(normalized)}`;
}

/**
 * Cache em memória do catálogo sem cupom (landing + /ativar na mesma
 * sessão). Preços nunca são hardcoded: o cache guarda só a última
 * resposta real da API, expira rápido e é revalidado em segundo plano.
 * Com cupom, sempre busca fresco — validação de cupom não pode usar
 * preço velho.
 */
const CATALOG_CACHE_TTL_MS = 5 * 60_000;
const SLOW_LOADING_MS = 6_000;

type CatalogCacheEntry = {
  plans: CatalogPlan[];
  fetchedAt: number;
};

let catalogCache: CatalogCacheEntry | null = null;
let catalogInflight: Promise<CatalogPlan[]> | null = null;

async function fetchCatalogPlans(couponCode?: string | null): Promise<CatalogPlan[]> {
  const response = await apiGet<{ plans: CatalogPlan[] }>(buildPlansPath(couponCode));
  return (response.plans ?? []).map((plan) => normalizeCatalogPlan(plan));
}

function fetchCatalogPlansCached(): Promise<CatalogPlan[]> {
  if (!catalogInflight) {
    catalogInflight = fetchCatalogPlans(null)
      .then((plans) => {
        catalogCache = { plans, fetchedAt: Date.now() };
        return plans;
      })
      .finally(() => {
        catalogInflight = null;
      });
  }
  return catalogInflight;
}

/** Dispara a busca de planos cedo (boot do app) para a landing não esperar a rede. */
export function prefetchCatalogPlans() {
  if (catalogCache && Date.now() - catalogCache.fetchedAt < CATALOG_CACHE_TTL_MS) return;
  void fetchCatalogPlansCached().catch(() => undefined);
}

function freshCachedPlans(): CatalogPlan[] | null {
  if (!catalogCache) return null;
  if (Date.now() - catalogCache.fetchedAt >= CATALOG_CACHE_TTL_MS) return null;
  return catalogCache.plans;
}

export function useCatalogPlans(defaultPlanCode?: string | null, couponCode?: string | null) {
  const requestedCouponCode = normalizeCatalogCouponCode(couponCode);
  const initialCached = requestedCouponCode ? null : freshCachedPlans();

  const [plans, setPlans] = useState<CatalogPlan[]>(initialCached ?? []);
  const [loading, setLoading] = useState(initialCached === null);
  const [slowLoading, setSlowLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedCouponCode, setLoadedCouponCode] = useState<string | null>(
    initialCached === null ? null : requestedCouponCode
  );
  const [reloadNonce, setReloadNonce] = useState(0);
  const hasPlansRef = useRef(initialCached !== null);

  const retry = useCallback(() => {
    catalogCache = null;
    setReloadNonce((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!loading) {
      setSlowLoading(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowLoading(true), SLOW_LOADING_MS);
    return () => window.clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    let cancelled = false;

    const cached = requestedCouponCode ? null : freshCachedPlans();
    if (cached && reloadNonce === 0) {
      setPlans(cached);
      hasPlansRef.current = true;
      setLoadedCouponCode(requestedCouponCode);
      setLoading(false);
    } else {
      setLoading(true);
      setLoadedCouponCode(null);
    }
    setError(null);

    const request = requestedCouponCode
      ? fetchCatalogPlans(couponCode)
      : fetchCatalogPlansCached();

    void request
      .then((nextPlans) => {
        if (cancelled) return;
        setPlans(nextPlans);
        hasPlansRef.current = nextPlans.length > 0;
        setLoadedCouponCode(requestedCouponCode);
      })
      .catch(() => {
        if (cancelled) return;
        // Com catálogo em cache, mantém os planos visíveis e revalida no
        // próximo retry/mount; sem cache, expõe o erro com ação de retry.
        if (!hasPlansRef.current) {
          setPlans([]);
          setError("Não foi possível carregar os planos.");
        }
        setLoadedCouponCode(requestedCouponCode);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [couponCode, reloadNonce, requestedCouponCode]);

  const couponCatalogReady = !loading && loadedCouponCode === requestedCouponCode;

  const funnelPlans = useMemo(() => getFunnelPlans(plans), [plans]);
  const monthlyBaseline = useMemo(() => getMonthlyBaseline(plans), [plans]);
  const initialPlanCode = useMemo(() => getDefaultPlanCode(plans, defaultPlanCode), [defaultPlanCode, plans]);

  return {
    plans: funnelPlans,
    allPlans: plans,
    loading,
    slowLoading,
    error,
    retry,
    monthlyBaseline,
    initialPlanCode,
    couponCatalogReady,
    loadedCouponCode
  };
}
