// Run: node --test "src/lib/app-link/app-link.test.ts"
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ANDROID_APP_ID, appLinkChannel, appLinkTarget, isAppleMobile, playStoreUrl } from "./app-link.ts";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; CPH2381) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile Safari/604.1";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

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

  it("sends Android phones and computers to Play, iPhones to the clinic website", () => {
    assert.equal(referrerOf(appLinkTarget(["whatsapp"], ANDROID))?.startsWith("utm_source=whatsapp&"), true);
    assert.equal(referrerOf(appLinkTarget(undefined, DESKTOP))?.startsWith("utm_source=link&"), true);
    assert.equal(appLinkTarget(["qr"], IPHONE), "/");
    assert.equal(referrerOf(appLinkTarget(undefined, null))?.startsWith("utm_source=link&"), true);
  });

  it("recognises iPhone, iPad and iPod only", () => {
    assert.equal(isAppleMobile(IPHONE), true);
    assert.equal(isAppleMobile("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), true);
    assert.equal(isAppleMobile(ANDROID), false);
    assert.equal(isAppleMobile(DESKTOP), false);
    assert.equal(isAppleMobile(undefined), false);
  });
});
