// Run: node --test src/lib/utils/promise-ttl-cache.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPromiseTtlCache } from "./promise-ttl-cache.ts";

function clock(start = 1_000) {
  let time = start;
  return {
    now: () => time,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe("createPromiseTtlCache", () => {
  it("loads once and serves the cached result until the TTL ends", async () => {
    const time = clock();
    const cache = createPromiseTtlCache<string>({ ttlMs: 100, failureTtlMs: 10, maxEntries: 10, now: time.now });
    let loads = 0;
    const load = () => Promise.resolve(`v${++loads}`);

    assert.equal(await cache("a", load), "v1");
    time.advance(99);
    assert.equal(await cache("a", load), "v1");
    time.advance(1);
    assert.equal(await cache("a", load), "v2");
    assert.equal(loads, 2);
  });

  it("shares one in-flight load between concurrent callers", async () => {
    const cache = createPromiseTtlCache<string>({ ttlMs: 100, failureTtlMs: 10, maxEntries: 10 });
    let loads = 0;
    let release: (value: string) => void = () => undefined;
    const load = () => {
      loads += 1;
      return new Promise<string>((resolve) => {
        release = resolve;
      });
    };

    const first = cache("a", load);
    const second = cache("a", load);
    release("done");
    assert.deepEqual(await Promise.all([first, second]), ["done", "done"]);
    assert.equal(loads, 1);
  });

  it("remembers a failure only for the failure TTL", async () => {
    const time = clock();
    const cache = createPromiseTtlCache<string>({ ttlMs: 100, failureTtlMs: 10, maxEntries: 10, now: time.now });
    let loads = 0;
    const failing = () => {
      loads += 1;
      return Promise.reject(new Error("upstream down"));
    };

    await assert.rejects(cache("a", failing), /upstream down/);
    await flush();
    time.advance(9);
    await assert.rejects(cache("a", failing), /upstream down/);
    assert.equal(loads, 1);
    time.advance(1);
    assert.equal(await cache("a", () => Promise.resolve("back")), "back");
  });

  it("keeps at most maxEntries keys, dropping the oldest", async () => {
    const cache = createPromiseTtlCache<string>({ ttlMs: 1_000, failureTtlMs: 10, maxEntries: 2 });
    let loads = 0;
    const load = () => Promise.resolve(`v${++loads}`);

    await cache("a", load);
    await cache("b", load);
    await cache("c", load);
    assert.equal(await cache("b", load), "v2");
    assert.equal(await cache("a", load), "v4");
  });
});
