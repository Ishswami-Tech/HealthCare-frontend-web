/**
 * Pure rules behind PaymentProviderSettings (clinic admin + super admin "Payments" tab):
 * which fields each gateway needs, which environment values its backend adapter reads,
 * and what the PUT /payments/config/:clinicId body may contain. Framework-free so it can
 * be unit-tested with `node --test`.
 *
 * The PUT is a partial update on the backend: blank credentials keep the stored secret,
 * an omitted `credentials.environment` keeps the stored mode, an omitted `fallback` keeps
 * the stored fallback list and an omitted `defaultCurrency` keeps the stored currency. So
 * this screen only sends what the admin actually changed.
 */
import type {
  ClinicPaymentConfig,
  PaymentProvider,
  PaymentProviderCredentials,
  PaymentProviderStatus,
  UpdateClinicPaymentConfigInput,
} from "@/lib/actions/payment-config.server";

export type ProviderField = {
  key: string;
  label: string;
  secret?: boolean;
  /** The backend adapter refuses to start without it. */
  required?: boolean;
};

export const PROVIDER_FIELDS: Record<PaymentProvider, readonly ProviderField[]> = {
  cashfree: [
    { key: "cashfreeAppId", label: "App ID", required: true },
    { key: "cashfreeSecretKey", label: "Secret key", secret: true, required: true },
  ],
  razorpay: [
    { key: "keyId", label: "Key ID", required: true },
    { key: "keySecret", label: "Key secret", secret: true, required: true },
    { key: "webhookSecret", label: "Webhook secret", secret: true },
  ],
  phonepe: [
    { key: "phonepeClientId", label: "Client ID", required: true },
    { key: "phonepeClientSecret", label: "Client secret", secret: true, required: true },
    { key: "phonepeSalt", label: "Salt / webhook password", secret: true },
  ],
  zoho: [
    { key: "accountId", label: "Account ID", required: true },
    { key: "accessToken", label: "Access token", secret: true, required: true },
    { key: "signingKey", label: "Signing key", secret: true },
  ],
  easebuzz: [
    { key: "merchantKey", label: "Merchant key", secret: true, required: true },
    { key: "merchantSalt", label: "Merchant salt", secret: true, required: true },
  ],
  paytm: [
    { key: "merchantId", label: "Merchant ID", required: true },
    { key: "merchantKey", label: "Merchant key", secret: true, required: true },
    { key: "website", label: "Website" },
    { key: "industryType", label: "Industry type" },
  ],
  payu: [
    { key: "merchantKey", label: "Merchant key", required: true },
    { key: "merchantSalt", label: "Merchant salt", secret: true, required: true },
    { key: "clientId", label: "Client ID" },
    { key: "clientSecret", label: "Client secret", secret: true },
  ],
};

export const PROVIDER_LABELS: Record<PaymentProvider, string> = {
  cashfree: "Cashfree",
  razorpay: "Razorpay",
  phonepe: "PhonePe",
  zoho: "Zoho",
  easebuzz: "Easebuzz",
  paytm: "Paytm",
  payu: "PayU",
};

export type EnvironmentOption = { value: string; label: string };

/**
 * The exact `credentials.environment` values each backend adapter understands
 * (HealthCareBackend src/libs/payment/adapters/*). The first entry is the adapter's own
 * default (test mode). Razorpay picks its mode from the key prefix and Zoho has a single
 * endpoint, so neither takes an environment.
 */
export const PROVIDER_ENVIRONMENTS: Record<PaymentProvider, readonly EnvironmentOption[]> = {
  cashfree: [
    { value: "sandbox", label: "Sandbox" },
    { value: "production", label: "Production" },
  ],
  razorpay: [],
  phonepe: [
    { value: "sandbox", label: "Sandbox" },
    { value: "production", label: "Production" },
  ],
  zoho: [],
  easebuzz: [
    { value: "TEST", label: "Test" },
    { value: "PROD", label: "Production" },
  ],
  paytm: [
    { value: "staging", label: "Staging" },
    { value: "production", label: "Production" },
  ],
  payu: [
    { value: "test", label: "Test" },
    { value: "production", label: "Production" },
  ],
};

export function providerUsesEnvironment(provider: PaymentProvider): boolean {
  return PROVIDER_ENVIRONMENTS[provider].length > 0;
}

/** The stored status for `provider`: the primary entry, else its fallback entry. */
export function storedProviderStatus(
  config: ClinicPaymentConfig | null | undefined,
  provider: PaymentProvider,
): PaymentProviderStatus | undefined {
  if (!config) return undefined;
  if (config.primary?.provider === provider) return config.primary;
  return config.fallback?.find((entry) => entry?.provider === provider);
}

/**
 * The environment to show before the admin touches the selector: the stored value from
 * the GET response (matched case-insensitively to the adapter's spelling), else the
 * adapter's test-mode default. '' for providers without an environment.
 */
export function initialEnvironment(
  provider: PaymentProvider,
  stored: PaymentProviderStatus | undefined,
): string {
  const options = PROVIDER_ENVIRONMENTS[provider];
  if (options.length === 0) return "";
  const fromServer = typeof stored?.environment === "string" ? stored.environment.trim() : "";
  if (fromServer) {
    const match = options.find((option) => option.value.toLowerCase() === fromServer.toLowerCase());
    return match ? match.value : fromServer;
  }
  return options[0]?.value ?? "";
}

/** True when saving would move the clinic's primary gateway to a different provider. */
export function isSwitchingProvider(
  config: ClinicPaymentConfig | null | undefined,
  provider: PaymentProvider,
): boolean {
  return config?.primary?.provider !== provider;
}

/**
 * Required fields still blank when switching to `provider`. The backend only carries
 * stored secrets over for the provider that is already primary, so a switch needs the
 * new gateway's required credentials typed in (it answers 400 otherwise).
 */
export function missingRequiredFields(
  config: ClinicPaymentConfig | null | undefined,
  provider: PaymentProvider,
  credentials: PaymentProviderCredentials,
): ProviderField[] {
  if (!isSwitchingProvider(config, provider)) return [];
  return PROVIDER_FIELDS[provider].filter(
    (field) => field.required && !(credentials[field.key] ?? "").trim(),
  );
}

export function missingFieldsMessage(provider: PaymentProvider, missing: readonly ProviderField[]): string {
  const labels = missing.map((field) => field.label);
  const list =
    labels.length <= 1 ? labels.join("") : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
  return `Enter the ${PROVIDER_LABELS[provider]} ${list} to switch this clinic to ${PROVIDER_LABELS[provider]}.`;
}

export type PaymentSettingsDraft = {
  provider: PaymentProvider;
  enabled: boolean;
  /** Value shown in the environment selector. */
  environment: string;
  /** The admin picked a different environment than the one loaded. */
  environmentChanged: boolean;
  credentials: PaymentProviderCredentials;
  /**
   * Currency the caller wants as the clinic default (clinic admin's form value). Sent only
   * when it differs from the stored default; omit to never touch it.
   */
  currency?: string | undefined;
};

/** Credentials for the verify call: typed values plus the environment when the gateway uses one. */
export function buildVerifyCredentials(
  provider: PaymentProvider,
  credentials: PaymentProviderCredentials,
  environment: string,
): PaymentProviderCredentials {
  return {
    ...nonBlank(credentials),
    ...(providerUsesEnvironment(provider) && environment ? { environment } : {}),
  };
}

export function buildPaymentConfigUpdate(
  config: ClinicPaymentConfig | null | undefined,
  draft: PaymentSettingsDraft,
): UpdateClinicPaymentConfigInput {
  const credentials = nonBlank(draft.credentials);
  // Send the mode only when the admin changed it, or when this provider is new as primary
  // (nothing stored to keep). Otherwise the backend keeps the stored environment.
  if (
    providerUsesEnvironment(draft.provider) &&
    draft.environment &&
    (draft.environmentChanged || isSwitchingProvider(config, draft.provider))
  ) {
    credentials["environment"] = draft.environment;
  }

  // `fallback` is deliberately absent: this screen doesn't edit it and the backend keeps
  // the stored list when it is omitted.
  const update: UpdateClinicPaymentConfigInput = {
    primary: { provider: draft.provider, enabled: draft.enabled, credentials, priority: 1 },
    defaultProvider: draft.provider,
  };

  const currency = draft.currency?.trim();
  if (currency && currency !== config?.defaultCurrency) {
    update.defaultCurrency = currency;
  }
  return update;
}

function nonBlank(credentials: PaymentProviderCredentials): PaymentProviderCredentials {
  const result: PaymentProviderCredentials = {};
  for (const [key, value] of Object.entries(credentials)) {
    if (typeof value === "string" && value.trim()) result[key] = value;
  }
  return result;
}
