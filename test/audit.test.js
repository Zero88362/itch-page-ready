"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { audit } = require("../src/index");
const { parseImageSize } = require("../src/image-size");
const { renderTerminal, renderMarkdown, renderJson } = require("../src/render");
const { makePng, tmpDir, write, completePage, LONG_DESC } = require("./fixtures");

test("parses PNG dimensions from header", () => {
  assert.deepEqual(parseImageSize(makePng(630, 500)), { format: "png", width: 630, height: 500 });
});

test("parses GIF dimensions from header", () => {
  const buf = Buffer.alloc(10);
  buf.write("GIF89a", 0, "ascii");
  buf.writeUInt16LE(320, 6);
  buf.writeUInt16LE(240, 8);
  assert.deepEqual(parseImageSize(buf), { format: "gif", width: 320, height: 240 });
});

test("complete page scores 100 with no required failures", () => {
  const report = audit(completePage(tmpDir()));
  assert.equal(report.score, 100);
  assert.equal(report.grade, "A");
  assert.equal(report.requiredFailures, 0);
});

test("empty folder scores low and fails required checks", () => {
  const report = audit(tmpDir());
  assert.ok(report.score < 20);
  assert.ok(report.requiredFailures >= 4);
});

test("wrong cover ratio fails cover-size", () => {
  const dir = completePage(tmpDir());
  write(path.join(dir, "cover.png"), makePng(1000, 1000));
  const report = audit(dir);
  assert.equal(report.checks.find((c) => c.id === "cover-size").status, "fail");
});

test("small cover with right ratio warns", () => {
  const dir = completePage(tmpDir());
  write(path.join(dir, "cover.png"), makePng(315, 250));
  const report = audit(dir);
  assert.equal(report.checks.find((c) => c.id === "cover-size").status, "warn");
});

test("too many tags warns, long tagline warns", () => {
  const dir = completePage(tmpDir());
  write(path.join(dir, "tags.txt"), Array.from({ length: 14 }, (_, i) => `tag${i}`).join("\n"));
  write(path.join(dir, "tagline.txt"), "x".repeat(200));
  const report = audit(dir);
  assert.equal(report.checks.find((c) => c.id === "tags").status, "warn");
  assert.equal(report.checks.find((c) => c.id === "tagline").status, "warn");
});

test("page.json metadata satisfies text checks", () => {
  const dir = tmpDir();
  write(path.join(dir, "cover.png"), makePng(630, 500));
  for (let i = 1; i <= 3; i++) write(path.join(dir, "screenshots", `s${i}.png`), makePng(1280, 720));
  write(path.join(dir, "index.html"), "<html></html>");
  write(path.join(dir, "page.json"), JSON.stringify({
    tagline: "Short and sweet.",
    description: LONG_DESC,
    tags: ["a", "b", "c", "d", "e"],
    price: "$5",
    trailer: "https://youtu.be/example",
    aiDisclosure: "None.",
  }));
  const report = audit(dir);
  assert.equal(report.requiredFailures, 0);
  assert.ok(report.score >= 90);
});

test("invalid page.json is a required failure", () => {
  const dir = completePage(tmpDir());
  write(path.join(dir, "page.json"), "{not json");
  const report = audit(dir);
  assert.equal(report.checks.find((c) => c.id === "metadata-json").status, "fail");
});

test("renderers produce output", () => {
  const report = audit(completePage(tmpDir()));
  assert.match(renderTerminal(report), /100\/100/);
  assert.match(renderMarkdown(report), /\| Status \|/);
  assert.equal(JSON.parse(renderJson(report)).score, 100);
});

test("CLI --strict exits 1 on empty folder, 0 on complete page", () => {
  const cli = path.join(__dirname, "..", "src", "cli.js");
  assert.throws(() => execFileSync(process.execPath, [cli, tmpDir(), "--strict"], { stdio: "pipe" }));
  const out = execFileSync(process.execPath, [cli, completePage(tmpDir()), "--strict"], { encoding: "utf8" });
  assert.match(out, /100\/100/);
});
