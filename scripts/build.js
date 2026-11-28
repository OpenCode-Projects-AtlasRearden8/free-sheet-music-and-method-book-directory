#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SITE_DIR = path.join(ROOT, "site");
const DATA_PATH = path.join(ROOT, "data", "resources.json");

const GUIDE_META = [
  {
    slug: "public-domain-verification",
    title: "How to verify public-domain status before you print or share",
    description:
      "A plain-English, four-layer copyright check for sheet music, hymns, translations, and modern editions, with worked examples and a documentation trail.",
    audience: "Church musicians, teachers, and students",
    source: "guides/public-domain-verification.md"
  },
  {
    slug: "church-music-binder",
    title: "Build a church music binder that is legal, organized, and easy to use on Sunday",
    description:
      "A practical binder system for preludes, offertories, postludes, and hymns, including sourcing, auditioning, printing, tabbing, and an annual audit.",
    audience: "Volunteer church pianists and organists",
    source: "guides/church-music-binder.md"
  },
  {
    slug: "sight-reading-practice-plan",
    title: "A 15-minute sight-reading practice plan for busy students and church musicians",
    description:
      "A repeatable daily routine with rhythm drills, note reading, new-piece reading, error tracking, and a 12-week progression.",
    audience: "Students, adult returners, and accompanists",
    source: "guides/sight-reading-practice-plan.md"
  }
];

const data = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
const categoryBySlug = new Map(data.categories.map((category) => [category.slug, category]));
const guideFiles = GUIDE_META.map((guide) => {
  const source = fs.readFileSync(path.join(ROOT, guide.source), "utf8");
  const wordCount = countWords(source);
  return {
    ...guide,
    wordCount,
    readingMinutes: Math.max(1, Math.round(wordCount / 225))
  };
});

function countWords(text) {
  return (text.match(/\b[\p{L}\p{N}'’-]+\b/gu) || []).length;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll("\n", " ");
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function rewriteLink(href, outDir) {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [rawPath, hash = ""] = href.split("#");
  let nextPath = rawPath;
  if (nextPath.endsWith(".md")) nextPath = `${nextPath.slice(0, -3)}.html`;
  if (outDir === "site" && nextPath.startsWith("../site/")) {
    nextPath = `./${nextPath.slice("../site/".length)}`;
  }
  return hash ? `${nextPath}#${hash}` : nextPath;
}

function inlineMarkdown(text, outDir) {
  let html = escapeHtml(text);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label, href) => {
    const rewritten = rewriteLink(href, outDir);
    const external = /^https?:/.test(href);
    const target = external ? ' target="_blank" rel="noopener"' : "";
    return `<a href="${escapeAttr(rewritten)}"${target}>${label}</a>`;
  });
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return html;
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line) {
  return /^\|?[\s:|-]+\|[\s:|-]*$/.test(line.trim()) && line.includes("-");
}

function renderMarkdown(markdown, outDir) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const output = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      const code = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith("```")) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;
      output.push(
        `<pre><code${language ? ` class="language-${escapeAttr(language)}"` : ""}>${escapeHtml(
          code.join("\n")
        )}</code></pre>`
      );
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      output.push(
        `<h${level} id="${slugify(text)}">${inlineMarkdown(text, outDir)}</h${level}>`
      );
      index += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      output.push("<hr>");
      index += 1;
      continue;
    }

    if (line.trimStart().startsWith(">")) {
      const quote = [];
      while (index < lines.length && lines[index].trimStart().startsWith(">")) {
        quote.push(lines[index].replace(/^\s*>\s?/, ""));
        index += 1;
      }
      output.push(
        `<blockquote><p>${inlineMarkdown(quote.join(" "), outDir)}</p></blockquote>`
      );
      continue;
    }

    if (
      line.trim().startsWith("|") &&
      index + 1 < lines.length &&
      isTableSeparator(lines[index + 1])
    ) {
      const headers = splitTableRow(line);
      index += 2;
      const rows = [];
      while (index < lines.length && lines[index].trim().startsWith("|")) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      output.push("<div class=\"table-wrap\"><table>");
      output.push("<thead><tr>");
      for (const header of headers) {
        output.push(`<th>${inlineMarkdown(header, outDir)}</th>`);
      }
      output.push("</tr></thead><tbody>");
      for (const row of rows) {
        output.push("<tr>");
        for (let cellIndex = 0; cellIndex < headers.length; cellIndex += 1) {
          output.push(`<td>${inlineMarkdown(row[cellIndex] || "", outDir)}</td>`);
        }
        output.push("</tr>");
      }
      output.push("</tbody></table></div>");
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*+]\s+/, ""));
        index += 1;
      }
      output.push("<ul>");
      for (const item of items) {
        output.push(`<li>${inlineMarkdown(item, outDir)}</li>`);
      }
      output.push("</ul>");
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+\.\s+/, ""));
        index += 1;
      }
      output.push("<ol>");
      for (const item of items) {
        output.push(`<li>${inlineMarkdown(item, outDir)}</li>`);
      }
      output.push("</ol>");
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length) {
      const next = lines[index];
      if (
        !next.trim() ||
        /^(#{1,6})\s+/.test(next) ||
        next.trimStart().startsWith(">") ||
        /^\s*[-*+]\s+/.test(next) ||
        /^\s*\d+\.\s+/.test(next) ||
        next.startsWith("```") ||
        next.trim().startsWith("|") ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next.trim())
      ) {
        break;
      }
      paragraph.push(next.trim());
      index += 1;
    }
    output.push(`<p>${inlineMarkdown(paragraph.join(" "), outDir)}</p>`);
  }

  return output.join("\n");
}

function nav(base) {
  return `<header class="site-header">
  <a class="brand" href="${base}index.html" aria-label="The Legal Free Music Shelf home">
    <span class="brand-mark" aria-hidden="true">♪</span>
    <span class="brand-text">The Legal Free Music Shelf</span>
  </a>
  <nav aria-label="Main navigation">
    <a href="${base}catalog.html">Catalog</a>
    <a href="${base}guides.html">Guides</a>
    <a href="${base}practice-log.html">Practice log</a>
    <a href="${base}public-domain-checklist.html">Copyright check</a>
    <a href="../freebies/README.md">Markdown</a>
  </nav>
</header>`;
}

function footer() {
  return `<footer class="site-footer">
  <div>
    <p><strong>The Legal Free Music Shelf</strong> is a free educational directory by <a href="https://dylanasdale.github.io" target="_blank" rel="noopener">Asdale Dynamics, LLC</a>.</p>
    <p>Copyright (c) 2026 Asdale Dynamics, LLC. The site code is MIT licensed. Every linked score, book, and tool keeps its own license.</p>
  </div>
  <div>
    <p>Not legal advice. Verify each item for your country and your intended use before you copy, print, perform, record, or post it.</p>
  </div>
</footer>`;
}

function page({ title, description, body, base = "./", active = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <link rel="stylesheet" href="${base}assets/styles.css">
  <script src="${base}assets/app.js" defer></script>
</head>
<body class="${active ? `page-${active}` : ""}">
  <a class="skip-link" href="#main">Skip to content</a>
  ${nav(base)}
  ${body}
  ${footer()}
</body>
</html>
`;
}

function resourceCard(resource) {
  const category = categoryBySlug.get(resource.category);
  const search = [
    resource.name,
    resource.bestFor,
    resource.instrument,
    resource.difficulty,
    resource.format,
    resource.copyright,
    resource.note,
    category.name,
    ...resource.tags
  ]
    .join(" ")
    .toLowerCase();

  return `<article class="resource-card" data-category="${escapeAttr(
    resource.category
  )}" data-search="${escapeAttr(search)}">
  <div class="card-top">
    <span class="pill">${escapeHtml(category.name)}</span>
    <span class="difficulty">${escapeHtml(resource.difficulty)}</span>
  </div>
  <h3><a href="${escapeAttr(resource.url)}" target="_blank" rel="noopener">${escapeHtml(
    resource.name
  )}<span class="external-mark" aria-hidden="true">↗</span></a></h3>
  <p class="best-for">${escapeHtml(resource.bestFor)}</p>
  <dl class="facts">
    <div><dt>Copyright</dt><dd>${escapeHtml(resource.copyright)}</dd></div>
    <div><dt>Instrument</dt><dd>${escapeHtml(resource.instrument)}</dd></div>
    <div><dt>Difficulty</dt><dd>${escapeHtml(resource.difficulty)}</dd></div>
    <div><dt>Format</dt><dd>${escapeHtml(resource.format)}</dd></div>
  </dl>
  <p class="check-first"><strong>Check first:</strong> ${escapeHtml(resource.note)}</p>
  <div class="tags">${resource.tags
    .map((tag) => `<span>${escapeHtml(tag)}</span>`)
    .join("")}</div>
</article>`;
}

function featuredCards() {
  return data.resources
    .filter((resource) => resource.featured)
    .map((resource) => resourceCard(resource))
    .join("\n");
}

function catalogCards() {
  return data.categories
    .map((category) => {
      const cards = data.resources
        .filter((resource) => resource.category === category.slug)
        .map((resource) => resourceCard(resource))
        .join("\n");
      return `<section class="catalog-section" id="${category.slug}">
  <div class="section-heading">
    <p class="eyebrow">${data.resources.filter((resource) => resource.category === category.slug).length} entries</p>
    <h2>${escapeHtml(category.name)}</h2>
    <p>${escapeHtml(category.intro)}</p>
  </div>
  <div class="card-grid">${cards}</div>
</section>`;
    })
    .join("\n");
}

function buildIndex() {
  const body = `<main id="main">
  <section class="hero">
    <p class="eyebrow">Public-domain music, plainly labeled</p>
    <h1>Free music you can actually use.</h1>
    <p class="lede">A small, checked directory of legal free sheet music, public-domain method books, sight-reading drills, and practice tools for students, teachers, and church musicians.</p>
    <div class="hero-actions">
      <a class="button" href="./catalog.html">Browse ${data.resources.length} resources</a>
      <a class="button button-secondary" href="./public-domain-checklist.html">Run the pre-share check</a>
    </div>
    <p class="hero-note">No account. No paywall. No scraped PDFs. Every entry states copyright status, instrument, difficulty, and print format.</p>
  </section>

  <section class="quick-paths" aria-labelledby="paths-heading">
    <div class="section-heading">
      <p class="eyebrow">Choose a path</p>
      <h2 id="paths-heading">Start where you are</h2>
    </div>
    <div class="path-grid">
      <a class="path-card" href="./catalog.html#sheet-music">
        <span class="path-number">01</span>
        <h3>Sunday is coming</h3>
        <p>Find a hymn, prelude, or choral piece and check the four rights layers before the bulletin goes to print.</p>
        <span class="path-link">Go to sheet music</span>
      </a>
      <a class="path-card" href="./catalog.html#method-books">
        <span class="path-number">02</span>
        <h3>I need a method</h3>
        <p>Pick one older tutor or open textbook, set a page goal, and track the work in the printable practice log.</p>
        <span class="path-link">Go to method books</span>
      </a>
      <a class="path-card" href="../guides/sight-reading-practice-plan.html">
        <span class="path-number">03</span>
        <h3>My reading is slow</h3>
        <p>Use a 15-minute routine with rhythm, note reading, a new piece, and one honest error note.</p>
        <span class="path-link">Open the practice plan</span>
      </a>
    </div>
  </section>

  <section class="featured" aria-labelledby="featured-heading">
    <div class="section-heading">
      <p class="eyebrow">Featured starting points</p>
      <h2 id="featured-heading">Five sources worth bookmarking</h2>
      <p>These are broad enough to solve most first searches. The full catalog adds specialized archives and tools.</p>
    </div>
    <div class="card-grid">${featuredCards()}</div>
  </section>

  <section class="tools-panel" aria-labelledby="tools-heading">
    <div>
      <p class="eyebrow">Printable tools</p>
      <h2 id="tools-heading">Paper that works at the piano</h2>
      <p>The practice log is a one-page weekly sheet. The copyright check is a one-page decision aid you can keep with your binder. Both are plain HTML and print cleanly.</p>
      <div class="inline-actions">
        <a class="button" href="./practice-log.html">Open the practice log</a>
        <a class="button button-secondary" href="./public-domain-checklist.html">Open the copyright check</a>
      </div>
    </div>
    <div class="paper-preview" aria-hidden="true">
      <div class="paper-lines"><span></span><span></span><span></span><span></span><span></span></div>
      <div class="paper-tabs"><span>Week</span><span>Focus</span><span>Tempo</span></div>
    </div>
  </section>

  <section class="guide-list" aria-labelledby="guides-heading">
    <div class="section-heading">
      <p class="eyebrow">Long-form guides</p>
      <h2 id="guides-heading">The part the search results skip</h2>
      <p>Three practical guides explain the copyright check, the church binder workflow, and a sustainable sight-reading routine.</p>
    </div>
    <div class="guide-grid">${guideFiles
      .map(
        (guide) => `<a class="guide-card" href="../guides/${guide.slug}.html">
        <span class="guide-meta">${guide.readingMinutes} min read</span>
        <h3>${escapeHtml(guide.title)}</h3>
        <p>${escapeHtml(guide.description)}</p>
        <span class="path-link">Read the guide</span>
      </a>`
      )
      .join("\n")}</div>
  </section>

  <section class="scope" aria-labelledby="scope-heading">
    <div>
      <p class="eyebrow">Scope and honesty</p>
      <h2 id="scope-heading">What this directory does not do</h2>
    </div>
    <div>
      <p>It does not host scores, promise that every file is free in every country, or replace a publisher's permission desk. It points to sources that publish their own rights information, then shows you what to verify.</p>
      <p>If an item is not clearly public domain or openly licensed for your use, choose another item. A Sunday prelude is never worth an avoidable copyright problem.</p>
      <p><a href="../guides/public-domain-verification.html">Read the verification guide</a> before you share a scan, post a PDF, or print copies for a choir.</p>
    </div>
  </section>
</main>`;

  return page({
    title: `${data.site.title} | Legal free sheet music and method books`,
    description: data.site.tagline,
    body,
    base: "./",
    active: "home"
  });
}

function buildCatalog() {
  const categoryButtons = [
    `<button class="filter-button is-active" type="button" data-filter="all">All <span>${data.resources.length}</span></button>`,
    ...data.categories.map(
      (category) =>
        `<button class="filter-button" type="button" data-filter="${category.slug}">${escapeHtml(
          category.name
        )} <span>${data.resources.filter((resource) => resource.category === category.slug).length}</span></button>`
    )
  ].join("\n");

  const body = `<main id="main">
  <section class="page-intro">
    <p class="eyebrow">The catalog</p>
    <h1>Every entry, with the facts you need before you print.</h1>
    <p class="lede">Filter by category or search by instrument, composer, format, or copyright signal. Each card links to the source, not to a copy hosted here.</p>
  </section>

  <section class="catalog-controls" aria-label="Catalog filters">
    <label class="search-label" for="catalog-search">Search the catalog</label>
    <input id="catalog-search" type="search" placeholder="Try: organ, hymn, PDF, beginner, public domain" autocomplete="off">
    <div class="filter-row">${categoryButtons}</div>
    <p class="result-count" id="result-count" aria-live="polite">Showing ${data.resources.length} of ${data.resources.length} resources.</p>
  </section>

  <div id="catalog-list">${catalogCards()}</div>
  <p class="empty-state" id="empty-state" hidden>No resources match that search. Try a broader term, or clear the filters.</p>

  <section class="catalog-note">
    <h2>How to read an entry</h2>
    <p><strong>Copyright</strong> is the source's own signal, not a guarantee for every file. <strong>Instrument</strong> and <strong>difficulty</strong> describe the likely fit. <strong>Format</strong> tells you what you will download or print. The <strong>Check first</strong> line is the one field people skip and later regret.</p>
    <p><a href="./public-domain-checklist.html">Use the one-page verification checklist</a> before copying for a choir, posting online, or recording.</p>
  </section>
</main>`;

  return page({
    title: `Catalog | ${data.site.title}`,
    description: "Filter legal free sheet music, public-domain method books, sight-reading drills, and practice tools by instrument, difficulty, and format.",
    body,
    base: "./",
    active: "catalog"
  });
}

function buildGuidesIndex() {
  const body = `<main id="main">
  <section class="page-intro">
    <p class="eyebrow">Guides</p>
    <h1>Three workflows that make free music usable.</h1>
    <p class="lede">The catalog points you to sources. These guides help you verify rights, organize a church binder, and build a sight-reading habit that survives a busy week.</p>
  </section>

  <section class="guide-grid guide-grid-large">${guideFiles
    .map(
      (guide) => `<a class="guide-card" href="../guides/${guide.slug}.html">
      <span class="guide-meta">${guide.readingMinutes} min read · ${guide.wordCount.toLocaleString(
        "en-US"
      )} words</span>
      <h2>${escapeHtml(guide.title)}</h2>
      <p>${escapeHtml(guide.description)}</p>
      <p class="guide-audience">For: ${escapeHtml(guide.audience)}</p>
      <span class="path-link">Read the guide</span>
    </a>`
    )
    .join("\n")}</div>

  <section class="catalog-note">
    <h2>How the guides connect</h2>
    <p>Use the verification guide before you share anything. Use the binder guide to turn a stack of legal downloads into a Sunday-ready system. Use the sight-reading plan when the bottleneck is reading, not repertoire.</p>
    <p>Each guide links to the printable tools and the catalog. All local links work offline after you clone or download the folder.</p>
  </section>
</main>`;

  return page({
    title: `Guides | ${data.site.title}`,
    description: "Practical guides to public-domain verification, church music binders, and sight-reading practice.",
    body,
    base: "./",
    active: "guides"
  });
}

function buildGuidePage(guide) {
  const markdown = fs
    .readFileSync(path.join(ROOT, guide.source), "utf8")
    .replace(/^#\s+.+\n+/, "");
  const article = renderMarkdown(markdown, "guides");
  const body = `<main id="main">
  <article class="guide-page">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="../site/guides.html">Guides</a> <span aria-hidden="true">/</span> <span>${escapeHtml(
      guide.title
    )}</span></nav>
    <header class="guide-header">
      <p class="eyebrow">Guide · ${guide.readingMinutes} min read</p>
      <h1>${escapeHtml(guide.title)}</h1>
      <p class="lede">${escapeHtml(guide.description)}</p>
      <p class="guide-audience">For: ${escapeHtml(guide.audience)} · ${guide.wordCount.toLocaleString(
        "en-US"
      )} words · Reviewed ${data.site.updated}</p>
    </header>
    <div class="prose">${article}</div>
    <aside class="guide-tools">
      <h2>Keep working</h2>
      <p><a href="../site/practice-log.html">Print the practice log</a> · <a href="../site/public-domain-checklist.html">Print the copyright check</a> · <a href="../site/catalog.html">Browse the catalog</a></p>
    </aside>
  </article>
</main>`;

  return page({
    title: `${guide.title} | ${data.site.title}`,
    description: guide.description,
    body,
    base: "../site/",
    active: "guide"
  });
}

function buildPrintable(source, outputName, title, description) {
  const markdown = fs.readFileSync(path.join(ROOT, source), "utf8");
  const article = renderMarkdown(markdown, "site");
  const body = `<main id="main">
  <article class="printable-page">
    <nav class="breadcrumb no-print" aria-label="Breadcrumb"><a href="./index.html">Home</a> <span aria-hidden="true">/</span> <span>${escapeHtml(
      title
    )}</span></nav>
    <div class="prose printable-content">${article}</div>
    <aside class="print-hint no-print">
      <p><strong>Print tip:</strong> Use your browser's Print command. This page is designed for US Letter paper with no navigation or site footer in the print output.</p>
      <button class="button" type="button" onclick="window.print()">Print this page</button>
    </aside>
  </article>
</main>`;

  return page({
    title: `${title} | ${data.site.title}`,
    description,
    body,
    base: "./",
    active: "printable"
  });
}

function buildFreebieMarkdown(category) {
  const resources = data.resources.filter((resource) => resource.category === category.slug);
  const entries = resources
    .map(
      (resource) => `### [${resource.name}](${resource.url})

**Copyright:** ${resource.copyright}

**Instrument:** ${resource.instrument}

**Difficulty:** ${resource.difficulty}

**Download / print format:** ${resource.format}

**Best for:** ${resource.bestFor}

**Check before you print:** ${resource.note}

**Tags:** ${resource.tags.map((tag) => `\`${tag}\``).join(" ")}
`
    )
    .join("\n");

  return `# ${category.name}

${category.intro}

[Back to the freebies index](README.md) · [Interactive catalog](../site/catalog.html) · [Pre-share checklist](../site/public-domain-checklist.html) · [Verification guide](../guides/public-domain-verification.md)

## Entries

${entries}
## A sane next step

Pick one entry, open the source page, and read its rights statement before you download. If the rights statement is missing or confusing, use the [public-domain checklist](../site/public-domain-checklist.html) or choose another source.

The fields above are a starting point, not a legal opinion. Copyright can differ by country, by edition, and by the use you have in mind (private practice, worship, performance, recording, or posting online).
`;
}

function buildFreebiesReadme() {
  const rows = data.categories
    .map((category) => {
      const count = data.resources.filter((resource) => resource.category === category.slug).length;
      return `| ${category.name} | ${count} | [Markdown](${category.slug}.md) | [Web catalog](../site/catalog.html#${category.slug}) |`;
    })
    .join("\n");

  const featured = data.resources
    .filter((resource) => resource.featured)
    .map((resource) => `- [${resource.name}](${resource.url}) — ${resource.bestFor}`)
    .join("\n");

  return `# The Legal Free Music Shelf: freebies directory

A curated, local-first directory of legal free sheet music, public-domain method books, sight-reading drills, and practice tools for students, teachers, and church musicians.

Every entry names the copyright status, instrument, difficulty, and download or print format. The project also includes a printable practice log and a one-page checklist for verifying public-domain status before sharing.

## Browse by category

| Category | Entries | Markdown | Web |
| --- | ---: | --- | --- |
${rows}

## Start with these

${featured}

## How to use the directory

1. Open the category page or the [interactive catalog](../site/catalog.html).
2. Read the **Copyright** line and the **Check before you print** note.
3. Open the source page and confirm the exact file's rights statement.
4. For anything you plan to copy, post, record, or share, use the [public-domain checklist](../site/public-domain-checklist.html).
5. Track your work with the [printable practice log](../site/practice-log.html).

## Printable tools

- [Practice log (HTML)](../site/practice-log.html) · [Practice log source](../printables/practice-log.md)
- [Public-domain checklist (HTML)](../site/public-domain-checklist.html) · [Checklist source](../printables/public-domain-checklist.md)

## Guides

- [How to verify public-domain status](../guides/public-domain-verification.md)
- [Build a church music binder](../guides/church-music-binder.md)
- [A 15-minute sight-reading practice plan](../guides/sight-reading-practice-plan.md)

## Copyright note

This directory links to third-party sources. It does not host or relicense their files. A source's copyright statement can change, and a work can be public domain in one country but protected in another. Verify before you share.

Site code and original text: Copyright (c) 2026 Asdale Dynamics, LLC, under the MIT License. Linked music, books, and tools keep their own licenses.
`;
}

function write(relativePath, content) {
  const destination = path.join(ROOT, relativePath);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, content);
}

function build() {
  if (!fs.existsSync(SITE_DIR)) fs.mkdirSync(SITE_DIR, { recursive: true });

  write("site/index.html", buildIndex());
  write("site/catalog.html", buildCatalog());
  write("site/guides.html", buildGuidesIndex());

  for (const guide of guideFiles) {
    write(`guides/${guide.slug}.html`, buildGuidePage(guide));
  }

  write(
    "site/practice-log.html",
    buildPrintable(
      "printables/practice-log.md",
      "practice-log.html",
      "Printable practice log",
      "A one-page weekly practice log for students, teachers, and church musicians."
    )
  );
  write(
    "site/public-domain-checklist.html",
    buildPrintable(
      "printables/public-domain-checklist.md",
      "public-domain-checklist.html",
      "Public-domain sharing checklist",
      "A one-page checklist for verifying public-domain status before copying, printing, performing, or posting sheet music."
    )
  );

  for (const category of data.categories) {
    write(`freebies/${category.slug}.md`, buildFreebieMarkdown(category));
  }
  write("freebies/README.md", buildFreebiesReadme());

  const totalWords = guideFiles.reduce((sum, guide) => sum + guide.wordCount, 0);
  console.log(
    `Built ${data.resources.length} resources, ${data.categories.length} categories, ${guideFiles.length} guides (${totalWords.toLocaleString(
      "en-US"
    )} words).`
  );
}

if (require.main === module) {
  build();
}

module.exports = {
  build,
  renderMarkdown,
  countWords,
  rewriteLink,
  guideFiles
};
