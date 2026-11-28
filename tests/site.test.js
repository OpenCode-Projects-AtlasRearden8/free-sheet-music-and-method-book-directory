"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const SITE = path.join(ROOT, "site");
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "resources.json"), "utf8"));
const REQUIRED_RESOURCE_FIELDS = [
  "id",
  "name",
  "url",
  "category",
  "copyright",
  "instrument",
  "difficulty",
  "format",
  "bestFor",
  "note",
  "tags"
];
const TEXT_EXTENSIONS = new Set([".md", ".html", ".js", ".json", ".css", ".txt"]);
const FORBIDDEN_MARKERS = /\b(TODO|TBD|FIXME)\b|Lorem ipsum|coming soon/gi;

execFileSync(process.execPath, [path.join(ROOT, "scripts", "build.js")], {
  cwd: ROOT,
  stdio: "pipe"
});

function walk(directory, predicate = () => true) {
  const results = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(fullPath, predicate));
    } else if (predicate(fullPath)) {
      results.push(fullPath);
    }
  }
  return results;
}

function relative(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function countWords(text) {
  return (text.match(/\b[\p{L}\p{N}'’-]+\b/gu) || []).length;
}

function decodeHtmlAttribute(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function extractLinks(filePath, content) {
  const links = [];
  if (filePath.endsWith(".html")) {
    for (const match of content.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      links.push(match[1]);
    }
  }
  if (filePath.endsWith(".md")) {
    for (const match of content.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
      links.push(match[1]);
    }
  }
  return links;
}

function isExternalLink(link) {
  return /^(https?:|mailto:|tel:|data:|\/\/)/i.test(link);
}

function assertLocalLinks(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const links = extractLinks(filePath, content);
  const failures = [];

  for (const rawLink of links) {
    const link = decodeHtmlAttribute(rawLink);
    if (!link || link.startsWith("#") || isExternalLink(link)) continue;

    const [withoutHash] = link.split("#");
    const [targetPath] = withoutHash.split("?");
    if (!targetPath) continue;

    const resolved = path.resolve(path.dirname(filePath), targetPath);
    if (!fs.existsSync(resolved)) {
      failures.push(`${relative(filePath)} -> ${link}`);
    }
  }

  assert.deepEqual(failures, [], `Broken local links:\n${failures.join("\n")}`);
}

test("build creates the expected site and catalog pages", () => {
  const expected = [
    "site/index.html",
    "site/catalog.html",
    "site/guides.html",
    "site/practice-log.html",
    "site/public-domain-checklist.html",
    "guides/public-domain-verification.html",
    "guides/church-music-binder.html",
    "guides/sight-reading-practice-plan.html",
    "freebies/README.md",
    "freebies/sheet-music.md",
    "freebies/method-books.md",
    "freebies/sight-reading.md",
    "freebies/practice-tools.md"
  ];

  for (const file of expected) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), `Missing build output: ${file}`);
  }
});

test("catalog data is complete and internally consistent", () => {
  assert.ok(DATA.resources.length >= 12, "Catalog should have a useful number of resources");
  assert.equal(new Set(DATA.resources.map((resource) => resource.id)).size, DATA.resources.length);
  const categories = new Set(DATA.categories.map((category) => category.slug));

  for (const resource of DATA.resources) {
    for (const field of REQUIRED_RESOURCE_FIELDS) {
      assert.ok(
        resource[field] !== undefined && resource[field] !== "",
        `${resource.id || "unknown"} is missing ${field}`
      );
    }
    assert.match(resource.url, /^https:\/\//, `${resource.id} must use an https URL`);
    assert.ok(categories.has(resource.category), `${resource.id} has an unknown category`);
    assert.ok(Array.isArray(resource.tags) && resource.tags.length > 0, `${resource.id} needs tags`);
  }

  assert.equal(DATA.categories.length, 4);
  assert.equal(DATA.resources.filter((resource) => resource.featured).length, 5);
});

test("HTML catalog includes every entry and all four categories", () => {
  const catalog = fs.readFileSync(path.join(SITE, "catalog.html"), "utf8");
  const cardCount = (catalog.match(/class="resource-card"/g) || []).length;
  assert.equal(cardCount, DATA.resources.length);

  for (const resource of DATA.resources) {
    assert.ok(
      catalog.includes(escapeHtml(resource.name)),
      `Catalog is missing ${resource.name}`
    );
  }

  for (const category of DATA.categories) {
    assert.ok(catalog.includes(`id="${category.slug}"`), `Missing category anchor ${category.slug}`);
    assert.ok(catalog.includes(category.name), `Missing category name ${category.name}`);
  }
});

test("Markdown catalog pages state copyright, instrument, difficulty, and format", () => {
  for (const category of DATA.categories) {
    const filePath = path.join(ROOT, "freebies", `${category.slug}.md`);
    const content = fs.readFileSync(filePath, "utf8");
    const resources = DATA.resources.filter((resource) => resource.category === category.slug);

    for (const label of ["Copyright", "Instrument", "Difficulty", "Download / print format"]) {
      const matches = content.match(new RegExp(`\\*\\*${label}:\\*\\*`, "g")) || [];
      assert.equal(
        matches.length,
        resources.length,
        `${relative(filePath)} should have ${resources.length} ${label} fields`
      );
    }
  }
});

test("all three guides are substantive and include local links", () => {
  const guidePaths = [
    "guides/public-domain-verification.md",
    "guides/church-music-binder.md",
    "guides/sight-reading-practice-plan.md"
  ];

  for (const guidePath of guidePaths) {
    const fullPath = path.join(ROOT, guidePath);
    const content = fs.readFileSync(fullPath, "utf8");
    const words = countWords(content);
    assert.ok(words >= 3000, `${guidePath} has only ${words} words`);
    const localLinks = extractLinks(fullPath, content).filter(
      (link) => !isExternalLink(link) && !link.startsWith("#")
    );
    assert.ok(localLinks.length >= 2, `${guidePath} needs at least two working local links`);
    assertLocalLinks(fullPath);
  }
});

test("generated guide pages have one main heading and no broken local links", () => {
  for (const guidePath of [
    "guides/public-domain-verification.html",
    "guides/church-music-binder.html",
    "guides/sight-reading-practice-plan.html"
  ]) {
    const fullPath = path.join(ROOT, guidePath);
    const content = fs.readFileSync(fullPath, "utf8");
    const h1Count = (content.match(/<h1\b/g) || []).length;
    assert.equal(h1Count, 1, `${guidePath} should have exactly one h1`);
    assertLocalLinks(fullPath);
  }
});

test("printable tools are present in Markdown and HTML", () => {
  const log = fs.readFileSync(path.join(ROOT, "printables", "practice-log.md"), "utf8");
  const logHtml = fs.readFileSync(path.join(SITE, "practice-log.html"), "utf8");
  const checklist = fs.readFileSync(
    path.join(ROOT, "printables", "public-domain-checklist.md"),
    "utf8"
  );
  const checklistHtml = fs.readFileSync(
    path.join(SITE, "public-domain-checklist.html"),
    "utf8"
  );

  assert.match(log, /Twelve-week tracker/);
  assert.match(logHtml, /Twelve-week tracker/);
  assert.match(logHtml, /<table>/);
  assert.match(checklist, /Before you copy or share/);
  assert.match(checklistHtml, /Before you copy or share/);
  assert.match(checklistHtml, /☐/);
});

test("every local link in shipped HTML and Markdown resolves", () => {
  const files = [
    ...walk(SITE, (filePath) => filePath.endsWith(".html")),
    ...walk(path.join(ROOT, "guides"), (filePath) => filePath.endsWith(".md")),
    ...walk(path.join(ROOT, "freebies"), (filePath) => filePath.endsWith(".md")),
    ...walk(path.join(ROOT, "printables"), (filePath) => filePath.endsWith(".md")),
    path.join(ROOT, "README.md"),
    path.join(ROOT, "STATUS.md")
  ];

  for (const filePath of files) {
    assertLocalLinks(filePath);
  }
});

test("README has a copy-paste Usage section and credits the LLC", () => {
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  assert.match(readme, /^## Usage$/m);
  assert.match(readme, /```bash\nnpm test\n```/);
  assert.match(readme, /npm run build/);
  assert.match(readme, /npm run serve/);
  assert.match(readme, /Asdale Dynamics, LLC/);
});

test("license copyright line is exact", () => {
  const license = fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8");
  assert.ok(license.includes("Copyright (c) 2026 Asdale Dynamics, LLC"));
  assert.ok(license.includes("MIT License"));
});

test("idea gate is present and approved", () => {
  const idea = fs.readFileSync(path.join(ROOT, "idea.md"), "utf8");
  const lines = idea.trim().split("\n");
  assert.equal(lines.length, 6);
  for (const label of ["Problem:", "Who:", "Today:", "Alternatives:", "Why this wins:"]) {
    assert.ok(lines.some((line) => line.startsWith(label)), `Missing ${label}`);
  }
  assert.equal(lines[5], "VERDICT: BUILD");
});

test("shipped files do not contain unfinished-content markers", () => {
  const files = walk(ROOT, (filePath) => TEXT_EXTENSIONS.has(path.extname(filePath))).filter(
    (filePath) => !filePath.includes(`${path.sep}tests${path.sep}`)
  );

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, "utf8");
    const matches = content.match(FORBIDDEN_MARKERS);
    assert.equal(
      matches,
      null,
      `${relative(filePath)} contains unfinished marker: ${matches ? matches.join(", ") : ""}`
    );
  }
});

test("no GitHub Actions workflows or obvious secrets are present", () => {
  assert.equal(fs.existsSync(path.join(ROOT, ".github", "workflows")), false);

  const files = walk(ROOT, (filePath) => TEXT_EXTENSIONS.has(path.extname(filePath))).filter(
    (filePath) => !filePath.includes(`${path.sep}tests${path.sep}`)
  );
  const secretPatterns = [
    /AKIA[0-9A-Z]{16}/,
    /-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/,
    /\bsk-[A-Za-z0-9]{20,}\b/
  ];

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, "utf8");
    for (const pattern of secretPatterns) {
      assert.doesNotMatch(content, pattern, `${relative(filePath)} may contain a secret`);
    }
  }
});
