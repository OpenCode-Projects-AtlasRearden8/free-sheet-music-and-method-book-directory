# Status

## What was built

The Legal Free Music Shelf is a local-first freebies directory and static website for legal free sheet music, public-domain method books, sight-reading drills, and practice tools.

- 22 curated resources across 4 categories.
- 10 sheet music sources, 7 method-book sources, 2 sight-reading drill sites, and 3 practice tools.
- Markdown category pages in `freebies/`.
- Static HTML catalog with category filters and keyword search.
- Three original guides, each over 3,000 words, in Markdown and generated HTML.
- A printable weekly practice log in Markdown and HTML.
- A printable public-domain sharing checklist in Markdown and HTML.
- A dependency-free local static server.
- An offline Node test suite.

## How to run it

Requirements: Node.js 18 or newer.

```bash
npm test
```

```bash
npm run build
```

```bash
npm run serve
```

Open `http://localhost:8080/site/`.

You can also open `site/index.html` directly in a browser. The site uses relative links and needs no build step to view the committed output.

## Verification results

Verified on 2026-11-27.

- `npm test` passes: 13 tests, 0 failures.
- `npm run build` completes: 22 resources, 4 categories, 3 guides, 10,655 guide words.
- Guide word counts: 4,234 / 3,363 / 3,058. All are above 3,000.
- All local links in the generated HTML and Markdown resolve.
- The catalog renders all 22 entries and all 4 category anchors.
- The printable practice log and checklist exist in both Markdown and HTML.
- The local server returns 200 for the home, catalog, guide, and practice-log pages, and redirects `/` to `/site/`.
- The license copyright line is exact, and the README credits Asdale Dynamics, LLC.
- No `.github/workflows` files, unfinished-content markers, or obvious secret patterns are present.

## Known gaps

- Copyright guidance is U.S.-focused and educational, not legal advice. Users must verify the exact item for their country and intended use.
- External source links are not fetched by the test suite because the suite must run offline. Sources can move, change terms, or block automated requests.
- The catalog filter is client-side JavaScript. The static catalog is fully readable without JavaScript, but there is no automated browser test for the filter interaction.
- The project does not host scores, audio, or PDFs. It links to third-party sources and summarizes their stated rights information.
- The printable practice log is a print-styled HTML page, not a fillable PDF form.
- Accessibility uses semantic HTML, a skip link, visible focus styles, and print styles, but it has not been audited with a screen reader or a formal accessibility tool.
- No remote repository was created and nothing was pushed or published. The work is committed locally only.

## Maintenance

Edit `data/resources.json`, then run:

```bash
npm run build
npm test
```

Generated files in `site/`, `guides/*.html`, and `freebies/*.md` should be rebuilt from the source data and source guides rather than edited by hand.
