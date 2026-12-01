// Run: node --test "src/lib/app-link/app-link.test.ts"
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ANDROID_APP_ID, appLinkChannel, appLinkTarget, playStoreUrl } from "./app-link.ts";


const referrerOf = (url: string) => new URL(url).searchParams.get("referrer");

describe("app short link", () => {
  it("knows the channel links and treats anything else as the plain link", () => {
    assert.equal(appLinkChannel(undefined), "link");
    assert.equal(appLinkChannel([]), "link");
    assert.equal(appLinkChannel(["qr"]), "qr");
    assert.equal(appLinkChannel(["WhatsApp"]), "whatsapp");
    assert.equal(appLinkChannel(["web", "extra"]), "web");
    assert.equal(appLinkChannel(["facebook"]), "link");
  });

  it("opens the Play listing tagged with the channel", () => {
    const url = new URL(playStoreUrl("qr"));
    assert.equal(url.origin + url.pathname, "https://play.google.com/store/apps/details");
    assert.equal(url.searchParams.get("id"), ANDROID_APP_ID);
    assert.equal(referrerOf(url.toString()), "utm_source=qr&utm_medium=shortlink&utm_campaign=app_link");
  });

  it("sends every visitor to the Play listing, keeping the channel", () => {
    assert.equal(referrerOf(appLinkTarget(["whatsapp"]))?.startsWith("utm_source=whatsapp&"), true);
    assert.equal(referrerOf(appLinkTarget(undefined))?.startsWith("utm_source=link&"), true);
    assert.equal(new URL(appLinkTarget(["qr"])).searchParams.get("id"), ANDROID_APP_ID);
  });
});
