import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, it } from "vitest";

const baseline = "5f6845f";
const sources = ["lib/timeline-events.ts", "components/webmcp/trip-web-mcp.tsx"];
const require = createRequire(import.meta.url);
const vitestCli = join(dirname(require.resolve("vitest/package.json")), "vitest.mjs");

it("detects the documented date, checkout and invalid-input regressions on the audited baseline", () => {
  const temporary = mkdtempSync(join(tmpdir(), "vienna-baseline-"));
  const checkout = join(temporary, "checkout");

  try {
    execFileSync("git", ["worktree", "add", "--quiet", "--detach", checkout, "HEAD"]);

    try {
      symlinkSync(resolve("node_modules"), join(checkout, "node_modules"), "junction");

      for (const source of sources) {
        const contents = execFileSync("git", ["show", `${baseline}:${source}`]);

        writeFileSync(join(checkout, source), contents);
      }

      const result = spawnSync(
        process.execPath,
        [vitestCli, "run", "test/timeline-date.test.ts", "test/webmcp.test.tsx"],
        {
          cwd: checkout,
          encoding: "utf8",
          env: { ...process.env, TZ: "Pacific/Kiritimati" },
          timeout: 20_000,
        },
      );

      if (result.error) {
        throw result.error;
      }

      const output = result.stdout + result.stderr;

      expect(result.status, output).toBe(1);
      expect(output).toContain("Tuesday, Sep 08");
      expect(output).toContain("expected 480 to be 660");
      expect(output).toMatch(/promise resolved.*instead of rejecting/);
    } finally {
      execFileSync("git", ["worktree", "remove", "--force", checkout]);
    }
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}, 30_000);
