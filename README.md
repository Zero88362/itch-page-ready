# itch-page-ready

[![CI](https://github.com/Zero88362/itch-page-ready/actions/workflows/ci.yml/badge.svg)](https://github.com/Zero88362/itch-page-ready/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-339933.svg)](https://nodejs.org/)

**Audit your itch.io page assets before you hit publish.**

`itch-page-ready` is a zero-dependency command-line tool that checks a folder
of itch.io page materials — cover image, banner, screenshots, trailer,
tagline, description, tags, pricing, downloadable build, and AI-use
disclosure — and gives you a 0-100 readiness score with concrete next steps.

It runs fully offline, reads only image headers (never decodes pixels), and
needs no configuration. Sizes and limits below are recommended values; check
itch.io's own documentation for the current official requirements. This
project is not affiliated with itch.io.

## Quick start

Node.js 20 or newer is required. Until the first npm release, clone and run:

```bash
git clone https://github.com/Zero88362/itch-page-ready.git
node ./itch-page-ready/src/cli.js /path/to/your/page-assets
```

## Folder layout

```
page-assets/
  cover.png            # 630x500 recommended
  banner.png           # optional, 960px+ wide recommended
  screenshots/         # at least 3, 640x360 or larger (GIFs count)
  trailer.txt          # YouTube/Vimeo URL (or a trailer.mp4)
  tagline.txt          # one line, <= 120 characters recommended
  description.md       # page body, ~80+ words recommended
  tags.txt             # one tag per line, 5-10 recommended
  price.txt            # e.g. "Pay what you want, suggested $5"
  game.zip             # downloadable build (or index.html for HTML5)
  ai-disclosure.md     # whether generative AI was used
```

Text fields can also live in a single `page.json`
(`tagline`, `description`, `tags`, `price`, `trailer`, `aiDisclosure`).

See [`examples/sample-page`](examples/sample-page) for a complete example.

## Usage

```bash
itch-page-ready ./page-assets                  # terminal report
itch-page-ready ./page-assets --format markdown --output report.md
itch-page-ready ./page-assets --format json
itch-page-ready ./page-assets --strict         # exit 1 if a required check fails
itch-page-ready ./page-assets --fail-under 80  # CI score gate
```

Example output:

```
itch-page-ready: 100/100 (A)

✓ [required] Cover image present — cover.png
✓ [recommended] Cover size / ratio — cover.png is 630x500 (recommended 630x500).
✓ [required] At least 3 screenshots — 3 screenshot(s) found.
...
Required failures: 0
```

## CI

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 20
- run: node ./itch-page-ready/src/cli.js ./page-assets --strict --fail-under 80
```

## Library use

```js
const { audit } = require("itch-page-ready");
const report = audit("./page-assets");
console.log(report.score, report.grade, report.requiredFailures);
```

## Checks

| Check | Level | What it verifies |
| --- | --- | --- |
| Cover image present | required | `cover.(png\|jpg\|gif\|webp)` exists |
| Cover size / ratio | recommended | 630x500 ratio, not smaller |
| Page banner | optional | banner at least 960px wide |
| Screenshots | required | at least 3 screenshots |
| Screenshot size | recommended | each at least 640x360 |
| Trailer | recommended | video file or YouTube/Vimeo link |
| Tagline | required | present, <= 120 characters |
| Description | required | ~80+ words |
| Tags | recommended | 5-10 tags |
| Pricing | recommended | price decision noted |
| Build | required | build archive or HTML5 `index.html` |
| Build size | optional | no build file over 1 GiB |
| AI disclosure | recommended | AI-use note decided |
| page.json validity | required | metadata JSON parses (when present) |

## License

MIT — see [LICENSE](LICENSE).
