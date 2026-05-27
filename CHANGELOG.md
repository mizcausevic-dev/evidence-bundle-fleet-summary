# Changelog

## v0.1.0 — 2026-05-26

- Initial release: `summarize(manifests, opts?)` → `FleetReport` with per-purpose counts + per-bundle rows + finding list.
- 8 finding codes spanning lifecycle (`bundle-expired`), audit hygiene (`unsigned-regulated-bundle`, `no-items`), cross-bundle integrity (`cross-bundle-hash-collision` — same sha256 claimed by 2+ bundles), scale (`oversized-bundle`), and completeness (`no-provenance`, `no-relationships`, `no-labels`).
- `REGULATED_PURPOSES` set drives the `unsigned-regulated-bundle` rule (audit-evidence + compliance-disclosure + regulatory-submission).
- Configurable oversized threshold via `--oversized-mb` (default 100 MB).
- Formatters: `toMarkdown(report)` (with humanized sizes) and `toSummary(report)`.
- CLI: `evidence-bundle-fleet-summary <bundles-dir>` with `--format json|markdown|summary`, `--now <iso>`, `--oversized-mb N`, `--fail-on-high`, `--out FILE`.
- 6-bundle fixture corpus covering audit (clean + collision-twin), expired incident-response, unsigned regulatory, RAG citation, and an empty placeholder.
- Completes the fleet-summary trio alongside `agent-card-fleet-summary` and `prompt-provenance-fleet-summary`.
- Node 20/22 CI (lint, typecheck, coverage, build, demo, `npm audit`), AGPL-3.0-or-later, Dependabot.
