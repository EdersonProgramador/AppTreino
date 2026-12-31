import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, Dumbbell, Flame, HeartPulse, LineChart, Users } from "lucide-react";
import { blogArticles } from "../../lib/blog-content";
import { paths } from "../../auth/paths";

/**
 * Guias low-ticket (R$ 37) vendidos na loja da área do aluno.
 * Capas hospedadas no R2 da ATLLY (mesmas dos produtos da loja).
 * Sem menção a garantia neste bloco (decisão do Ederson).
 */
const GUIDES = [
  {
    title: "Guia de Musculação Masculina",
    text: "Fichas completas com imagens de cada exercício, séries, repetições e progressão de cargas. Comprando este, o Guia Feminino vai junto como bônus.",
    cover:
      "https://pub-7bceff9c425e44b29161a5f8570c5266.r2.dev/images/1798654616621-efc75bf6-0ef8-46bd-85cb-529850f09626.webp",
    alt: "Capa do Guia de Musculação Masculina ATLLY"
  },
  {
    title: "Guia de Musculação Feminina",
    text: "Treino completo com fichas e imagens profissionais de cada exercício. Comprando este, o Guia Masculino vai junto como bônus.",
    cover:
      "https://pub-7bceff9c425e44b29161a5f8570c5266.r2.dev/images/1798657732700-6f1c315c-fde3-438e-b296-7aaef51260d3.webp",
    alt: "Capa do Guia de Musculação Feminina ATLLY"
  },
  {
    title: "Guia Funcional + HIIT + CrossFit",
    text: "30 exercícios ilustrados e 12 WODs prontos para treinar em qualquer lugar, com intensidade sob controle.",
    cover:
      "https://pub-7bceff9c425e44b29161a5f8570c5266.r2.dev/images/1798654646145-71c8e313-18a4-4d96-950b-3818e22c5cef.webp",
    alt: "Capa do Guia Funcional, HIIT e CrossFit ATLLY"
  }
] as const;

const CATEGORY_ICONS: Record<string, typeof Dumbbell> = {
  "Musculação": Dumbbell,
  "Funcional e HIIT": Flame,
  "Recuperação": HeartPulse,
  "Corrida": LineChart,
  "Para coaches": Users
};

const GUIDES_CTA_HREF = `${paths.student}?utm_source=site&utm_medium=home&utm_campaign=guias`;

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="home-eyebrow inline-block text-xs font-extrabold uppercase tracking-[0.16em] text-brand-gold">{children}</span>
  );
}

export function HomeGuidesSection() {
  return (
    <section id="guias" className="home-band home-tone home-tone--guias border-y border-white/10 px-4 py-16 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionEyebrow>Guias de treino ATLLY</SectionEyebrow>
        <h2 className="ui-display mt-4 text-[clamp(1.75rem,4vw,2.25rem)] font-bold uppercase">
          Comece hoje por R$ 37
        </h2>
        <p className="mt-4 max-w-2xl text-sand-muted">
          Guias completos com fichas e imagens de cada exercício, entregues na sua área do aluno. Pagamento único,
          sem mensalidade.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {GUIDES.map((guide) => (
            <article
              key={guide.title}
              className="home-panel home-guide-card flex flex-col overflow-hidden rounded-3xl border border-white/10"
            >
              <div className="home-guide-cover">
                <img src={guide.cover} alt={guide.alt} loading="lazy" />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-display text-lg font-bold text-sand">{guide.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-sand-muted">{guide.text}</p>
                <p className="home-guide-price mt-4 font-display text-2xl font-bold">
                  R$ 37<span className="text-sm font-semibold text-sand-muted"> · pagamento único</span>
                </p>
                <a href={GUIDES_CTA_HREF} className="ui-btn-primary mt-5 w-full no-underline">
                  Quero este guia
                  <ArrowRight size={16} />
                </a>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-6 text-sm text-sand-muted">
          A compra é feita na loja da área do aluno: crie sua conta gratuita e finalize em minutos.
        </p>
      </div>
    </section>
  );
}

export function HomeBlogSection() {
  const latest = blogArticles.slice(0, 3);
  return (
    <section id="blog" className="home-tone home-tone--blog px-4 py-16 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionEyebrow>Blog ATLLY</SectionEyebrow>
        <h2 className="ui-display mt-4 text-[clamp(1.75rem,4vw,2.25rem)] font-bold uppercase">
          Treine com método, não no achismo
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {latest.map((article) => {
            const CategoryIcon = CATEGORY_ICONS[article.category] ?? Dumbbell;
            return (
            <article key={article.slug} className="home-panel home-blog-card flex h-full flex-col overflow-hidden rounded-3xl border border-white/10">
              <div className="home-blog-card__art" aria-hidden="true">
                <CategoryIcon size={34} />
                <span>{article.category}</span>
              </div>
              <div className="flex flex-1 flex-col p-5">
              <h3 className="font-display text-lg font-bold leading-snug text-sand">
                <Link to={`/blog/${article.slug}`} className="text-sand no-underline transition hover:text-brand-gold">
                  {article.title}
                </Link>
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-sand-muted">{article.description}</p>
              <p className="mt-4 text-xs font-bold uppercase tracking-wide text-sand-faint">
                {article.readingMinutes} min de leitura
              </p>
              <Link
                to={`/blog/${article.slug}`}
                className="mt-3 inline-flex items-center gap-1 text-sm font-extrabold text-brand-gold no-underline transition hover:text-brand-amber"
              >
                Ler artigo
                <ChevronRight size={16} />
              </Link>
              </div>
            </article>
            );
          })}
        </div>
        <div className="mt-8">
          <Link to={paths.blog} className="home-btn-outline">
            Ver todos os artigos do blog
            <ChevronRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}
