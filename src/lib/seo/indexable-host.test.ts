// Run: node --test src/lib/seo/indexable-host.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isIndexableHost, normalizeHostname } from "./indexable-host.ts";

const SITE = "https://www.example.com";
const headers = (values: Record<string, string>) => new Headers(values);

describe("normalizeHostname", () => {
  it("lower-cases and drops the port and any extra forwarded values", () => {
    assert.equal(normalizeHostname("WWW.Example.com:443"), "www.example.com");
    assert.equal(normalizeHostname("www.example.com, proxy.internal"), "www.example.com");
    assert.equal(normalizeHostname("[::1]:3000"), "[::1]");
    assert.equal(normalizeHostname(null), "");
  });
});

describe("isIndexableHost", () => {
  it("indexes the canonical host, with or without a port", () => {
    assert.equal(isIndexableHost(headers({ host: "www.example.com" }), SITE), true);
    assert.equal(isIndexableHost(headers({ host: "www.example.com:443" }), SITE), true);
  });

  it("does not index pre-prod, the apex, an IP or a preview name", () => {
    for (const host of ["pre-prod.example.com", "example.com", "203.0.113.7:3000", "app.127-0-0-1.sslip.io"]) {
      assert.equal(isIndexableHost(headers({ host }), SITE), false, host);
    }
  });

  it("accepts the canonical host from X-Forwarded-Host when the proxy rewrites Host", () => {
    assert.equal(isIndexableHost(headers({ host: "10.0.0.5:3000", "x-forwarded-host": "www.example.com" }), SITE), true);
  });

  it("keeps www indexable even when X-Forwarded-Host is forged", () => {
    assert.equal(isIndexableHost(headers({ host: "www.example.com", "x-forwarded-host": "evil.test" }), SITE), true);
  });

  it("does not index when there is no host or the site URL is invalid", () => {
    assert.equal(isIndexableHost(headers({}), SITE), false);
    assert.equal(isIndexableHost(headers({ host: "www.example.com" }), "not a url"), false);
  });
});
