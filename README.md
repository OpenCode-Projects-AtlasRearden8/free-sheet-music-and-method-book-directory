# The Legal Free Music Shelf

A small, local-first directory of legal free sheet music, public-domain method books, sight-reading drills, and practice tools for students, teachers, and church musicians.

Every entry notes **copyright status, instrument, difficulty, and download or print format**. The project also includes a printable practice log and a one-page checklist for verifying public-domain status before sharing. There is no account, no tracking, no paywall, and no scraped PDF library.

Built and maintained by **Asdale Dynamics, LLC**.

## Why this exists

A volunteer church pianist needs a legal hymn score and a practice plan, but search results are full of modern copyrighted arrangements and pages that do not state reuse terms. A student needs an old method book that is actually free. A teacher needs a short list of sources that will not create a copyright problem for a recital handout.

This directory is deliberately small. It points to sources that publish rights information, explains what to verify, and gives you paper tools for the rehearsal itself.

## What is inside

- **22 curated resources** across four categories: sheet music, method books, sight-reading, and practice tools.
- **Markdown catalog pages** in [`freebies/`](freebies/README.md) for offline reading and printing.
- **A static HTML site** in [`site/`](site/index.html) with search, category filters, and print styles.
- **Three long-form guides** in [`guides/`](guides/public-domain-verification.md):
  - Public-domain verification before you print or share.
  - Building a legal, organized church music binder.
  - A 15-minute sight-reading practice plan.
- **Printable tools**:
  - [Practice log](printables/practice-log.md) (also available as [HTML](site/practice-log.html)).
  - [Public-domain checklist](printables/public-domain-checklist.md) (also available as [HTML](site/public-domain-checklist.html)).
- **Automated offline tests** that verify the build, local links, required fields, word counts, and guardrails.

## Usage

Requirements: Node.js 18 or newer. There are no runtime or test dependencies.

Run the tests:

```bash
npm test
```

Rebuild the generated Markdown and HTML:

```bash
npm run build
```

Serve the site locally:

```bash
npm run serve
```

Then open:

```text
http://localhost:8080/site/
```

You can also open `site/index.html` directly in a browser. The site uses relative links, so it works without a server. The local server is useful when you want a clean URL and correct MIME types.

Print the practice log or checklist from the browser with `Ctrl+P` (Windows/Linux) or `Cmd+P` (macOS). The print styles remove navigation and site chrome.

## Project layout

```text
data/resources.json          Source data for the catalog
freebies/                    Generated Markdown category pages
guides/                      Long-form guides (Markdown + generated HTML)
printables/                  Markdown source for the printable tools
scripts/build.js             Builds the site, guide HTML, and catalog pages
scripts/serve.js             Dependency-free local static server
site/                        Static HTML site and assets
tests/                       Offline Node test suite
```

## How the catalog is maintained

The catalog lives in [`data/resources.json`](data/resources.json). Each entry has:

- `name`, `url`, and `category`
- `copyright` — the source's own rights signal
- `instrument`
- `difficulty`
- `format` — download or print format
- `bestFor` — a concrete use case
- `note` — the check people should make before printing
- `tags` and optional `featured`

After editing the data, run `npm run build`. The build writes the category Markdown and the static catalog. Do not hand-edit generated files unless you also update the source data.

## Copyright and legal notes

This project does **not** host or relicense third-party music, books, or tools. It links to sources and summarizes their stated terms. A source's terms can change, and a work can be public domain in one country but protected in another.

The guides and checklist are educational tools, not legal advice. Verify the exact item for your country and intended use before copying, printing, performing, recording, or posting it. When a decision is high-risk or commercial, consult a qualified attorney.

The site code and original text are released under the MIT License. Linked music, books, and tools keep their own licenses. See [`LICENSE`](LICENSE).

## Verification

The test suite checks:

- The build completes without external network access.
- The catalog contains all configured entries and required fields.
- Every generated local link points to a real file.
- The three guides are present, contain at least 3,000 words each, and include working local links.
- The printable practice log and checklist exist in Markdown and HTML.
- No unfinished-content markers remain in the shipped files.
- The license copyright line is exact and the README credits Asdale Dynamics, LLC.
- No GitHub Actions workflow files are present.

Run it with:

```bash
npm test
```

See [`STATUS.md`](STATUS.md) for the current build counts, verification results, and known gaps.

## Credits

Created by **Asdale Dynamics, LLC** — beginner-friendly AI education, practical tools, and local-first resources.

Copyright (c) 2026 Asdale Dynamics, LLC.
