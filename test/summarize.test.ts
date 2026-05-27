import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { summarize } from "../src/summarize.js";
import { toMarkdown, toSummary } from "../src/format.js";
import type { Manifest } from "../src/types.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const NOW = "2026-05-26T20:00:00Z";

function loadFleet(): Manifest[] {
  const dir = `${here}/../fixtures/bundles`;
  const out: Manifest[] = [];
  for (const entry of readdirSync(dir)) {
    if (!entry.endsWith(".json")) continue;
    out.push(JSON.parse(readFileSync(`${dir}/${entry}`, "utf8")) as Manifest);
  }
  return out;
}

describe("summarize", () => {
  it("counts the full fleet by purpose", () => {
    const r = summarize(loadFleet(), { now: NOW });
    expect(r.bundles).toBe(6);
    expect(r.byPurpose["audit-evidence"]).toBe(2);
    expect(r.byPurpose["incident-response"]).toBe(1);
    expect(r.byPurpose["regulatory-submission"]).toBe(1);
    expect(r.byPurpose["rag-citation-pack"]).toBe(1);
    expect(r.byPurpose.other).toBe(1);
  });

  it("tallies items, bytes, signed, expired", () => {
    const r = summarize(loadFleet(), { now: NOW });
    expect(r.totalItems).toBe(2 + 1 + 1 + 2 + 1 + 0);
    expect(r.signedBundles).toBe(2);
    expect(r.expiredBundles).toBe(1);
  });

  it("flags bundle-expired (high) on the Q1 incident pack", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const codes = r.findings.filter((f) => f.subject === "incident-2026q1-pack").map((f) => f.code);
    expect(codes).toContain("bundle-expired");
  });

  it("flags unsigned-regulated-bundle (high) on the regulatory submission", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const codes = r.findings.filter((f) => f.subject === "reg-submission-2026").map((f) => f.code);
    expect(codes).toContain("unsigned-regulated-bundle");
  });

  it("flags cross-bundle-hash-collision when two bundles share a sha256", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const collisions = r.findings.filter((f) => f.code === "cross-bundle-hash-collision");
    expect(collisions.length).toBe(1);
    expect(collisions[0].message).toContain("audit-2026q2-vendor-risk");
    expect(collisions[0].message).toContain("audit-2026q3-vendor-risk");
  });

  it("flags no-items (high) on the empty bundle", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const codes = r.findings.filter((f) => f.subject === "empty-placeholder").map((f) => f.code);
    expect(codes).toContain("no-items");
  });

  it("flags oversized-bundle (medium) when total bytes exceed threshold", () => {
    const r = summarize(loadFleet(), { now: NOW, oversizedThresholdBytes: 1024 });
    const codes = r.findings.filter((f) => f.code === "oversized-bundle");
    expect(codes.length).toBeGreaterThan(0);
  });

  it("flags no-relationships and no-labels for the empty bundle", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const codes = r.findings.filter((f) => f.subject === "empty-placeholder").map((f) => f.code);
    expect(codes).toContain("no-relationships");
    expect(codes).toContain("no-labels");
    expect(codes).toContain("no-provenance");
  });

  it("does not flag the clean Q2 audit bundle for the high codes", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const codes = r.findings
      .filter((f) => f.subject === "audit-2026q2-vendor-risk" && f.severity === "high")
      .map((f) => f.code);
    // It will share the collision (high), so codes contains 'cross-bundle-hash-collision' once,
    // but not bundle-expired, unsigned-regulated-bundle, or no-items.
    expect(codes).not.toContain("bundle-expired");
    expect(codes).not.toContain("unsigned-regulated-bundle");
    expect(codes).not.toContain("no-items");
  });

  it("ok=false when high findings exist", () => {
    const r = summarize(loadFleet(), { now: NOW });
    expect(r.ok).toBe(false);
  });

  it("ok=true when fleet has no high findings", () => {
    const clean: Manifest = {
      evidence_bundle_version: "0.1",
      bundle: { id: "x", subject: "X", creator: "y", purpose: "rag-citation-pack", labels: { k: "v" } },
      items: [{ id: "i1", path: "p", media_type: "text/plain", sha256: "sha256:abc", size_bytes: 100 }],
      relationships: [{ subject: "i1", predicate: "cites", object: "i1" }],
      provenance: { model: "x" }
    };
    const r = summarize([clean], { now: NOW });
    expect(r.ok).toBe(true);
  });

  it("ignores bundles missing required blocks", () => {
    const r = summarize([{} as Manifest, { bundle: { id: "x", subject: "y", creator: "z" } } as Manifest], { now: NOW });
    expect(r.bundles).toBe(0);
  });

  it("rows are sorted by id", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const ids = r.rows.map((row) => row.id);
    expect([...ids].sort()).toEqual(ids);
  });

  it("uses provided now over Date.now()", () => {
    const r = summarize(loadFleet(), { now: "2030-01-01T00:00:00Z" });
    expect(r.generatedAt).toBe("2030-01-01T00:00:00Z");
  });

  it("counts unspecified-purpose bundles", () => {
    const r = summarize([
      {
        evidence_bundle_version: "0.1",
        bundle: { id: "u", subject: "Unspecified", creator: "x" },
        items: [{ id: "i", path: "p", media_type: "text/plain", sha256: "sha256:0", size_bytes: 1 }]
      }
    ], { now: NOW });
    expect(r.byPurpose.unspecified).toBe(1);
  });

  it("toMarkdown renders both ok and fail banners", () => {
    const r = summarize(loadFleet(), { now: NOW });
    const md = toMarkdown(r);
    expect(md).toContain("# Evidence Bundle fleet summary ❌");
    expect(md).toContain("## Per bundle");
    expect(md).toContain("⏰"); // expired marker in the per-bundle row
    expect(md).toContain("## Findings");
  });

  it("toMarkdown renders 'No findings.' when clean", () => {
    const clean: Manifest = {
      evidence_bundle_version: "0.1",
      bundle: { id: "x", subject: "X", creator: "y", purpose: "rag-citation-pack", labels: { k: "v" } },
      items: [{ id: "i1", path: "p", media_type: "text/plain", sha256: "sha256:abc", size_bytes: 100 }],
      relationships: [{ subject: "i1", predicate: "cites", object: "i1" }],
      provenance: { model: "x" }
    };
    const md = toMarkdown(summarize([clean], { now: NOW }));
    expect(md).toContain("✅");
    expect(md).toContain("No findings.");
  });

  it("toSummary line-formats counts", () => {
    const s = toSummary(summarize(loadFleet(), { now: NOW }));
    expect(s).toContain("6 bundles");
    expect(s).toContain("2 signed");
    expect(s).toContain("1 expired");
    expect(s).toContain("(fail)");
  });

  it("toSummary handles singular", () => {
    const clean: Manifest = {
      evidence_bundle_version: "0.1",
      bundle: { id: "x", subject: "X", creator: "y", purpose: "rag-citation-pack", labels: { k: "v" } },
      items: [{ id: "i1", path: "p", media_type: "text/plain", sha256: "sha256:abc", size_bytes: 100 }],
      relationships: [{ subject: "i1", predicate: "cites", object: "i1" }],
      provenance: { model: "x" }
    };
    expect(toSummary(summarize([clean], { now: NOW }))).toContain("1 bundle ·");
    expect(toSummary(summarize([clean], { now: NOW }))).toContain("(ok)");
  });

  it("humanizes total bytes in markdown (KB/MB/GB)", () => {
    const big: Manifest = {
      evidence_bundle_version: "0.1",
      bundle: { id: "huge", subject: "Huge", creator: "y", purpose: "rag-citation-pack", labels: { k: "v" } },
      items: [{ id: "i", path: "p", media_type: "video/mp4", sha256: "sha256:xyz", size_bytes: 2_500_000_000 }],
      relationships: [{ subject: "i", predicate: "cites", object: "i" }],
      provenance: { model: "x" }
    };
    const md = toMarkdown(summarize([big], { now: NOW }));
    expect(md).toContain("2.33 GB");
  });
});
