"use strict";

const ICONS = { pass: "✓", warn: "!", fail: "✗" };

function renderTerminal(report) {
  const lines = [`itch-page-ready: ${report.score}/100 (${report.grade})`, ""];
  for (const c of report.checks) {
    lines.push(`${ICONS[c.status]} [${c.level}] ${c.title} — ${c.detail}`);
    if (c.advice) lines.push(`    → ${c.advice}`);
  }
  lines.push("", `Required failures: ${report.requiredFailures}`);
  lines.push("Sizes/limits are recommended values; see itch.io documentation for official requirements.");
  return lines.join("\n");
}

function renderMarkdown(report) {
  const lines = [
    `# itch.io page readiness: ${report.score}/100 (${report.grade})`,
    "",
    "| Status | Level | Check | Detail |",
    "| --- | --- | --- | --- |",
  ];
  for (const c of report.checks) {
    lines.push(`| ${ICONS[c.status]} ${c.status} | ${c.level} | ${c.title} | ${String(c.detail).replace(/\|/g, "\\|")} |`);
  }
  const next = report.checks.filter((c) => c.advice);
  if (next.length) {
    lines.push("", "## Next steps", "");
    for (const c of next) lines.push(`- **${c.title}**: ${c.advice}`);
  }
  lines.push("", "_Sizes/limits are recommended values; see itch.io documentation for official requirements._");
  return lines.join("\n");
}

function renderJson(report) {
  return JSON.stringify(report, null, 2);
}

module.exports = { renderTerminal, renderMarkdown, renderJson };
