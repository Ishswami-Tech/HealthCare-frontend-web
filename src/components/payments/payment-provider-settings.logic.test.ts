// Run: node --test src/components/payments/payment-provider-settings.logic.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildPaymentConfigUpdate,
  buildVerifyCredentials,
  initialEnvironment,
  missingFieldsMessage,
  missingRequiredFields,
  storedProviderStatus,
} from "./payment-provider-settings.logic.ts";

const CLINIC = "6fd5490c-f2b2-4bde-aafa-d58f2ada5d71";

const config = {
  clinicId: CLINIC,
  primary: {
    provider: "cashfree",
    enabled: true,
    hasCredentials: true,
    providerName: "Cashfree",
    environment: "production",
  },
  fallback: [
    { provider: "easebuzz", enabled: true, hasCredentials: true, providerName: "Easebuzz", environment: "PROD" },
  ],
  defaultCurrency: "INR",
  defaultProvider: "cashfree",
};

describe("initialEnvironment", () => {
  it("uses the stored environment from the GET response", () => {
    assert.equal(initialEnvironment("cashfree", storedProviderStatus(config, "cashfree")), "production");
    assert.equal(initialEnvironment("easebuzz", storedProviderStatus(config, "easebuzz")), "PROD");
  });

  it("normalises the stored value to the adapter's spelling", () => {
    assert.equal(
      initialEnvironment("easebuzz", { ...config.primary, provider: "easebuzz", environment: "prod" }),
      "PROD",
    );
  });

  it("falls back to the adapter's test default only when the server sends none", () => {
    assert.equal(initialEnvironment("cashfree", { ...config.primary, environment: undefined }), "sandbox");
    assert.equal(initialEnvironment("phonepe", undefined), "sandbox");
    assert.equal(initialEnvironment("easebuzz", undefined), "TEST");
    assert.equal(initialEnvironment("paytm", undefined), "staging");
    assert.equal(initialEnvironment("payu", undefined), "test");
  });

  it("is empty for gateways without an environment", () => {
    assert.equal(initialEnvironment("razorpay", undefined), "");
    assert.equal(initialEnvironment("zoho", undefined), "");
  });
});

describe("buildPaymentConfigUpdate", () => {
  const base = { enabled: true, credentials: {}, environment: "production", environmentChanged: false };

  it("omits environment, fallback and currency when nothing changed on the stored provider", () => {
    const update = buildPaymentConfigUpdate(config, { ...base, provider: "cashfree", currency: "INR" });
    assert.deepEqual(update, {
      primary: { provider: "cashfree", enabled: true, credentials: {}, priority: 1 },
      defaultProvider: "cashfree",
    });
    assert.equal("fallback" in update, false);
    assert.equal("defaultCurrency" in update, false);
  });

  it("sends environment when the admin changed it", () => {
    const update = buildPaymentConfigUpdate(config, {
      ...base,
      provider: "cashfree",
      environment: "sandbox",
      environmentChanged: true,
    });
    assert.equal(update.primary.credentials.environment, "sandbox");
  });

  it("sends environment for a provider that is new as primary", () => {
    const update = buildPaymentConfigUpdate(config, {
      ...base,
      provider: "payu",
      environment: "test",
      credentials: { merchantKey: "k", merchantSalt: "s", clientId: "" },
    });
    assert.deepEqual(update.primary.credentials, { merchantKey: "k", merchantSalt: "s", environment: "test" });
  });

  it("never sends environment for Razorpay or Zoho", () => {
    const update = buildPaymentConfigUpdate(config, {
      ...base,
      provider: "razorpay",
      environment: "sandbox",
      environmentChanged: true,
      credentials: { keyId: "rzp_test_x", keySecret: "s" },
    });
    assert.equal("environment" in update.primary.credentials, false);
  });

  it("sends defaultCurrency only when it differs from the stored one", () => {
    assert.equal(
      buildPaymentConfigUpdate(config, { ...base, provider: "cashfree", currency: "USD" }).defaultCurrency,
      "USD",
    );
    assert.equal(
      "defaultCurrency" in buildPaymentConfigUpdate(config, { ...base, provider: "cashfree" }),
      false,
    );
  });
});

describe("missingRequiredFields", () => {
  it("is empty for the stored primary provider (blank keeps saved secrets)", () => {
    assert.deepEqual(missingRequiredFields(config, "cashfree", {}), []);
  });

  it("lists the required fields that are blank when switching provider", () => {
    const missing = missingRequiredFields(config, "razorpay", { keyId: "rzp_test_x", keySecret: "  " });
    assert.deepEqual(missing.map((field) => field.key), ["keySecret"]);
    assert.equal(
      missingFieldsMessage("razorpay", missingRequiredFields(config, "razorpay", {})),
      "Enter the Razorpay Key ID and Key secret to switch this clinic to Razorpay.",
    );
  });

  it("is empty once every required field is filled", () => {
    assert.deepEqual(
      missingRequiredFields(config, "phonepe", { phonepeClientId: "id", phonepeClientSecret: "secret" }),
      [],
    );
  });

  it("treats a clinic without stored config as switching", () => {
    assert.equal(missingRequiredFields(null, "cashfree", {}).length, 2);
  });
});

describe("buildVerifyCredentials", () => {
  it("adds environment only for gateways that use one", () => {
    assert.deepEqual(buildVerifyCredentials("cashfree", { cashfreeAppId: "a", cashfreeSecretKey: "" }, "sandbox"), {
      cashfreeAppId: "a",
      environment: "sandbox",
    });
    assert.deepEqual(buildVerifyCredentials("razorpay", { keyId: "k" }, "sandbox"), { keyId: "k" });
  });
});
