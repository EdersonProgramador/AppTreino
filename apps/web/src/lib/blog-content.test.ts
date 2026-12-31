import assert from "node:assert/strict";
import test from "node:test";
import { blogArticles, getBlogArticle } from "./blog-content";

test("blog tem 12 artigos com slugs únicos e SEO preenchido", () => {
  assert.equal(blogArticles.length, 12);
  const slugs = new Set(blogArticles.map((a) => a.slug));
  assert.equal(slugs.size, 12);
  for (const article of blogArticles) {
    assert.ok(article.title.length > 10, article.slug);
    assert.ok(article.description.length >= 80, article.slug);
    assert.ok(article.readingMinutes > 0, article.slug);
    assert.ok(article.blocks.some((b) => b.type === "h2"), article.slug);
    assert.equal(getBlogArticle(article.slug), article);
  }
});

test("nenhum artigo menciona garantia de 7 dias", () => {
  const all = JSON.stringify(blogArticles).toLowerCase();
  assert.equal(all.includes("7 dias de garantia"), false);
  assert.equal(all.includes("garantia de 7 dias"), false);
});
