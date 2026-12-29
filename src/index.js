"use strict";

// itch-page-ready: audit a folder of itch.io page assets and score readiness.
// All dimensions/limits are recommended values; check itch.io's own
// documentation for the current official requirements.

const fs = require("node:fs");
const path = require("node:path");
const { imageSizeOfFile } = require("./image-size");

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);
const BUILD_EXTS = new Set([".zip", ".rar", ".7z", ".exe", ".dmg", ".AppImage", ".tar", ".gz", ".html"]);

function listFiles(root, depth = 0) {
  if (depth > 3) return [];
  let entries;
  try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { return []; }
  const out = [];
  for (const e of entries) {
    if (e.name.startsWith(".git")) continue;
    const full = path.join(root, e.name);
    if (e.isDirectory()) out.push(...listFiles(full, depth + 1));
    else if (e.isFile()) out.push(full);
  }
  return out;
}

function readText(file) {
  try { return fs.readFileSync(file, "utf8"); } catch { return null; }
}

function findByNames(files, names) {
  const lower = names.map((n) => n.toLowerCase());
  return files.find((f) => lower.includes(path.basename(f).toLowerCase())) || null;
}

function findStem(files, stems) {
  return files.find((f) => {
    const base = path.basename(f).toLowerCase();
    const stem = base.replace(/\.[^.]+$/, "");
    return stems.includes(stem) && IMAGE_EXTS.has(path.extname(base));
  }) || null;
}

function check(id, title, level, weight, status, detail, advice) {
  return { id, title, level, weight, status, detail, advice };
}

function audit(root) {
  const files = listFiles(root);
  const rel = (f) => path.relative(root, f);
  // Page-level assets (cover, tagline, ...) live at the folder root;
  // screenshots and builds may sit in subfolders.
  const rootFiles = files.filter((f) => !rel(f).includes(path.sep));
  const checks = [];

  // Optional structured metadata: page.json may carry tagline/tags/price/ai.
  let meta = {};
  let metaError = null;
  const metaFile = findByNames(rootFiles, ["page.json", "itch.json"]);
  if (metaFile) {
    try { meta = JSON.parse(readText(metaFile) || "{}"); }
    catch (err) { metaError = err.message; }
  }
  if (metaError) {
    checks.push(check("metadata-json", "page.json is valid JSON", "required", 6, "fail",
      `${rel(metaFile)}: ${metaError}`, "Fix the JSON syntax so tools can read your page metadata."));
  }

  // Cover image: itch.io cover is commonly 630x500 (ratio 315:250).
  const cover = findStem(rootFiles, ["cover", "cover-image", "capsule"]);
  if (!cover) {
    checks.push(check("cover", "Cover image present", "required", 14, "fail",
      "No cover.(png|jpg|gif|webp) found.",
      "Add a cover image; 630x500 is the commonly recommended size."));
    checks.push(check("cover-size", "Cover size / ratio", "recommended", 8, "fail",
      "No cover to measure.", "Export the cover at 630x500 (or a multiple, same ratio)."));
  } else {
    checks.push(check("cover", "Cover image present", "required", 14, "pass", rel(cover), ""));
    const size = imageSizeOfFile(cover);
    if (!size) {
      checks.push(check("cover-size", "Cover size / ratio", "recommended", 8, "warn",
        `${rel(cover)}: could not read dimensions.`, "Use PNG/JPEG/GIF/WebP so dimensions can be verified."));
    } else {
      const ratio = size.width / size.height;
      const target = 630 / 500;
      const ratioOk = Math.abs(ratio - target) / target < 0.02;
      const bigEnough = size.width >= 630 && size.height >= 500;
      const status = ratioOk && bigEnough ? "pass" : ratioOk ? "warn" : "fail";
      checks.push(check("cover-size", "Cover size / ratio", "recommended", 8, status,
        `${rel(cover)} is ${size.width}x${size.height} (recommended 630x500).`,
        status === "pass" ? "" : "Match the 630x500 ratio so the cover is not cropped in listings."));
    }
  }

  // Banner (optional, wide image at top of page).
  const banner = findStem(rootFiles, ["banner", "header", "background"]);
  if (!banner) {
    checks.push(check("banner", "Page banner present", "optional", 4, "fail",
      "No banner image found.", "Optional: a wide banner (e.g. 960px+ wide) makes the page look finished."));
  } else {
    const size = imageSizeOfFile(banner);
    const ok = size && size.width >= 960;
    checks.push(check("banner", "Page banner present", "optional", 4, ok ? "pass" : "warn",
      size ? `${rel(banner)} is ${size.width}x${size.height}.` : `${rel(banner)} (size unreadable).`,
      ok ? "" : "A banner at least 960px wide is recommended."));
  }

  // Screenshots: screenshots/ folder or screenshot_* names.
  const shots = files.filter((f) => {
    const parts = rel(f).split(path.sep).map((p) => p.toLowerCase());
    const base = path.basename(f).toLowerCase();
    return IMAGE_EXTS.has(path.extname(base)) &&
      (parts.includes("screenshots") || parts.includes("screenshot") || base.startsWith("screenshot"));
  });
  const shotStatus = shots.length >= 3 ? "pass" : shots.length > 0 ? "warn" : "fail";
  checks.push(check("screenshots", "At least 3 screenshots", "required", 12, shotStatus,
    `${shots.length} screenshot(s) found.`,
    shotStatus === "pass" ? "" : "Add at least 3 screenshots (GIFs count and autoplay well on itch.io)."));
  if (shots.length > 0) {
    const small = shots.filter((f) => {
      const s = imageSizeOfFile(f);
      return s && (s.width < 640 || s.height < 360);
    });
    checks.push(check("screenshot-size", "Screenshots are large enough", "recommended", 6,
      small.length === 0 ? "pass" : "warn",
      small.length === 0 ? "All screenshots are at least 640x360."
        : `${small.length} screenshot(s) below 640x360: ${small.map(rel).join(", ")}`,
      small.length === 0 ? "" : "Re-export small screenshots at a larger resolution."));
  }

  // Trailer: file or a link file pointing at YouTube/Vimeo.
  const trailerFile = files.find((f) => /\.(mp4|mov|webm)$/i.test(f) && /trailer|video/i.test(path.basename(f)));
  const trailerLinkFile = findByNames(rootFiles, ["trailer.txt", "video.txt", "trailer.url"]);
  const trailerText = (trailerLinkFile && readText(trailerLinkFile)) || meta.trailer || "";
  const hasTrailer = Boolean(trailerFile) || /youtube\.com|youtu\.be|vimeo\.com/i.test(trailerText);
  checks.push(check("trailer", "Trailer video or link", "recommended", 8, hasTrailer ? "pass" : "fail",
    hasTrailer ? (trailerFile ? rel(trailerFile) : "Trailer link found.") : "No trailer file or YouTube/Vimeo link.",
    hasTrailer ? "" : "Add trailer.txt with a YouTube/Vimeo URL; pages with video convert better."));

  // Tagline / short description.
  const taglineFile = findByNames(rootFiles, ["tagline.txt", "short-description.txt", "subtitle.txt"]);
  const tagline = ((taglineFile && readText(taglineFile)) || meta.tagline || "").trim();
  if (!tagline) {
    checks.push(check("tagline", "Tagline / short description", "required", 10, "fail",
      "No tagline.txt or page.json tagline.", "Write a one-line tagline; it shows in listings and search."));
  } else {
    const ok = tagline.length <= 120;
    checks.push(check("tagline", "Tagline / short description", "required", 10, ok ? "pass" : "warn",
      `${tagline.length} characters (recommended <= 120).`,
      ok ? "" : "Shorten the tagline so it is not truncated in listings."));
  }

  // Description body.
  const descFile = findByNames(rootFiles, ["description.md", "description.txt", "about.md"]);
  const desc = ((descFile && readText(descFile)) || meta.description || "").trim();
  const words = desc ? desc.split(/\s+/).filter(Boolean).length : 0;
  const descStatus = words >= 80 ? "pass" : words > 0 ? "warn" : "fail";
  checks.push(check("description", "Page description body", "required", 10, descStatus,
    desc ? `${words} words.` : "No description.md found.",
    descStatus === "pass" ? "" : "Write at least ~80 words: hook, features, controls, content notes."));

  // Tags: itch.io commonly allows up to 10 tags.
  const tagsFile = findByNames(rootFiles, ["tags.txt", "tags.json"]);
  let tags = Array.isArray(meta.tags) ? meta.tags : [];
  if (tagsFile) {
    const raw = readText(tagsFile) || "";
    if (tagsFile.endsWith(".json")) { try { tags = JSON.parse(raw); } catch { tags = []; } }
    else tags = raw.split(/[\n,]/).map((t) => t.trim()).filter(Boolean);
  }
  const tagStatus = tags.length >= 5 && tags.length <= 10 ? "pass" : tags.length > 0 ? "warn" : "fail";
  checks.push(check("tags", "Tags (5-10)", "recommended", 8, tagStatus,
    `${tags.length} tag(s)${tags.length ? ": " + tags.join(", ") : ""}.`,
    tagStatus === "pass" ? "" : "Use 5-10 specific tags (genre, mood, mechanics); avoid repeating the title."));

  // Pricing note.
  const priceFile = findByNames(rootFiles, ["price.txt", "pricing.txt"]);
  const price = ((priceFile && readText(priceFile)) || (meta.price != null ? String(meta.price) : "")).trim();
  checks.push(check("pricing", "Pricing decided", "recommended", 6, price ? "pass" : "fail",
    price ? `Price note: ${price.slice(0, 60)}` : "No price.txt or page.json price.",
    price ? "" : "Decide free / pay-what-you-want / fixed price and note it in price.txt."));

  // Downloadable build or HTML5 entry.
  const builds = files.filter((f) => {
    const base = path.basename(f).toLowerCase();
    return BUILD_EXTS.has(path.extname(base)) && !/cover|banner|screenshot/.test(base);
  });
  const hasIndex = files.some((f) => path.basename(f).toLowerCase() === "index.html");
  const hasBuild = builds.length > 0 || hasIndex;
  checks.push(check("build", "Downloadable build or HTML5 entry", "required", 10, hasBuild ? "pass" : "fail",
    hasBuild ? (hasIndex ? "index.html found (HTML5)." : builds.map(rel).join(", "))
      : "No build archive or index.html found.",
    hasBuild ? "" : "Add the game build (zip) or an HTML5 index.html before publishing."));
  if (builds.length > 0) {
    const big = builds.filter((f) => { try { return fs.statSync(f).size > 1024 * 1024 * 1024; } catch { return false; } });
    checks.push(check("build-size", "Build size sanity", "optional", 3, big.length ? "warn" : "pass",
      big.length ? `${big.length} build file(s) over 1 GiB.` : "No build file over 1 GiB.",
      big.length ? "Very large builds may need butler / external hosting; verify current itch.io limits." : ""));
  }

  // AI disclosure: itch.io asks creators to disclose generative AI use.
  const aiFile = findByNames(rootFiles, ["ai-disclosure.md", "ai-disclosure.txt", "ai.txt"]);
  const aiText = ((aiFile && readText(aiFile)) || meta.aiDisclosure || "").trim();
  checks.push(check("ai-disclosure", "AI-use disclosure decided", "recommended", 5, aiText ? "pass" : "fail",
    aiText ? "Disclosure note present." : "No ai-disclosure note.",
    aiText ? "" : "Note whether generative AI was used; itch.io asks creators to disclose it on the page."));

  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => s + (c.status === "pass" ? c.weight : c.status === "warn" ? c.weight / 2 : 0), 0);
  const score = totalWeight ? Math.round((earned / totalWeight) * 100) : 0;
  const grade = score >= 90 ? "A" : score >= 75 ? "B" : score >= 60 ? "C" : score >= 40 ? "D" : "F";
  const requiredFailures = checks.filter((c) => c.level === "required" && c.status === "fail").length;

  return { root, score, grade, requiredFailures, checks };
}

module.exports = { audit };
