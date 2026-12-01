"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import {
  showSuccessToast,
  showErrorToast,
  TOAST_IDS,
} from "@/hooks/utils/use-toast";
import { useQueryClient } from "@/hooks/core";
import { useAuth } from "@/hooks/auth/useAuth";
import { APP_CONFIG } from "@/lib/config/config";
import {
  SUPPORTED_PAYMENT_PROVIDERS,
  isPaymentProviderEnabled,
  type PaymentProvider,
} from "@/lib/payments/providers";
import {
  useClinicPaymentConfig,
  enabledProvidersFromConfig,
} from "@/hooks/query/useClinicPaymentConfig";
import { useCurrentClinicId } from "@/hooks/query/useClinics";
import { formatAmountFromMinorUnits } from "@/lib/utils";
import {
  buildPaymentBridgeLaunchUrl as buildBridgeLaunchUrl,
  isPaymentBridgeRequired,
  PAYMENT_BRIDGE_UNAVAILABLE_MESSAGE,
  readIntentCashfreeMode,
  resolvePaymentBridgeBaseUrl,
  sanitizeBridgePayload,
  type CashfreeMode,
} from "@/lib/payments/payment-bridge";
import { syncAppointmentInCache } from "@/lib/utils/appointment-cache";
import {
  createPaymentIntent as createPaymentIntentServerAction,
  verifyPaymentCallback as verifyPaymentCallbackServerAction,
} from "@/lib/actions/billing.server";

const BILLING_QUERY_KEYS = [
  ["invoices"],
  ["clinic-invoices"],
  ["payments"],
  ["clinic-payments"],
  ["subscriptions"],
  ["clinic-subscriptions"],
  ["active-subscription"],
  ["clinic-ledger"],
  ["billing-analytics"],
  ["patientDashboardSummary"],
] as const;

// Fast timeouts for better UX
const CASHFREE_LOAD_TIMEOUT_MS = 8000;
const CASHFREE_CHECKOUT_TIMEOUT_MS = 10000;
const RAZORPAY_SCRIPT_ID = "razorpay-checkout-script";

type CashfreeCheckoutResult = {
  error?: { message?: string };
  redirectUrl?: string;
  redirect?: boolean;
};

type CashfreeCheckoutClient = {
  checkout: (options: {
    paymentSessionId: string;
    orderId?: string;
    redirectTarget?: string;
  }) => Promise<CashfreeCheckoutResult | void> | CashfreeCheckoutResult | void;
};

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler?: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: () => void) => void;
}

interface PaymentButtonProps {
  invoiceId?: string;
  appointmentId?: string;
  appointmentType?: "VIDEO_CALL" | "IN_PERSON" | "HOME_VISIT";
  subscriptionId?: string;
  prescriptionId?: string;
  amount: number;
  currency?: string;
  description?: string;
  clinicId?: string;
  /** Optional: force a specific provider (cashfree|razorpay|phonepe|zoho|easebuzz|paytm|payu). */
  provider?: PaymentProvider;
  autoStart?: boolean;
  disabled?: boolean;
  onSuccess?: (paymentId: string) => void;
  onError?: (error: string) => void;
  className?: string;
  /**
   * Look only. Paying is amber ("action") in the design. When a caller paints the button
   * itself (a `bg-…` class in `className`) the plain base is used so its colours stay as they are.
   */
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  children?: React.ReactNode;
}

type PaymentIntentResponse = {
  success: boolean;
  data?: {
    paymentIntent?: Record<string, unknown>;
  };
  paymentIntent?: Record<string, unknown>;
  /** No gateway order was opened - e.g. a zero-amount (free) plan or invoice. Already settled. */
  alreadyPaid?: boolean;
  error?: string;
  message?: string;
};

type PaymentBridgePayload = {
  provider: PaymentProvider;
  amount: number;
  displayAmount?: string;
  currency: string;
  description?: string;
  clinicId: string;
  appointmentId?: string;
  subscriptionId?: string;
  invoiceId?: string;
  prescriptionId?: string;
  appointmentType?: "VIDEO_CALL" | "IN_PERSON" | "HOME_VISIT";
  callbackUrl?: string;
  orderId?: string;
  paymentId?: string;
  paymentSessionId?: string;
  paymentLink?: string;
  gatewayRedirectUrl?: string;
  razorpayKeyId?: string;
  paymentIntentId?: string;
  handoffToken?: string;
  handoffCallbackUrl?: string;
  /** Cashfree mode the backend minted this order in, so the bridge opens the matching SDK. */
  environment?: CashfreeMode;
};

function isPaymentBridgePayload(
  value: unknown,
): value is PaymentBridgePayload {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.clinicId === "string" &&
    typeof record.amount === "number" &&
    typeof record.currency === "string" &&
    typeof record.provider === "string" &&
    isPaymentProviderEnabled(record.provider)
  );
}

function encodeBridgePayload(payload: PaymentBridgePayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return window
    .btoa(binary)
    .replace(/=+$/u, "")
    .replace(/\+/gu, "-")
    .replace(/\//gu, "_");
}

function ensureBridgePreconnect(targetUrl: string): void {
  if (typeof document === "undefined" || !targetUrl) {
    return;
  }

  try {
    const origin = new URL(targetUrl).origin;
    const existing = document.head.querySelector<HTMLLinkElement>(
      `link[rel="preconnect"][href="${origin}"]`,
    );
    if (existing) {
      return;
    }

    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = origin;
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
  } catch {
    // Ignore invalid bridge URLs and continue without preconnect.
  }
}

export function PaymentButton({
  invoiceId,
  appointmentId,
  subscriptionId,
  prescriptionId,
  amount,
  currency = "INR",
  description,
  clinicId: clinicIdProp,
  provider,
  appointmentType,
  autoStart = false,
  disabled = false,
  onSuccess,
  onError,
  className,
  variant,
  size,
  children,
}: PaymentButtonProps) {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  // Callers often omit the clinic; the signed-in clinic is the fallback so payment verification
  // never fails with "Clinic context is required" for a normal patient payment.
  const sessionClinicId = useCurrentClinicId();
  const clinicId = clinicIdProp || sessionClinicId || undefined;
  const [isProcessing, setIsProcessing] = useState(false);
  const hasAutoStartedRef = useRef(false);
  // Cashfree's JS SDK rejects a payment_session_id minted in one environment (sandbox/production)
  // when loaded in the other — and each clinic configures its OWN Cashfree credentials (see
  // payment-config.service.ts), independent of this site's own build-time NODE_ENV. A clinic
  // still testing with sandbox credentials on a production-deployed frontend hit "invalid
  // payment_session_id" on every single checkout attempt, 100% reproducible: the SDK always
  // loaded in the frontend's static default mode, never the specific order's actual mode. The
  // cache now keys on mode so a client loaded for one mode is never handed back for the other.
  const cashfreeSdkPromiseRef = useRef<Map<"sandbox" | "production", Promise<CashfreeCheckoutClient | null>>>(
    new Map(),
  );
  const userRole = (session?.user?.role || "").toUpperCase();

  // The clinic's real payment config — the only source of truth for which
  // providers are enabled here. `dynamicEnabledProviders` is empty while
  // this is still loading (or if the clinic has none configured yet), in
  // which case every known provider is treated as potentially valid rather
  // than silently rejecting one via a stale frontend-static list.
  const { data: clinicPaymentConfig } = useClinicPaymentConfig(clinicId);
  const dynamicEnabledProviders = useMemo(() => {
    const fromBackend = enabledProvidersFromConfig(clinicPaymentConfig);
    return fromBackend.length > 0 ? fromBackend : [...SUPPORTED_PAYMENT_PROVIDERS];
  }, [clinicPaymentConfig]);
  const defaultProvider = dynamicEnabledProviders[0] ?? SUPPORTED_PAYMENT_PROVIDERS[0];

  const normalizedCandidates = [provider, defaultProvider].reduce<
    string[]
  >((candidates, value) => {
    if (typeof value === "string") {
      const normalizedValue = value.trim().toLowerCase();
      if (normalizedValue) {
        candidates.push(normalizedValue);
      }
    }
    return candidates;
  }, []);
  const resolvedProviderGuess = normalizedCandidates.find((value) =>
    isPaymentProviderEnabled(value, dynamicEnabledProviders),
  );
  const effectiveProvider: PaymentProvider = isPaymentProviderEnabled(
    resolvedProviderGuess || "",
    dynamicEnabledProviders,
  )
    ? (resolvedProviderGuess as PaymentProvider)
    : (defaultProvider as PaymentProvider);
  // Only a fallback/warm-up default — the mode that actually matters is read off each payment
  // intent's own metadata.environment (see resolveCashfreeMode below), since that is set by
  // whichever Cashfree credentials the CLINIC configured, not by this site's own build.
  const defaultCashfreeMode: "sandbox" | "production" =
    process.env.NEXT_PUBLIC_CASHFREE_MODE === "production"
      ? "production"
      : process.env.NEXT_PUBLIC_CASHFREE_MODE === "sandbox"
        ? "sandbox"
        : process.env.NODE_ENV === "production"
          ? "production"
          : "sandbox";
  const resolveCashfreeMode = (
    paymentIntent?: Record<string, unknown>,
  ): CashfreeMode => readIntentCashfreeMode(paymentIntent) ?? defaultCashfreeMode;
  // Bridge only when NEXT_PUBLIC_PAYMENT_BRIDGE_URL is set explicitly, and never from a build
  // that talks to a local backend while the bridge is a public host (PG-01).
  const paymentBridgeUrl = resolvePaymentBridgeBaseUrl(
    APP_CONFIG.PAYMENT.BRIDGE_URL,
    APP_CONFIG.API.BASE_URL,
  );
  // A build that talks to a deployed backend never bypasses the bridge: the gateway rejects
  // checkouts opened from this app's own origin (only the bridge's domain is registered).
  const paymentBridgeRequired = isPaymentBridgeRequired(APP_CONFIG.API.BASE_URL);

  const invalidateSuccessfulPaymentQueries = () => {
    BILLING_QUERY_KEYS.forEach((queryKey) => {
      queryClient.invalidateQueries({ queryKey, exact: false });
    });

    if (appointmentId) {
      if (userRole === "PATIENT") {
        queryClient.invalidateQueries({
          queryKey: ["myAppointments"],
          exact: false,
        });
      } else {
        queryClient.invalidateQueries({
          queryKey: ["appointments"],
          exact: false,
        });
      }
      queryClient.invalidateQueries({
        queryKey: ["appointment", appointmentId],
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: ["video-appointments"],
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: ["video-appointment", appointmentId],
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: ["userUpcomingAppointments"],
        exact: false,
      });
    }

    if (prescriptionId) {
      queryClient.invalidateQueries({
        queryKey: ["prescriptions"],
        exact: false,
      });
      queryClient.invalidateQueries({
        queryKey: ["patientPrescriptions"],
        exact: false,
      });
    }
  };

  const getPaymentIntent = async (): Promise<PaymentIntentResponse> => {
    if (subscriptionId) {
      return (await createPaymentIntentServerAction({
        subscriptionId,
      })) as PaymentIntentResponse;
    } else if (appointmentId) {
      return (await createPaymentIntentServerAction({
        appointmentId,
        ...(appointmentType ? { appointmentType } : {}),
      })) as PaymentIntentResponse;
    } else if (invoiceId) {
      return (await createPaymentIntentServerAction({
        invoiceId,
      })) as PaymentIntentResponse;
    } else if (prescriptionId) {
      return (await createPaymentIntentServerAction({
        prescriptionId,
      })) as PaymentIntentResponse;
    } else {
      throw new Error(
        "Either invoiceId, appointmentId, subscriptionId, or prescriptionId is required",
      );
    }
  };

  const preloadCashfreeSdk = (mode: "sandbox" | "production" = defaultCashfreeMode) => {
    if (paymentBridgeUrl) {
      return Promise.resolve(null);
    }
    const cached = cashfreeSdkPromiseRef.current.get(mode);
    if (cached) {
      return cached;
    }

    const loadPromise = import("@cashfreepayments/cashfree-js")
      .then(async ({ load }) => {
        const client = await load({ mode });
        return (client as CashfreeCheckoutClient | null) ?? null;
      })
      .catch((error) => {
        cashfreeSdkPromiseRef.current.delete(mode);
        throw error;
      });

    cashfreeSdkPromiseRef.current.set(mode, loadPromise);
    return loadPromise;
  };

  // PG-02: the payload travels in the URL fragment only (never sent to a server or in Referer),
  // with empty fields and any customer contact data stripped.
  const buildPaymentBridgeLaunchUrl = (
    payload: PaymentBridgePayload,
  ): string => {
    if (!isPaymentBridgePayload(payload)) {
      return "";
    }
    const minimalPayload = sanitizeBridgePayload(payload) as PaymentBridgePayload;
    return buildBridgeLaunchUrl(paymentBridgeUrl, encodeBridgePayload(minimalPayload));
  };

  const launchPaymentBridge = (payload: PaymentBridgePayload): boolean => {
    if (!paymentBridgeUrl) {
      return false;
    }

    const bridgeLaunchUrl = buildPaymentBridgeLaunchUrl(payload);
    if (!bridgeLaunchUrl) {
      return false;
    }

    ensureBridgePreconnect(bridgeLaunchUrl);
    try {
      window.location.assign(bridgeLaunchUrl);
      return true;
    } catch (error) {
      console.debug("[PaymentButton] Bridge navigation failed, retrying", {
        message: error instanceof Error ? error.message : String(error),
      });
      try {
        window.location.assign(bridgeLaunchUrl);
        return true;
      } catch (fallbackError) {
        console.debug(
          "[PaymentButton] Bridge fallback navigation failed",
          {
            message: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
          },
        );
      }
      setIsProcessing(false);
      return false;
    }
  };

  const buildBridgePayload = (
    resolvedClinicId: string,
    paymentIntent?: Record<string, unknown>,
  ): PaymentBridgePayload => {
    const metadata = (paymentIntent?.metadata as Record<string, unknown>) || {};
    const providerResponse =
      (paymentIntent?.providerResponse as Record<string, unknown>) || {};
    const normalizedAppointmentType = String(
      paymentIntent?.appointmentType || appointmentType || "",
    ).toUpperCase();
    const appointmentTypeValue =
      normalizedAppointmentType === "VIDEO_CALL" ||
      normalizedAppointmentType === "IN_PERSON" ||
      normalizedAppointmentType === "HOME_VISIT"
        ? (normalizedAppointmentType as PaymentBridgePayload["appointmentType"])
        : undefined;
    const callbackUrl =
      (metadata.handoffCallbackUrl as string) ||
      (metadata.callbackUrl as string) ||
      (paymentIntent?.handoffCallbackUrl as string) ||
      (paymentIntent?.callbackUrl as string) ||
      (typeof window !== "undefined"
        ? `${window.location.origin}/payment/callback`
        : `${(APP_CONFIG.APP.URL || "").replace(/\/+$/u, "") || "https://www.viddhakarma.com"}/payment/callback`);
    const selectedProvider =
      typeof paymentIntent?.provider === "string"
        ? paymentIntent.provider.toLowerCase()
        : "";

    return {
      provider: selectedProvider as PaymentProvider,
      amount: Number(paymentIntent?.amount || amount),
      displayAmount:
        String(
          paymentIntent?.displayAmount ||
            metadata.displayAmount ||
            providerResponse.displayAmount ||
            "",
        ) || undefined,
      currency: String(paymentIntent?.currency || currency || "INR"),
      description: String(paymentIntent?.description || description || ""),
      clinicId: resolvedClinicId,
      appointmentId: String(
        paymentIntent?.appointmentId || appointmentId || "",
      ),
      subscriptionId: String(
        paymentIntent?.subscriptionId || subscriptionId || "",
      ),
      invoiceId: String(paymentIntent?.invoiceId || invoiceId || ""),
      prescriptionId: String(
        paymentIntent?.prescriptionId || prescriptionId || "",
      ),
      appointmentType: appointmentTypeValue,
      callbackUrl,
      orderId:
        (paymentIntent?.orderId as string) ||
        (paymentIntent?.paymentId as string) ||
        (paymentIntent?.paymentIntentId as string) ||
        (metadata.orderId as string) ||
        (providerResponse.order_id as string) ||
        (providerResponse.orderId as string) ||
        "",
      paymentId:
        (paymentIntent?.paymentId as string) ||
        (paymentIntent?.transactionId as string) ||
        (metadata.paymentId as string) ||
        "",
      paymentSessionId:
        (paymentIntent?.paymentSessionId as string) ||
        (metadata.paymentSessionId as string) ||
        (providerResponse.payment_session_id as string) ||
        (providerResponse.paymentSessionId as string) ||
        "",
      paymentLink:
        (paymentIntent?.paymentLink as string) ||
        (metadata.paymentLink as string) ||
        (providerResponse.payment_link as string) ||
        (providerResponse.paymentLink as string) ||
        "",
      gatewayRedirectUrl:
        (paymentIntent?.gatewayRedirectUrl as string) ||
        (metadata.gatewayRedirectUrl as string) ||
        (metadata.redirectUrl as string) ||
        (providerResponse.redirectUrl as string) ||
        (providerResponse.redirect_url as string) ||
        "",
      razorpayKeyId:
        (paymentIntent?.razorpayKeyId as string) ||
        (metadata.razorpayKeyId as string) ||
        (providerResponse.razorpay_key_id as string) ||
        (providerResponse.key_id as string) ||
        "",
      paymentIntentId:
        (paymentIntent?.paymentIntentId as string) ||
        (metadata.paymentIntentId as string) ||
        (paymentIntent?.orderId as string) ||
        "",
      handoffToken:
        (paymentIntent?.handoffToken as string) ||
        (metadata.handoffToken as string) ||
        "",
      handoffCallbackUrl:
        (paymentIntent?.handoffCallbackUrl as string) ||
        (metadata.handoffCallbackUrl as string) ||
        callbackUrl,
      environment: readIntentCashfreeMode(paymentIntent),
    };
  };

  const loadRazorpayScript = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (window.Razorpay) {
        resolve();
        return;
      }
      if (document.getElementById(RAZORPAY_SCRIPT_ID)) {
        const check = setInterval(() => {
          if (window.Razorpay) {
            clearInterval(check);
            resolve();
          }
        }, 100);
        return;
      }
      const script = document.createElement("script");
      script.id = RAZORPAY_SCRIPT_ID;
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
      document.body.appendChild(script);
    });
  };

  const preloadRazorpayScript = () => {
    if (effectiveProvider !== "razorpay" || disabled) {
      return;
    }
    void loadRazorpayScript().catch((err) =>
      console.debug("[PaymentButton] Razorpay script preload failed", {
        message: err instanceof Error ? err.message : String(err),
      }),
    );
  };

  const warmUpPaymentResources = useCallback(() => {
    if (disabled) {
      return;
    }

    if (paymentBridgeUrl) {
      ensureBridgePreconnect(paymentBridgeUrl);
      return;
    }

    if (effectiveProvider === "cashfree") {
      void preloadCashfreeSdk();
    } else if (effectiveProvider === "razorpay") {
      preloadRazorpayScript();
    }
  }, [disabled, effectiveProvider, paymentBridgeUrl]);

  const verifyPayment = async (
    usedProvider: PaymentProvider,
    params: {
      orderId: string;
      paymentId?: string;
      clinicId: string;
    },
  ) => {
    const verifyResponse = await verifyPaymentCallbackServerAction({
      clinicId: params.clinicId,
      paymentId: params.paymentId || params.orderId,
      orderId: params.orderId,
      provider: usedProvider,
    });
    if (!verifyResponse.success) {
      throw new Error(
        verifyResponse.error || verifyResponse.message || "Payment verification failed",
      );
    }
    return verifyResponse;
  };

  const finalizeSuccessfulPayment = async (
    usedProvider: PaymentProvider,
    orderId: string,
    resolvedClinicId: string,
  ) => {
    await verifyPayment(usedProvider, {
      orderId,
      paymentId: orderId,
      clinicId: resolvedClinicId,
    });
    if (appointmentId) {
      syncAppointmentInCache(
        queryClient,
        { id: appointmentId, status: "CONFIRMED" },
        {
          appointmentStatus: "CONFIRMED",
          queryKeys: [
            ["myAppointments"],
            ["appointments"],
            ["userUpcomingAppointments"],
            ["appointment", appointmentId],
            ["video-appointments"],
            ["video-appointment", appointmentId],
          ],
        },
      );
    }
    invalidateSuccessfulPaymentQueries();
    showSuccessToast("Payment verified.", {
      id: TOAST_IDS.PAYMENT.SUCCESS,
    });
    onSuccess?.(orderId);
  };

  const resolveCashfreeCheckoutUrl = (
    paymentIntent: Record<string, unknown>,
    metadata: Record<string, unknown>,
  ) => {
    const providerResponse =
      (paymentIntent?.providerResponse as Record<string, unknown>) || {};
    const providerResponseMeta =
      (providerResponse?.order_meta as Record<string, unknown>) ||
      (providerResponse?.orderMeta as Record<string, unknown>) ||
      {};

    return (
      (paymentIntent?.paymentLink as string) ||
      (providerResponse?.payment_link as string) ||
      (providerResponse?.paymentLink as string) ||
      (providerResponseMeta?.payment_link as string) ||
      (metadata?.paymentLink as string) ||
      ""
    );
  };

  const withTimeout = async <T,>(
    promise: Promise<T>,
    timeoutMs: number,
    timeoutMessage: string,
  ): Promise<T> => {
    let timeoutId: number | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timeoutId = window.setTimeout(
            () => reject(new Error(timeoutMessage)),
            timeoutMs,
          );
        }),
      ]);
    } finally {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    }
  };

  const handleCashfreePayment = async (
    paymentIntent: Record<string, unknown>,
    usedProvider: PaymentProvider,
  ) => {
    const metadata = (paymentIntent?.metadata as Record<string, unknown>) || {};
    const providerResponse =
      (paymentIntent?.providerResponse as Record<string, unknown>) || {};
    const providerResponseMeta =
      (providerResponse?.order_meta as Record<string, unknown>) ||
      (providerResponse?.orderMeta as Record<string, unknown>) ||
      {};
    const checkoutUrl = resolveCashfreeCheckoutUrl(paymentIntent, metadata);
    const orderId =
      (paymentIntent?.orderId as string) ||
      (paymentIntent?.paymentId as string) ||
      (paymentIntent?.id as string) ||
      (providerResponse?.order_id as string) ||
      (providerResponse?.orderId as string) ||
      (metadata?.orderId as string) ||
      (providerResponseMeta?.order_id as string);
    const paymentSessionId =
      (paymentIntent?.paymentSessionId as string) ||
      (metadata?.paymentSessionId as string) ||
      (providerResponse?.payment_session_id as string) ||
      (providerResponse?.paymentSessionId as string);
    const resolvedClinicId =
      clinicId ||
      (paymentIntent?.clinicId as string) ||
      (metadata?.clinicId as string);

    if (!resolvedClinicId) {
      throw new Error(
        "Clinic context is required for payment verification",
      );
    }

    const orderCashfreeMode = resolveCashfreeMode(paymentIntent);

    console.debug("[PaymentButton] Cashfree checkout started", {
      usedProvider,
      hasPaymentSessionId: Boolean(paymentSessionId),
      hasCheckoutUrl: Boolean(checkoutUrl),
      orderCashfreeMode,
    });

    try {
      // Always load for THIS order's own environment (see resolveCashfreeMode), never the
      // hover/focus warm-up's speculative default — a mismatch is exactly what throws "invalid
      // payment_session_id" (the loaded SDK instance and the session id disagree on sandbox vs
      // production). preloadCashfreeSdk's per-mode cache makes the already-correct case (the
      // common one: the warm-up guessed right) a no-op and only actually reloads when it didn't.
      const cashfreePromise = preloadCashfreeSdk(orderCashfreeMode);

      const cashfree = await withTimeout(
        cashfreePromise,
        CASHFREE_LOAD_TIMEOUT_MS,
        `Cashfree SDK load timed out in ${orderCashfreeMode} mode`,
      );

      if (!cashfree) {
        if (checkoutUrl) {
          window.location.href = checkoutUrl;
          return;
        }
        throw new Error(
          `Cashfree SDK is not available in ${orderCashfreeMode} mode`,
        );
      }

      if (!paymentSessionId) {
        if (checkoutUrl) {
          window.location.href = checkoutUrl;
          return;
        }
        throw new Error(
          "Cashfree payment session is missing and no hosted checkout link was returned",
        );
      }

      const result = await withTimeout(
        Promise.resolve(
          cashfree.checkout({
            paymentSessionId,
            orderId,
            redirectTarget: "_self",
          }),
        ),
        CASHFREE_CHECKOUT_TIMEOUT_MS,
        "Cashfree checkout timed out",
      );

      if (result?.error?.message) {
        throw new Error(result.error.message);
      }

      if (result?.redirectUrl) {
        window.location.href = result.redirectUrl;
        return;
      }

      if (result?.redirect) {
        return;
      }

      if (checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }

      await finalizeSuccessfulPayment(usedProvider, orderId, resolvedClinicId);
      return;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Payment was not completed. Please try again.";

      console.error("[PaymentButton] Cashfree checkout failed", {
        error: message,
        usedProvider,
        orderCashfreeMode,
        // orderId, checkoutUrl, redirectUrl omitted to avoid logging sensitive payment identifiers
      });

      showErrorToast(message, { id: TOAST_IDS.PAYMENT.ERROR });
      onError?.(message);

      if (checkoutUrl) {
        window.location.href = checkoutUrl;
        return;
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRazorpayPayment = async (
    paymentIntent: Record<string, unknown>,
    usedProvider: PaymentProvider,
    resolvedClinicId: string,
  ) => {
    const metadata = (paymentIntent?.metadata as Record<string, unknown>) || {};
    const providerResponse =
      (paymentIntent?.providerResponse as Record<string, unknown>) || {};
    const orderId =
      (paymentIntent?.orderId as string) ||
      (paymentIntent?.paymentId as string) ||
      (paymentIntent?.id as string) ||
      (providerResponse?.razorpay_order_id as string) ||
      (metadata?.orderId as string) ||
      "";
    const razorpayKey =
      (providerResponse?.razorpay_key_id as string) ||
      (metadata?.razorpayKeyId as string) ||
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
      "";
    const paymentAmount =
      (paymentIntent?.amount as number) ||
      (metadata?.amount as number) ||
      amount;

    if (!orderId) {
      throw new Error("Order ID not received from server");
    }

    await loadRazorpayScript();

    return new Promise<void>((resolve, reject) => {
      const rz = new window.Razorpay({
        key: razorpayKey,
        amount: paymentAmount,
        currency: currency,
        name: "Healthcare Payment",
        description: description || "Appointment Payment",
        order_id: orderId,
        prefill: {},
        theme: { color: "#0B5E45" },
        handler: async (response) => {
          try {
            await verifyPayment(usedProvider, {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              clinicId: resolvedClinicId,
            });
            if (appointmentId) {
              syncAppointmentInCache(
                queryClient,
                { id: appointmentId, status: "CONFIRMED" },
                {
                  appointmentStatus: "CONFIRMED",
                  queryKeys: [
                    ["myAppointments"],
                    ["appointments"],
                    ["userUpcomingAppointments"],
                    ["appointment", appointmentId],
                    ["video-appointments"],
                    ["video-appointment", appointmentId],
                  ],
                },
              );
            }
            invalidateSuccessfulPaymentQueries();
            showSuccessToast("Payment verified.", {
              id: TOAST_IDS.PAYMENT.SUCCESS,
            });
            onSuccess?.(response.razorpay_payment_id);
            resolve();
          } catch (err) {
            reject(err);
          }
        },
        modal: {
          ondismiss: () => {
            reject(new Error("Payment cancelled"));
          },
        },
      });

      rz.on("payment.failed", () => {
        reject(new Error("Payment failed"));
      });

      rz.open();
    });
  };

  const handleRedirectPayment = async (
    paymentIntent: Record<string, unknown>,
    usedProvider: PaymentProvider,
  ) => {
    const metadata = (paymentIntent?.metadata as Record<string, unknown>) || {};
    const providerResponse =
      (paymentIntent?.providerResponse as Record<string, unknown>) || {};
    const resolvedClinicId =
      clinicId ||
      (paymentIntent?.clinicId as string) ||
      (metadata?.clinicId as string);

    if (!resolvedClinicId) {
      throw new Error("Clinic context is required for payment redirect");
    }

    const bridgeLaunched = launchPaymentBridge(
      buildBridgePayload(resolvedClinicId, paymentIntent),
    );
    if (bridgeLaunched) {
      return;
    }
    if (paymentBridgeRequired) {
      throw new Error(PAYMENT_BRIDGE_UNAVAILABLE_MESSAGE);
    }

    const redirectUrl =
      (paymentIntent?.gatewayRedirectUrl as string) ||
      (metadata?.gatewayRedirectUrl as string) ||
      (paymentIntent?.redirectUrl as string) ||
      (paymentIntent?.paymentLink as string) ||
      (providerResponse?.payment_link as string) ||
      (providerResponse?.redirectUrl as string) ||
      (providerResponse?.redirect_url as string) ||
      (providerResponse?.checkoutUrl as string) ||
      (providerResponse?.url as string) ||
      (metadata?.callbackUrl as string) ||
      (metadata?.redirectUrl as string) ||
      (metadata?.paymentLink as string) ||
      "";

    if (!redirectUrl) {
      throw new Error(
        `No redirect URL returned for provider '${usedProvider}'`,
      );
    }

    window.location.assign(redirectUrl);
  };

  const handlePayment = async (): Promise<void> => {
    setIsProcessing(true);
    try {
      const paymentResponse = await getPaymentIntent();
      const paymentIntentResponse = paymentResponse as PaymentIntentResponse;

      // A zero-amount plan/invoice (e.g. a free or load-test plan) never opens a gateway order -
      // the backend settles it directly and there is nothing to redirect to or verify here.
      if (paymentIntentResponse.success && paymentIntentResponse.alreadyPaid) {
        invalidateSuccessfulPaymentQueries();
        showSuccessToast("No payment needed - this plan is free.", {
          id: TOAST_IDS.PAYMENT.SUCCESS,
        });
        onSuccess?.("");
        return;
      }

      const paymentIntentData =
        paymentIntentResponse.paymentIntent ||
        paymentIntentResponse.data?.paymentIntent;

      if (!paymentResponse.success || !paymentIntentData) {
        throw new Error(
          paymentResponse.error ||
            paymentResponse.message ||
            "Failed to create payment intent",
        );
      }

      const paymentIntent = paymentIntentData as Record<string, unknown>;
      const providerFromIntent =
        typeof paymentIntent?.provider === "string"
          ? paymentIntent.provider.toLowerCase()
          : undefined;
      if (!providerFromIntent || !isPaymentProviderEnabled(providerFromIntent)) {
        throw new Error(
          "The clinic payment provider was not returned by the backend.",
        );
      }
      const usedProvider = providerFromIntent as PaymentProvider;

      const metadata = (paymentIntent?.metadata as Record<string, unknown>) || {};
      const resolvedClinicId =
        clinicId ||
        (paymentIntent?.clinicId as string) ||
        (metadata?.clinicId as string);
      if (!resolvedClinicId) {
        throw new Error("Clinic context is required for payment verification");
      }

      if (
        launchPaymentBridge(
          buildBridgePayload(resolvedClinicId, paymentIntent),
        )
      ) {
        return;
      }
      if (paymentBridgeRequired) {
        // Never open the gateway from this origin (see paymentBridgeRequired).
        console.debug("[PaymentButton] Payment bridge unavailable; not falling back", {
          bridgeConfigured: Boolean(paymentBridgeUrl),
          provider: usedProvider,
        });
        throw new Error(PAYMENT_BRIDGE_UNAVAILABLE_MESSAGE);
      }

      switch (usedProvider) {
        case "cashfree": {
          await handleCashfreePayment(paymentIntent, usedProvider);
          break;
        }
        case "razorpay": {
          await handleRazorpayPayment(paymentIntent, usedProvider, resolvedClinicId);
          break;
        }
        default: {
          // PhonePe, Easebuzz, Paytm, PayU — redirect-based
          await handleRedirectPayment(paymentIntent, usedProvider);
          break;
        }
      }
    } catch (error) {
      setIsProcessing(false);
      const message =
        error instanceof Error ? error.message : "Failed to initiate payment";
      showErrorToast(message, { id: TOAST_IDS.PAYMENT.ERROR });
      onError?.(message);
    }
  };

  const handlePaymentRef = useRef(handlePayment);

  useEffect(() => {
    handlePaymentRef.current = handlePayment;
  });

  useEffect(() => {
    if (!appointmentId || !autoStart || disabled || hasAutoStartedRef.current) {
      return;
    }
    hasAutoStartedRef.current = true;
    void handlePaymentRef.current();
  }, [autoStart, disabled, appointmentId]);

  // Look only: amber unless the caller sets its own background.
  const buttonVariant =
    variant ?? (/(^|\s)bg-/.test(className ?? "") ? "default" : "action");

  return (
    <Button
      type="button"
      variant={buttonVariant}
      {...(size ? { size } : {})}
      onClick={handlePayment}
      onPointerEnter={warmUpPaymentResources}
      onFocus={warmUpPaymentResources}
      disabled={isProcessing || disabled}
      className={className}
    >
      {isProcessing ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          Processing…
        </>
      ) : (
        children || `Pay ₹${formatAmountFromMinorUnits(amount)}`
      )}
    </Button>
  );
}
