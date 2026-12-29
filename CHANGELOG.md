# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-28

### Added
- Initial release: audit a folder of itch.io page assets (cover, banner,
  screenshots, trailer, tagline, description, tags, pricing, build,
  AI disclosure, page.json metadata) with a weighted 0-100 score.
- Terminal, Markdown, and JSON reports; `--strict` and `--fail-under` CI gates.
- Zero-dependency PNG/JPEG/GIF/WebP header parsing for image dimensions.
