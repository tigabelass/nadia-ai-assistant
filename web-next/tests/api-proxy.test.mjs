import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import nextConfig from "../next.config.mjs";

describe("web-next same-origin API proxy", () => {
  it("meneruskan /api/:path* ke Cloudflare Workers via Next.js rewrites", async () => {
    const rules = await nextConfig.rewrites();
    assert.ok(Array.isArray(rules));
    const apiRule = rules.find((r) => r.source === "/api/:path*");
    assert.ok(apiRule, "Harus memiliki rewrite rule untuk /api/:path*");
    assert.match(apiRule.destination, /^https:\/\/.+\/api\/:path\*$/);
  });

  it("browser client menggunakan same-origin API_BASE kosong (tidak fetch workers.dev langsung)", () => {
    const pageSrc = fs.readFileSync(path.resolve("app/page.jsx"), "utf8");
    assert.match(pageSrc, /const\s+API_BASE\s*=\s*""\s*;/);
    assert.doesNotMatch(pageSrc, /https?:\/\/[^\s"'`]*workers\.dev/);
  });
});
