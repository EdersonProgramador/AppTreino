import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bike, Check, ChevronRight, Dna, Dumbbell, Flame, Footprints, Gauge, HeartPulse, LineChart, MapPin, Menu, ShieldCheck, Target, TrendingUp, X, Zap } from "lucide-react";
import { useCatalogPlans } from "../../hooks/useCatalogPlans";
import { brand } from "../../lib/brand";
import { formatCnpj, isLegalIdentityPublic, legalMeta } from "../../lib/legal-content";
import { paths } from "../../auth/paths";
import { requestConsentReview } from "../../lib/consent";
import { assetUrl } from "../../lib/urls";
import {
  audienceSegments,
  bioCoreItems,
  challengeTypes,
  commandCenterPillars,
  communityFeatures,
  faqItems,
  footerCompanyLinks,
  footerProductLinks,
  footerSupportLinks,
  heroTrustItems,
  intelligenceFeatures,
  landingNav,
  modalities,
  professionalRoles,
  socialProofMetrics,
  telemetryMetrics,
  withSystemItems,
  withoutSystemItems,
  workoutPerks,
  workoutRows
} from "../../lib/home-content";
import { HomePricingSection } from "./HomePricingSection";
import { HomeBlogSection, HomeGuidesSection } from "./HomeGuidesBlogSections";

const PRIMARY_CTA = "Ativar agora";
const commandCenterIcons = [Gauge, HeartPulse, Dna, TrendingUp, LineChart];
/* Identidade de cor por modalidade/métrica (sistema de tokens em index.css):
   corrida=energia, caminhada=teal, ciclismo=telemetria, musculação=dourado,
   CrossFit=magenta, HIIT=vermelho, funcional=violeta. */
const modalityTones = ["corrida", "caminhada", "ciclismo", "musculacao", "crossfit", "hiit", "funcional"];
const pillarTones = ["readiness", "recovery", "biocore", "performance", "evolution"];

function SectionEyebrow({ children, telemetry = false }: { children: React.ReactNode; telemetry?: boolean }) {
  if (telemetry) {
    return <span className="home-telemetry-label">{children}</span>;
  }
  return (
    <span className="home-eyebrow inline-block text-xs font-extrabold uppercase tracking-[0.16em] text-brand-gold">{children}</span>
  );
}

/* Número de telemetria que conta até o valor real ao entrar na tela
   (motion leve, sem biblioteca; reduced-motion mostra o valor direto). */
function AnimatedLoad({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const match = value.match(/^(\d+)(.*)$/);
  const target = match ? Number(match[1]) : 0;
  const suffix = match ? match[2] : value;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || !match) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(target); return; }
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 900);
        setShown(Math.round(target * (1 - Math.pow(1 - t, 3))));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [target]);
  if (!match) return <>{value}</>;
  return <span ref={ref} className="home-telemetry-number">{shown}{suffix}</span>;
}


/* Telemetria viva do hero: valores que sobem ao abrir (exemplo de leitura do sistema). */
function LiveMetric({ icon: Icon, label, target, decimals = 0, suffix }: { icon: typeof Gauge; label: string; target: number; decimals?: number; suffix: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(target); return; }
    let raf = 0; const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1600);
      setShown(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return (
    <div className="modern-live-metric">
      <Icon size={18} aria-hidden="true" />
      <strong>{shown.toFixed(decimals).replace(".", ",")}<small>{suffix}</small></strong>
      <span>{label}</span>
    </div>
  );
}

/* Anel de readiness/recovery que preenche ao entrar na tela. */
function ScoreRing({ label, value, tone }: { label: string; value: number; tone: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setOn(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const c = 2 * Math.PI * 34;
  return (
    <div ref={ref} className="modern-ring" data-tone={tone}>
      <svg viewBox="0 0 84 84" role="img" aria-label={`${label}: ${value} de 100`}>
        <circle cx="42" cy="42" r="34" className="modern-ring__track" />
        <circle cx="42" cy="42" r="34" className="modern-ring__value" strokeDasharray={c} strokeDashoffset={on ? c * (1 - value / 100) : c} />
      </svg>
      <strong>{value}</strong><span>{label}</span>
    </div>
  );
}

/* Gráfico de evolução que se desenha ao rolar. */
function EvolutionChart() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setOn(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`modern-chart ${on ? "is-on" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 640 220" preserveAspectRatio="none">
        <defs>
          <linearGradient id="modernChartFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff6a2b" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ff6a2b" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="modernChartLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" /><stop offset="55%" stopColor="#34d399" /><stop offset="100%" stopColor="#e8c547" />
          </linearGradient>
        </defs>
        <path className="modern-chart__area" d="M0,190 C70,180 110,150 170,156 C230,162 260,118 330,122 C400,126 430,84 500,76 C560,69 600,44 640,30 L640,220 L0,220 Z" fill="url(#modernChartFill)" />
        <path className="modern-chart__line" d="M0,190 C70,180 110,150 170,156 C230,162 260,118 330,122 C400,126 430,84 500,76 C560,69 600,44 640,30" fill="none" stroke="url(#modernChartLine)" strokeWidth="4" strokeLinecap="round" />
        <circle className="modern-chart__dot" cx="640" cy="30" r="7" fill="#e8c547" />
      </svg>
      <div className="modern-chart__labels"><span>Semana 1</span><span>Semana 4</span><span>Semana 8</span></div>
    </div>
  );
}

const modalityImages: Record<string, string> = {
  corrida: "assets/modern/corrida.webp",
  caminhada: "assets/modern/caminhada.webp",
  ciclismo: "assets/modern/ciclismo.webp",
  musculacao: "assets/modern/forca.webp",
  crossfit: "assets/modern/crossfit.webp",
  hiit: "assets/modern/hiit.webp",
  funcional: "assets/modern/funcional.webp"
};
const marqueeItems = [
  { icon: MapPin, label: "Corrida" }, { icon: Footprints, label: "Caminhada" },
  { icon: Bike, label: "Ciclismo" }, { icon: Dumbbell, label: "Musculação" },
  { icon: Flame, label: "CrossFit" }, { icon: Zap, label: "HIIT" },
  { icon: Target, label: "Funcional" }, { icon: HeartPulse, label: "Recovery" }
];

function AtllyLogo({ className = "h-9 w-auto" }: { className?: string }) {
  return <img src={assetUrl("assets/atlly-logo.png")} alt={brand.name} className={className} />;
}

export function HomeView({
  onStart,
  onLogin
}: {
  onStart: (planCode?: string, couponCode?: string) => void;
  onLogin: () => void;
}) {
  const [stickyVisible, setStickyVisible] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const scrollRootRef = useRef<HTMLElement | null>(null);
  const {
    plans: funnelPlans,
    loading: plansLoading,
    slowLoading: plansSlowLoading,
    error: plansError,
    retry: retryPlans,
    monthlyBaseline
  } = useCatalogPlans();

  useEffect(() => {
    const root = scrollRootRef.current;
    const readY = () => {
      if (root && root.scrollHeight > root.clientHeight + 1) return root.scrollTop;
      return window.scrollY || document.documentElement.scrollTop || 0;
    };
    const onScroll = () => setStickyVisible(readY() > 520);
    onScroll();
    root?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      root?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (media.matches) setMobileNavOpen(false);
    };
    closeOnDesktop();
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  /* Reveal coreografado leve: JS marca, CSS anima; sem JS nada fica escondido. */
  useEffect(() => {
    const root = scrollRootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(
      "section:not(#topo) > div, .home-tone-card, .home-panel"
    )).filter((el) => !el.closest("#topo"));
    targets.forEach((el, i) => {
      el.classList.add("premium-reveal");
      el.style.setProperty("--reveal-delay", `${(i % 4) * 70}ms`);
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-revealed"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <main ref={scrollRootRef} className="home-landing home-command home-modern text-sand"
      onPointerMove={(e) => {
        const card = (e.target as HTMLElement).closest<HTMLElement>(".home-tone-card, .home-panel");
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}>
      {/* Barra de oportunidade */}
      <div className="home-topbar border-b border-brand-gold/30 bg-gradient-to-r from-black via-[#1a1208] to-black px-5 py-3.5 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-brand-gold sm:text-xs">
          Condição especial — entre para a ATLLY hoje
        </p>
        <p className="mx-auto mt-1 max-w-xl text-[11px] leading-relaxed text-brand-silver sm:text-xs">
          Acesso imediato ao sistema + 7 dias de garantia sem risco.{" "}
          <button type="button" className="font-bold text-brand-amber underline-offset-2 hover:underline" onClick={() => onStart()}>
            {PRIMARY_CTA}
          </button>
        </p>
      </div>

      {/* Header */}
      <header className="home-header sticky top-0 z-40 border-b border-white/10 bg-black/80 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[68px] w-full max-w-6xl min-w-0 items-center justify-between gap-3 px-4 sm:min-h-[76px] sm:gap-4 sm:px-8">
          <a href="#topo" className="flex min-w-0 max-w-[42%] shrink flex-col no-underline sm:max-w-[230px]" aria-label={brand.name}>
            <AtllyLogo className="h-8 w-auto max-w-full sm:h-9 sm:max-w-[160px]" />
            <span className="mt-0.5 block whitespace-normal break-words text-[9px] font-bold uppercase leading-tight tracking-[0.12em] text-brand-silver">
              {brand.category}
            </span>
          </a>
          <nav className="hidden items-center gap-5 lg:flex" aria-label="Navegação principal">
            {landingNav.map((item) => (
              <a key={item.href} href={item.href} className="text-sm font-bold text-brand-silver transition hover:text-brand-gold">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button type="button" className="hidden text-sm font-bold text-brand-silver transition hover:text-brand-gold sm:inline-flex" onClick={onLogin}>
              Entrar
            </button>
            <button
              type="button"
              className="ui-btn-primary !min-h-10 !px-2.5 !text-[11px] sm:!min-h-11 sm:!px-5 sm:!text-sm"
              onClick={() => onStart()}
            >
              <span className="max-[380px]:hidden">{PRIMARY_CTA}</span>
              <span className="hidden max-[380px]:inline">Ativar</span>
              <ArrowRight className="max-[380px]:hidden" size={16} />
            </button>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-sand lg:hidden"
              aria-label={mobileNavOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((v) => !v)}
            >
              {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
        {mobileNavOpen && (
          <nav className="home-mobile-nav border-t border-white/10 px-4 py-4 lg:hidden" aria-label="Navegação mobile">
            <div className="mx-auto grid max-w-6xl gap-1">
              <p className="home-telemetry-label px-3 pb-2">{brand.areaEyebrow}</p>
              {landingNav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-3 text-sm font-bold text-brand-silver transition hover:bg-white/5 hover:text-brand-gold"
                  onClick={() => setMobileNavOpen(false)}
                >
                  {item.label}
                </a>
              ))}
              <button type="button" className="rounded-lg px-3 py-3 text-left text-sm font-bold text-brand-silver hover:bg-white/5" onClick={() => { setMobileNavOpen(false); onLogin(); }}>
                Entrar
              </button>
              <button
                type="button"
                className="ui-btn-primary mx-3 mt-2 !min-h-11"
                onClick={() => {
                  setMobileNavOpen(false);
                  onStart();
                }}
              >
                {PRIMARY_CTA}
                <ArrowRight size={16} />
              </button>
            </div>
          </nav>
        )}
      </header>

      {/* Hero Command */}
      <section id="topo" className="home-hero-command">
        <picture className="home-hero-command__media" aria-hidden="true">
          <source media="(max-width: 767px)" srcSet={assetUrl("assets/modern/hero-corrida-mobile.webp")} />
          <img
            src={assetUrl("assets/modern/hero-corrida.webp")}
            alt=""
            width={1600}
            height={900}
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        <div className="home-hero-command__veil" aria-hidden="true" />
        <span className="bold-hero-word" aria-hidden="true">ATLLY</span>
        <div className="home-hero-command__scan" aria-hidden="true" />
        <div className="home-hero-command__frame" aria-hidden="true" />
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col px-4 pb-14 pt-14 sm:px-8 sm:pb-16 sm:pt-20 lg:min-h-[min(100svh,920px)] lg:justify-center lg:pb-20 lg:pt-24">
          <div className="animate-fade-up max-w-3xl">
            <SectionEyebrow telemetry>{brand.areaEyebrow}</SectionEyebrow>
            <h1 className="home-brand-signal mt-6 text-[clamp(2.15rem,6vw,4.75rem)] leading-[0.95]">
              Comande sua mente.
              <span className="bold-hero-line mt-1 block">Evolua seu corpo.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg font-semibold text-brand-silver">{brand.commandLine}</p>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-sand-muted">
              A ATLLY conecta treino, corrida, caminhada, ciclismo, dados, evolução e comunidade em uma única experiência
              de performance humana.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button type="button" className="ui-btn-primary w-full shadow-glow sm:w-auto" onClick={() => onStart()}>
                {PRIMARY_CTA}
                <ArrowRight size={18} />
              </button>
              <a href="#sistema" className="home-btn-outline">
                Conhecer o sistema
                <ChevronRight size={18} />
              </a>
            </div>
            <ul className="mt-6 grid max-w-xl grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-bold text-sand-faint sm:flex sm:max-w-none sm:flex-wrap sm:gap-x-5">
              {heroTrustItems.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check size={13} className="text-brand-gold" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="animate-fade-up mt-10 max-w-3xl lg:mt-12" style={{ animationDelay: "120ms" }}>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-telemetry-soft">Telemetria integrada</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {telemetryMetrics.slice(0, 8).map((metric) => (
                <span
                  key={metric}
                  className="home-metric-chip rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-brand-silver"
                >
                  {metric}
                </span>
              ))}
            </div>
          </div>
          <div className="modern-live-panel animate-fade-up" style={{ animationDelay: "240ms" }} aria-label="Exemplo de telemetria ao vivo">
            <LiveMetric icon={MapPin} label="Distância" target={12.4} decimals={1} suffix=" km" />
            <LiveMetric icon={Gauge} label="Ritmo" target={5.2} decimals={1} suffix=" /km" />
            <LiveMetric icon={HeartPulse} label="Freq. cardíaca" target={152} suffix=" bpm" />
            <LiveMetric icon={Flame} label="Calorias" target={846} suffix=" kcal" />
          </div>
        </div>
      </section>

      {/* Marquee de modalidades */}
      <div className="modern-marquee" aria-hidden="true">
        <div className="modern-marquee__track">
          {[...marqueeItems, ...marqueeItems].map((item, i) => (
            <span key={i} className="modern-marquee__item"><item.icon size={20} />{item.label}</span>
          ))}
        </div>
      </div>

      {/* Prova social */}
      <section className="home-band home-tone home-tone--prova border-y border-white/10" aria-label="Prova social">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
          <SectionEyebrow>Um sistema construído para quem se move</SectionEyebrow>
          <div className="home-editorial-proof mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {socialProofMetrics.map((item, index) => (
              <div key={item.label} data-tone={pillarTones[index % pillarTones.length]} className={`home-panel home-tone-card flex h-full items-start gap-3.5 rounded-2xl border border-white/10 p-5 ${index === 0 ? "lg:col-span-3" : index === 3 ? "lg:col-span-3" : "lg:col-span-2"} ${index === 1 ? "lg:translate-y-4" : ""}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-brand-gold/25 bg-brand-gold/10">
                  <item.icon className="text-brand-gold" size={22} />
                </span>
                <div className="min-w-0">
                  <strong className="block font-display text-2xl leading-tight text-sand">{item.value}</strong>
                  <span className="mt-1 block text-sm leading-relaxed text-sand-muted">{item.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Problema + Sem/Com */}
      <section id="sistema" className="home-tone home-tone--sistema px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionEyebrow>O problema</SectionEyebrow>
          <h2 className="ui-display mt-4 max-w-4xl text-[clamp(1.75rem,4vw,2.75rem)] font-bold uppercase leading-tight">
            Treinar não é apenas executar exercícios. É saber para onde você está evoluindo.
          </h2>
          <p className="mt-6 max-w-3xl text-base leading-relaxed text-sand-muted">
            Você treina. Corre. Caminha. Pedala. Mas, quando cada atividade fica isolada, fica difícil compreender sua
            verdadeira evolução. Planilhas se perdem. Cargas são esquecidas. Treinos ficam desorganizados. Métricas não
            conversam entre si.
          </p>
          <p className="mt-3 max-w-3xl text-base font-semibold text-brand-gold">A ATLLY transforma sua jornada em um sistema.</p>
          <div className="mt-10 grid gap-4 lg:grid-cols-2">
            <div className="home-panel rounded-3xl border border-white/10 p-6">
              <p className="mb-4 text-sm font-extrabold uppercase tracking-wide text-sand-faint">Sem um sistema</p>
              <ul className="grid gap-3">
                {withoutSystemItems.map((item) => (
                  <li key={item} className="flex gap-3 text-sm text-sand-muted">
                    <X className="mt-0.5 shrink-0 text-sand-faint" size={16} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-brand-gold/35 bg-brand-gold/5 p-6 shadow-glow">
              <p className="mb-4 text-sm font-extrabold uppercase tracking-wide text-brand-gold">Com ATLLY</p>
              <ul className="grid gap-3">
                {withSystemItems.map((item) => (
                  <li key={item} className="flex gap-3 text-sm text-sand">
                    <Check className="mt-0.5 shrink-0 text-brand-gold" size={16} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Modalidades */}
      <section id="modalidades" className="home-band home-tone home-tone--modalidades border-y border-white/10 px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionEyebrow>Um sistema. Várias formas de evoluir.</SectionEyebrow>
          <h2 className="ui-display mt-4 text-[clamp(1.75rem,4vw,2.75rem)] font-bold uppercase">Encontre sua modalidade</h2>
          <p className="mt-4 max-w-2xl text-sand-muted">
            A ATLLY acompanha diferentes formas de movimento para que sua experiência não fique limitada à musculação.
          </p>
          <div className="home-editorial-grid mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {modalities.map((item, index) => (
              <article key={item.title} data-tone={modalityTones[index % modalityTones.length]} className={`home-panel home-tone-card group flex h-full flex-col rounded-2xl border border-white/10 p-5 ${[0, 3, 6].includes(index) ? "lg:col-span-3 lg:p-7" : "lg:col-span-2"} ${index === 1 || index === 5 ? "lg:translate-y-5" : ""}`}>
                {modalityImages[modalityTones[index % modalityTones.length]] ? (
                  <span className="modern-card-media">
                    <img src={assetUrl(modalityImages[modalityTones[index % modalityTones.length]])} alt="" width={880} height={560} loading="lazy" decoding="async" />
                    <span className="modern-card-media__icon"><item.icon size={22} aria-hidden="true" /></span>
                  </span>
                ) : (
                  <span className="modern-card-media modern-card-media--art"><item.icon size={54} aria-hidden="true" /></span>
                )}
                <h3 className="mt-4 font-display text-lg font-bold uppercase text-sand">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-sand-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Performance hub */}
      <section id="performance" className="home-tone home-tone--performance px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-20">
          {/* Command Center */}
          <div>
            <SectionEyebrow>ATLLY Command Center</SectionEyebrow>
            <h2 className="ui-display mt-4 max-w-3xl text-[clamp(1.75rem,4vw,2.5rem)] font-bold uppercase leading-tight">
              Seu corpo gera dados. A ATLLY transforma dados em direção.
            </h2>
            <div className="home-editorial-grid mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              {commandCenterPillars.map((item, index) => {
                const Icon = commandCenterIcons[index % commandCenterIcons.length];
                return (
                  <article key={item.title} data-tone={pillarTones[index % pillarTones.length]} className={`home-panel home-tone-card flex h-full flex-col rounded-2xl border border-white/10 p-5 ${index === 0 ? "lg:col-span-3 lg:p-7" : index === 4 ? "lg:col-span-3" : "lg:col-span-2"} ${index === 2 ? "lg:translate-y-5" : ""}`}>
                    <span className="home-card-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                    <Icon className="text-brand-gold" size={24} aria-hidden="true" />
                    <h3 className="mt-3 font-display text-lg font-bold uppercase text-sand">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-sand-muted">{item.text}</p>
                  </article>
                );
              })}
            </div>
            <div className="modern-command-live home-panel rounded-3xl border border-white/10 p-6">
              <div className="modern-rings">
                <ScoreRing label="Readiness" value={86} tone="readiness" />
                <ScoreRing label="Recovery" value={92} tone="recovery" />
                <ScoreRing label="Performance" value={78} tone="performance" />
              </div>
              <div className="modern-command-live__chart">
                <p className="modern-command-live__title">Evolução das últimas 8 semanas</p>
                <EvolutionChart />
              </div>
            </div>
          </div>

          {/* Treino digital */}
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <SectionEyebrow>Sua próxima missão está pronta</SectionEyebrow>
              <h2 className="ui-display mt-4 text-[clamp(1.5rem,3.5vw,2.25rem)] font-bold uppercase">Treino digital interativo</h2>
              <p className="mt-4 text-sand-muted">Abra a ATLLY e saiba exatamente o que precisa executar.</p>
              <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                {workoutPerks.map((perk) => (
                  <li key={perk} className="flex gap-2 text-sm text-sand-muted">
                    <Check size={14} className="mt-0.5 text-brand-gold" />
                    {perk}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm font-bold uppercase tracking-wide text-brand-silver">Menos tempo pensando. Mais tempo executando.</p>
            </div>
            <div className="home-panel rounded-3xl border border-white/10 p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-brand-gold">Sessão A</p>
              <div className="mt-4 grid gap-2">
                {workoutRows.map((row) => (
                  <div key={row.name} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <strong className="text-sm text-sand">{row.name}</strong>
                    <p className="text-xs text-sand-muted">
                      {row.sets} · <AnimatedLoad value={row.load} />
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Telemetry */}
          <div>
            <SectionEyebrow>Telemetry</SectionEyebrow>
            <h2 className="ui-display mt-4 text-[clamp(1.5rem,3.5vw,2.25rem)] font-bold uppercase">Cada atividade conta uma história</h2>
            <p className="mt-4 max-w-2xl text-sand-muted">Não veja apenas números. Entenda sua evolução através deles.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {telemetryMetrics.map((metric) => (
                <span key={metric} className="home-metric-chip rounded-full border border-brand-gold/25 bg-brand-gold/5 px-3 py-1.5 text-xs font-bold text-brand-silver">
                  {metric}
                </span>
              ))}
            </div>
          </div>

          {/* Inteligência */}
          <div>
            <SectionEyebrow>Inteligência ATLLY</SectionEyebrow>
            <h2 className="ui-display mt-4 text-[clamp(1.5rem,3.5vw,2.25rem)] font-bold uppercase">
              Tecnologia trabalhando ao lado da sua performance
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {intelligenceFeatures.map((item) => (
                <article key={item.title} className="home-panel rounded-2xl border border-white/10 p-5">
                  <item.icon className="text-brand-gold" size={22} />
                  <h3 className="mt-3 font-bold text-sand">{item.title}</h3>
                  <p className="mt-2 text-sm text-sand-muted">{item.text}</p>
                </article>
              ))}
            </div>
            <p className="mt-6 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-sand-muted">
              <strong className="text-brand-gold">ATLLY AI Coach</strong> — incluído para assinantes com matrícula
              ativa: orientação inteligente dentro da sua jornada, sem custo extra por plano.
            </p>
          </div>

          {/* BioCore + Recovery */}
          <div className="grid gap-8 lg:grid-cols-2">
            <article data-tone="biocore" className="home-panel home-tone-card rounded-3xl border border-white/10 p-6">
              <SectionEyebrow>BioCore</SectionEyebrow>
              <h2 className="ui-display mt-3 text-xl font-bold uppercase">Conheça o corpo que você está construindo</h2>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {bioCoreItems.map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-sand-muted">
                    <Check size={14} className="text-brand-gold" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm font-bold text-brand-silver">Compare. Analise. Evolua.</p>
            </article>
            <article data-tone="recovery" className="home-panel home-tone-card rounded-3xl border border-brand-gold/20 p-6">
              <SectionEyebrow>Recovery</SectionEyebrow>
              <h2 className="ui-display mt-3 text-xl font-bold uppercase">Evolução também acontece quando você recupera</h2>
              <p className="mt-4 text-sm leading-relaxed text-sand-muted">
                Performance não é apenas intensidade. A ATLLY coloca treino e recuperação dentro da mesma jornada para
                construir uma visão mais completa do atleta.
              </p>
              <p className="mt-4 text-sm font-bold uppercase tracking-wide text-brand-gold">Treine. Recupere. Retorne mais preparado.</p>
            </article>
          </div>
        </div>
      </section>

      {/* Comunidade */}
      <section id="comunidade" className="home-band home-tone home-tone--comunidade border-y border-white/10 px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl space-y-16">
          <div>
            <SectionEyebrow>Comunidade</SectionEyebrow>
            <h2 className="ui-display mt-4 max-w-3xl text-[clamp(1.75rem,4vw,2.5rem)] font-bold uppercase leading-tight">
              Você treina individualmente. Mas não precisa evoluir sozinho.
            </h2>
            <p className="mt-4 max-w-2xl text-sand-muted">A ATLLY também é uma rede social de atletas.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {communityFeatures.map((item) => (
                <span key={item} className="rounded-full border border-white/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-brand-silver">
                  {item}
                </span>
              ))}
            </div>
            <p className="mt-6 text-sm font-bold text-brand-gold">Performance individual. Evolução coletiva.</p>
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <article className="home-panel rounded-3xl border border-white/10 p-6">
              <SectionEyebrow>Desafios</SectionEyebrow>
              <h3 className="mt-3 font-display text-xl font-bold uppercase">Transforme constância em conquista</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {challengeTypes.map((item) => (
                  <span key={item} className="text-xs font-bold text-brand-silver">
                    {item}
                    {item !== challengeTypes[challengeTypes.length - 1] ? " ·" : ""}
                  </span>
                ))}
              </div>
            </article>
            <article className="home-panel rounded-3xl border border-brand-gold/20 p-6">
              <SectionEyebrow>ATLLY Club</SectionEyebrow>
              <h3 className="mt-3 font-display text-xl font-bold uppercase">Sua academia. Seu box. Seu studio. Sua comunidade.</h3>
              <p className="mt-4 text-sm text-sand-muted">
                Conecte atletas às organizações e profissionais responsáveis por sua jornada em um ambiente integrado.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Profissionais */}
      <section id="profissionais" className="home-tone home-tone--profissionais px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionEyebrow>Profissionais</SectionEyebrow>
          <h2 className="ui-display mt-4 max-w-3xl text-[clamp(1.75rem,4vw,2.25rem)] font-bold uppercase">
            Tecnologia para quem treina — e para quem transforma vidas através do treino
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {professionalRoles.map((role) => (
              <article key={role.title} className="home-panel rounded-2xl border border-white/10 p-5">
                <h3 className="font-display text-lg font-bold text-sand">{role.title}</h3>
                <p className="mt-2 text-sm text-sand-muted">{role.text}</p>
              </article>
            ))}
          </div>
          <div className="mt-8">
            <Link to={paths.coachLanding} className="home-btn-outline">
              Coach Pro — landing para profissionais
              <ChevronRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* Para quem é */}
      <section className="home-band home-tone home-tone--publico border-y border-white/10 px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionEyebrow>Para quem é a ATLLY?</SectionEyebrow>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {audienceSegments.map((item) => (
              <article
                key={item.title}
                className={`rounded-2xl border p-5 ${item.featured ? "border-brand-gold/40 bg-brand-gold/5 shadow-glow" : "border-white/10 bg-white/[0.02]"}`}
              >
                <h3 className="font-display text-lg font-bold text-sand">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-sand-muted">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Constância na prática */}
      <section id="resultados" className="home-tone home-tone--resultados px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionEyebrow>Resultados</SectionEyebrow>
          <h2 className="ui-display mt-4 text-[clamp(1.75rem,4vw,2.25rem)] font-bold uppercase">
            Resultado não é um evento. É a consequência da constância.
          </h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <article className="home-panel rounded-3xl border border-white/10 p-6">
              <h3 className="font-bold text-sand">Para quem está começando</h3>
              <p className="mt-3 text-base leading-relaxed text-sand-muted">
                Abra a ATLLY e saiba exatamente qual é o próximo treino: séries, repetições e cargas
                organizadas, sem depender de papel, planilha ou memória.
              </p>
            </article>
            <article className="home-panel rounded-3xl border border-white/10 p-6">
              <h3 className="font-bold text-sand">Para quem já treina</h3>
              <p className="mt-3 text-base leading-relaxed text-sand-muted">
                Registre cargas e atividades para comparar períodos e enxergar a evolução com dados —
                não só com a sensação de estar melhorando.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Guias low-ticket */}
      <HomeGuidesSection />

      {/* Planos */}
      <HomePricingSection
        plans={funnelPlans}
        loading={plansLoading}
        slowLoading={plansSlowLoading}
        error={plansError}
        onRetry={retryPlans}
        monthlyBaseline={monthlyBaseline}
        onStart={onStart}
      />

      {/* Garantia */}
      <section className="home-tone home-tone--garantia px-4 py-16 sm:px-8">
        <div className="mx-auto flex max-w-4xl flex-col gap-5 rounded-3xl border border-brand-gold/25 bg-brand-gold/5 p-6 sm:p-10 md:flex-row md:items-center">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-gold/15 text-brand-gold">
            <ShieldCheck size={30} />
          </div>
          <div>
            <SectionEyebrow>Garantia ATLLY</SectionEyebrow>
            <h2 className="ui-display mt-2 text-2xl font-bold uppercase sm:text-3xl">Entre. Treine. Experimente. Você tem 7 dias para decidir.</h2>
            <p className="mt-3 text-sm leading-relaxed text-sand-muted sm:text-base">
              Use a ATLLY na sua rotina. Explore treinos, registre atividades e conheça o sistema. Se dentro do período de
              garantia a experiência não fizer sentido, solicite cancelamento conforme as condições e receba o reembolso
              aplicável.
            </p>
            <p className="mt-3 text-sm font-bold uppercase tracking-wide text-brand-gold">7 dias. Sem pressão.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="home-tone home-tone--faq px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionEyebrow>FAQ</SectionEyebrow>
          <div className="mt-8 grid gap-3">
            {faqItems.map((item) => (
              <details key={item.question} className="group rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-4 open:border-brand-gold/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sand">
                  <h3 className="text-base font-bold leading-snug">{item.question}</h3>
                  <ChevronRight size={20} className="shrink-0 text-brand-gold transition group-open:rotate-90" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-sand-muted">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Blog */}
      <HomeBlogSection />

      {/* CTA final */}
      <section className="home-cta-band border-t border-white/10 px-4 py-16 sm:px-8">
        <div className="mx-auto max-w-6xl text-center">
          <AtllyLogo className="mx-auto h-10 w-auto" />
          <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.24em] text-brand-silver">{brand.category}</p>
          <h2 className="ui-display mt-6 text-[clamp(1.75rem,4vw,2.75rem)] font-bold uppercase leading-tight">
            Sua próxima atividade pode ser o início de uma nova fase.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sand-muted">
            Não apenas treine. Construa sua evolução. Treino, corrida, movimento, dados, comunidade e performance dentro de
            um único sistema.
          </p>
          <p className="mt-6 font-display text-lg font-bold uppercase tracking-wide text-brand-gold">Comande sua mente. Evolua seu corpo.</p>
          <button type="button" className="ui-btn-primary mx-auto mt-8 shadow-glow" onClick={() => onStart()}>
            {PRIMARY_CTA}
            <ArrowRight size={18} />
          </button>
          <p className="mt-4 text-xs text-sand-faint">Acesso imediato · Pagamento seguro · Planos a partir de R$ 87/mês</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 px-4 py-12 sm:px-8">
        <div className="mx-auto grid max-w-6xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <AtllyLogo className="h-10 w-auto" />
            <p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-silver">{brand.category}</p>
            <p className="mt-2 text-sm text-sand-muted">{brand.socialLine}</p>
          </div>
          <nav className="grid gap-2 text-sm" aria-label="Produto">
            <strong className="text-sand">Produto</strong>
            {footerProductLinks.map((link) => (
              <a key={link.label} href={link.href} className="text-sand-muted hover:text-brand-gold">
                {link.label}
              </a>
            ))}
          </nav>
          <nav className="grid gap-2 text-sm" aria-label="Empresa">
            <strong className="text-sand">Empresa</strong>
            {footerCompanyLinks.map((link) => (
              <a key={link.label} href={link.href} className="text-sand-muted hover:text-brand-gold">
                {link.label}
              </a>
            ))}
          </nav>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
            <nav className="grid gap-2 text-sm" aria-label="Suporte">
              <strong className="text-sand">Suporte</strong>
              {footerSupportLinks.map((link) => (
                <a key={link.label} href={link.href} className="text-sand-muted hover:text-brand-gold">
                  {link.label}
                </a>
              ))}
              <a href={`mailto:${legalMeta.contactEmail}`} className="text-sand-muted hover:text-brand-gold">
                Fale Conosco
              </a>
            </nav>
            <nav className="grid gap-2 text-sm" aria-label="Legal">
              <strong className="text-sand">Legal</strong>
              <Link to={paths.terms} className="text-sand-muted hover:text-brand-gold">
                Termos de Uso
              </Link>
              <Link to={paths.privacy} className="text-sand-muted hover:text-brand-gold">
                Política de Privacidade
              </Link>
              <button
                type="button"
                onClick={() => requestConsentReview()}
                className="text-left text-sand-muted hover:text-brand-gold"
              >
                Preferências de cookies
              </button>
            </nav>
          </div>
        </div>
        <div className="mx-auto mt-10 flex max-w-6xl flex-col gap-2 border-t border-white/10 pt-6 text-xs text-sand-faint sm:flex-row sm:justify-between">
          <span>© 2026 ATLLY. Todos os direitos reservados.</span>
          {isLegalIdentityPublic() ? <span>CNPJ: {formatCnpj()}</span> : null}
        </div>
      </footer>

      {/* Sticky CTA */}
      <div
        className={`home-sticky-cta fixed inset-x-0 bottom-0 z-50 border-t border-brand-gold/20 bg-black/90 px-4 py-3 backdrop-blur-md transition duration-300 ${
          stickyVisible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-sm font-extrabold text-sand">Comece agora — planos a partir de R$ 87/mês</p>
            <p className="truncate text-xs text-sand-muted">Acesso imediato · ATLLY Human Performance System</p>
          </div>
          <button type="button" className="ui-btn-primary w-full !min-h-11 shrink-0 !px-4 !text-sm sm:ml-auto sm:w-auto" onClick={() => onStart()}>
            {PRIMARY_CTA}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </main>
  );
}
