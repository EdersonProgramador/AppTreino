import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { GuestChrome } from "../../auth/pages";
import { paths } from "../../auth/paths";
import { brand } from "../../lib/brand";
import { assetUrl } from "../../lib/urls";
import {
  blogArticlePath,
  blogArticles,
  getBlogArticle,
  type BlogArticle,
  type BlogBlock
} from "../../lib/blog-content";
import { AdSlot } from "./AdSlot";

const SITE_ORIGIN = "https://atlly.com.br";

type SeoConfig = {
  title: string;
  description: string;
  canonicalPath: string;
  type: "website" | "article";
  jsonLd?: Record<string, unknown>[];
};

function useSeo({ title, description, canonicalPath, type, jsonLd }: SeoConfig) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title;
    const canonical = `${SITE_ORIGIN}${canonicalPath}`;
    const image = `${SITE_ORIGIN}/${assetUrl("assets/atlly-logo.png").replace(/^\//, "")}`;
    const managed: HTMLElement[] = [];

    const setMeta = (attr: "name" | "property", key: string, content: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        el.dataset.blogSeo = "true";
        document.head.appendChild(el);
        managed.push(el);
      }
      el.setAttribute("content", content);
    };

    setMeta("name", "description", description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:type", type);
    setMeta("property", "og:url", canonical);
    setMeta("property", "og:image", image);
    setMeta("property", "og:site_name", brand.name);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", image);

    let canonicalEl = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement("link");
      canonicalEl.rel = "canonical";
      canonicalEl.dataset.blogSeo = "true";
      document.head.appendChild(canonicalEl);
      managed.push(canonicalEl);
    }
    canonicalEl.href = canonical;

    const scripts: HTMLScriptElement[] = [];
    for (const entry of jsonLd ?? []) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.dataset.blogSeo = "true";
      script.textContent = JSON.stringify(entry);
      document.head.appendChild(script);
      scripts.push(script);
    }

    return () => {
      document.title = previousTitle;
      for (const el of [...managed, ...scripts]) el.remove();
    };
  }, [title, description, canonicalPath, type, JSON.stringify(jsonLd ?? [])]);
}

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function BlogShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="blog-shell min-h-dvh bg-[#05070c] text-white">
      <GuestChrome />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10 sm:px-6">{children}</main>
      <footer className="border-t border-white/10 px-4 py-8 text-center text-sm text-white/60">
        <p className="blog-gold font-bold tracking-[0.22em] text-[#d4af37]">ATLLY</p>
        <p className="mt-1">Human Performance System</p>
        <nav className="mt-4 flex flex-wrap justify-center gap-4" aria-label="Rodapé do blog">
          <Link className="hover:text-[#d4af37]" to={paths.home}>Início</Link>
          <Link className="hover:text-[#d4af37]" to={paths.blog}>Blog</Link>
          <Link className="hover:text-[#d4af37]" to={paths.activate}>Ativar conta</Link>
          <Link className="hover:text-[#d4af37]" to={paths.terms}>Termos</Link>
          <Link className="hover:text-[#d4af37]" to={paths.privacy}>Privacidade</Link>
        </nav>
      </footer>
    </div>
  );
}

export function BlogListPage() {
  useSeo({
    title: `Blog ATLLY — treino, corrida, recuperação e performance`,
    description:
      "Guias práticos de musculação, funcional, HIIT, CrossFit, corrida, recuperação e gestão de alunos para coaches. Conteúdo do sistema ATLLY.",
    canonicalPath: "/blog",
    type: "website",
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_ORIGIN}/blog` }
        ]
      }
    ]
  });

  return (
    <BlogShell>
      <p className="blog-gold text-xs font-bold uppercase tracking-[0.22em] text-[#d4af37]">Blog ATLLY</p>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Treine com método. Evolua com dados.</h1>
      <p className="mt-3 text-white/70">
        Guias diretos de musculação, funcional, corrida e recuperação — o mesmo sistema que organiza
        treino, dados e comunidade na ATLLY.
      </p>
      <div className="mt-10 space-y-4">
        {blogArticles.map((article) => (
          <article
            key={article.slug}
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-[#d4af37]/50"
          >
            <p className="blog-gold text-xs font-bold uppercase tracking-[0.18em] text-[#d4af37]">{article.category}</p>
            <h2 className="mt-2 text-xl font-bold">
              <Link className="hover:text-[#d4af37]" to={blogArticlePath(article.slug)}>
                {article.title}
              </Link>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">{article.description}</p>
            <p className="blog-faint mt-3 flex items-center gap-2 text-xs text-white/50">
              <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
              <span aria-hidden="true">·</span>
              <Clock size={12} aria-hidden="true" /> {article.readingMinutes} min de leitura
            </p>
          </article>
        ))}
      </div>
    </BlogShell>
  );
}

function renderBlock(block: BlogBlock, index: number) {
  switch (block.type) {
    case "h2":
      return (
        <h2 key={index} className="mt-10 text-2xl font-bold text-white">
          {block.text}
        </h2>
      );
    case "h3":
      return (
        <h3 key={index} className="mt-8 text-lg font-bold text-white">
          {block.text}
        </h3>
      );
    case "ul":
      return (
        <ul key={index} className="mt-4 list-disc space-y-2 pl-6 text-white/80">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    default:
      return (
        <p key={index} className="mt-4 leading-relaxed text-white/80">
          {block.text}
        </p>
      );
  }
}

function ArticleBody({ article }: { article: BlogArticle }) {
  const middleIndex = Math.floor(article.blocks.length / 2);
  return (
    <>
      {article.blocks.slice(0, middleIndex).map(renderBlock)}
      <AdSlot position="middle" />
      {article.blocks.slice(middleIndex).map((block, i) => renderBlock(block, i + middleIndex))}
    </>
  );
}

export function BlogArticlePage() {
  const { slug = "" } = useParams();
  const article = getBlogArticle(slug);

  useSeo({
    title: article ? `${article.title} | Blog ATLLY` : `Blog ATLLY`,
    description: article?.description ?? "Blog ATLLY",
    canonicalPath: article ? blogArticlePath(article.slug) : "/blog",
    type: "article",
    jsonLd: article
      ? [
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            description: article.description,
            datePublished: article.publishedAt,
            inLanguage: "pt-BR",
            author: { "@type": "Organization", name: "ATLLY" },
            publisher: { "@type": "Organization", name: "ATLLY" },
            mainEntityOfPage: `${SITE_ORIGIN}${blogArticlePath(article.slug)}`
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_ORIGIN}/` },
              { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_ORIGIN}/blog` },
              {
                "@type": "ListItem",
                position: 3,
                name: article.title,
                item: `${SITE_ORIGIN}${blogArticlePath(article.slug)}`
              }
            ]
          }
        ]
      : undefined
  });

  if (!article) return <Navigate to={paths.blog} replace />;

  const related = blogArticles.filter((item) => item.slug !== article.slug).slice(0, 3);

  return (
    <BlogShell>
      <nav aria-label="Trilha de navegação" className="text-sm text-white/60">
        <Link className="inline-flex items-center gap-1 hover:text-[#d4af37]" to={paths.blog}>
          <ArrowLeft size={14} aria-hidden="true" /> Blog
        </Link>
        <span aria-hidden="true"> / </span>
        <span>{article.category}</span>
      </nav>
      <article>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">{article.title}</h1>
        <p className="blog-faint mt-3 flex items-center gap-2 text-sm text-white/50">
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          <span aria-hidden="true">·</span>
          <Clock size={14} aria-hidden="true" /> {article.readingMinutes} min de leitura
        </p>
        <AdSlot position="top" />
        <ArticleBody article={article} />
        {article.guideMention ? (
          <aside className="mt-10 rounded-2xl border border-[#d4af37]/40 bg-[#d4af37]/[0.06] p-5">
            <p className="blog-gold font-bold text-[#d4af37]">Guia ATLLY</p>
            <p className="mt-1 text-sm leading-relaxed text-white/80">{article.guideMention}</p>
          </aside>
        ) : null}
        <AdSlot position="bottom" />
        <aside className="mt-10 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
          <p className="blog-strong text-lg font-bold">Comande sua mente. Evolua seu corpo.</p>
          <p className="mt-1 text-sm text-white/70">
            Treino, corrida, dados de recuperação e AI Coach num só sistema.
          </p>
          <Link
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#d4af37] px-6 py-3 font-bold text-black transition hover:brightness-110"
            to={`${paths.activate}?utm_source=blog&utm_medium=artigo&utm_campaign=${article.slug}`}
          >
            Ativar minha conta <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </aside>
      </article>
      <section aria-label="Artigos relacionados" className="mt-12">
        <h2 className="text-xl font-bold">Continue lendo</h2>
        <ul className="mt-4 space-y-3">
          {related.map((item) => (
            <li key={item.slug}>
              <Link className="text-white/80 hover:text-[#d4af37]" to={blogArticlePath(item.slug)}>
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </BlogShell>
  );
}
