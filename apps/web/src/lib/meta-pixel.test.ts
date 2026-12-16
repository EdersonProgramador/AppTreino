import assert from "node:assert/strict";
import { buildMetaPayload, isValidMetaPixelId, metaPurchaseEventId } from "./meta-pixel.js";
import { parseConsent } from "./consent.js";
import { isValidGtmId, sanitizeAnalyticsPath } from "./analytics.js";

assert.equal(isValidMetaPixelId("123456789012345"), true);
assert.equal(isValidMetaPixelId(" 12345 "), true);
assert.equal(isValidMetaPixelId(""), false);
assert.equal(isValidMetaPixelId("GTM-ABC123"), false);
assert.equal(isValidMetaPixelId("123"), false);
assert.equal(isValidMetaPixelId(null), false);

assert.equal(metaPurchaseEventId("pay_42"), "atlly_purchase_pay_42");

const purchase = buildMetaPayload({ planCode: "PRO", valueCents: 4990, transactionId: "pay_42" });
assert.deepEqual(purchase.content_ids, ["PRO"]);
assert.equal(purchase.value, 49.9);
assert.equal(purchase.currency, "BRL");
assert.equal(purchase.order_id, "pay_42");

const noValue = buildMetaPayload({ planCode: "START" });
assert.equal(noValue.value, undefined);
assert.equal(noValue.currency, undefined);

assert.equal(sanitizeAnalyticsPath("/login?reset=segredo123"), "/login");
assert.equal(sanitizeAnalyticsPath("/convite-coach?token=abc&plan=PRO"), "/convite-coach?plan=PRO");
assert.equal(sanitizeAnalyticsPath("/ativar?plan=PRO&coupon=XYZ&utm_term=a@b.com"), "/ativar?plan=PRO");
assert.equal(sanitizeAnalyticsPath("/aluno?section=subscription&step=payment"), "/aluno?step=payment&section=subscription");
assert.equal(sanitizeAnalyticsPath("/"), "/");

assert.equal(isValidGtmId("GTM-ABC123"), true);
assert.equal(isValidGtmId("qualquer-coisa"), false);
assert.equal(isValidGtmId(""), false);

assert.deepEqual(parseConsent(JSON.stringify({ analytics: true, ads: false, ts: 1, version: 1 })), {
  analytics: true,
  ads: false,
  ts: 1,
  version: 1
});
assert.equal(parseConsent("nao-json"), null);
assert.equal(parseConsent(null), null);
assert.equal(parseConsent(JSON.stringify({ analytics: "sim" })), null);

console.log("meta-pixel.test.ts ok");
