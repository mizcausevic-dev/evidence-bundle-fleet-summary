# evidence-bundle-fleet-summary

[![CI](https://github.com/mizcausevic-dev/evidence-bundle-fleet-summary/actions/workflows/ci.yml/badge.svg)](https://github.com/mizcausevic-dev/evidence-bundle-fleet-summary/actions/workflows/ci.yml)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/License-AGPL--3.0--or--later-blue.svg)](LICENSE)

Fleet-analyze a directory of [evidence-bundle](https://github.com/mizcausevic-dev/evidence-bundle-spec) `manifest.json` files. Counts by purpose, surfaces the governance gaps that hurt an audit — expired bundles, unsigned audit/compliance/regulatory bundles, **cross-bundle hash collisions** (the same content claimed by two different bundles), oversized bundles, and bundles with no provenance block.

Completes the fleet-summary trio:

- [`agent-card-fleet-summary`](https://github.com/mizcausevic-dev/agent-card-fleet-summary) — A2A AgentCards
- [`prompt-provenance-fleet-summary`](https://github.com/mizcausevic-dev/prompt-provenance-fleet-summary) — prompt-provenance docs
- **`evidence-bundle-fleet-summary`** — evidence bundles

Part of the [Kinetic Gain Suite](https://suite.kineticgain.com/).

---

## What it flags

| Code | Severity | Rule |
|---|---|---|
| `bundle-expired` | 🔴 | `bundle.expires_at` is in the past. |
| `unsigned-regulated-bundle` | 🔴 | `bundle.purpose` ∈ {`audit-evidence`, `compliance-disclosure`, `regulatory-submission`} but no `signature` block. |
| `cross-bundle-hash-collision` | 🔴 | Same `items[].sha256` appears in 2+ different bundles (an item is claimed by multiple bundles). |
| `no-items` | 🔴 | Bundle declares no `items[]`. |
| `oversized-bundle` | 🟠 | Total `items[].size_bytes` > 100 MB (configurable via `--oversized-mb`). |
| `no-provenance` | 🟠 | No `provenance` block at all. |
| `no-relationships` | 🟡 | No `relationships[]` declared. |
| `no-labels` | ℹ️ | No `bundle.labels` declared. |

## CLI

```
npx evidence-bundle-fleet-summary <bundles-dir>
    [--format json|markdown|summary]
    [--now <iso>] [--oversized-mb N]
    [--fail-on-high] [--out FILE]
```

Exit codes:

- `0` — no high findings (or `--fail-on-high` not set)
- `1` — high finding AND `--fail-on-high` set
- `2` — usage / I/O error

## Library

```ts
import { summarize, toMarkdown } from "evidence-bundle-fleet-summary";

const report = summarize(manifests, { now, oversizedThresholdBytes: 50 * 1024 * 1024 });
console.log(report.byPurpose);  // counts per purpose
console.log(report.findings);
console.log(toMarkdown(report));
```

## Composes with

- [**`evidence-bundle-spec`**](https://github.com/mizcausevic-dev/evidence-bundle-spec) — the schema this reads.
- [**`evidence-bundle-builder`**](https://github.com/mizcausevic-dev/evidence-bundle-builder) — build the bundles this analyzes.
- [**`evidence-bundle-diff`**](https://github.com/mizcausevic-dev/evidence-bundle-diff) — diff two versions of a single bundle.
- [**`evidence-bundle-readme-generator`**](https://github.com/mizcausevic-dev/evidence-bundle-readme-generator) — emit a Markdown README from a single bundle manifest.
- [**`agent-card-fleet-summary`**](https://github.com/mizcausevic-dev/agent-card-fleet-summary) and [**`prompt-provenance-fleet-summary`**](https://github.com/mizcausevic-dev/prompt-provenance-fleet-summary) — siblings on the A2A / prompts sides.

## License

[AGPL-3.0-or-later](LICENSE)
