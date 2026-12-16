import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CONSENT_REOPEN_EVENT,
  CONSENT_STORAGE_KEY,
  hasAdsConsent,
  parseConsent,
  readConsent,
  requestConsentReview,
  saveConsent
} from "./consent.js";

function installWindowStub() {
  const storage = new Map<string, string>();
  const target = new EventTarget();
  const stub = Object.assign(target, {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key)
    }
  });
  (globalThis as { window?: unknown }).window = stub;
  return { storage, target };
}

describe("consent", () => {
  it("parseConsent rejeita valores inválidos", () => {
    assert.equal(parseConsent(null), null);
    assert.equal(parseConsent("não-json"), null);
    assert.equal(parseConsent(JSON.stringify({ analytics: "sim", ads: true })), null);
  });

  it("reabrir preferências não altera a escolha salva", () => {
    const { target } = installWindowStub();
    saveConsent({ analytics: false, ads: false });
    assert.equal(hasAdsConsent(), false);

    let reopened = 0;
    target.addEventListener(CONSENT_REOPEN_EVENT, () => {
      reopened += 1;
    });
    requestConsentReview();

    assert.equal(reopened, 1);
    // A recusa continua valendo até uma nova escolha explícita.
    assert.deepEqual(readConsent(), { analytics: false, ads: false, ts: readConsent()?.ts ?? 0, version: 1 });
    assert.equal(hasAdsConsent(), false);
  });

  it("nova escolha após reabrir substitui a anterior", () => {
    installWindowStub();
    saveConsent({ analytics: false, ads: false });
    requestConsentReview();
    const state = saveConsent({ analytics: true, ads: true });
    assert.equal(state.ads, true);
    assert.equal(hasAdsConsent(), true);
    assert.equal(readConsent()?.analytics, true);
  });

  it("sem escolha registrada, readConsent é null (banner aparece)", () => {
    const { storage } = installWindowStub();
    assert.equal(storage.has(CONSENT_STORAGE_KEY), false);
    assert.equal(readConsent(), null);
  });
});
