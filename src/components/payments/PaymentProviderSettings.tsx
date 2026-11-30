"use client";

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleAlert, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  getClinicPaymentConfig,
  updateClinicPaymentConfig,
  verifyClinicPaymentProvider,
  type ClinicPaymentConfig,
  type PaymentProvider,
  type PaymentProviderCredentials,
} from '@/lib/actions/payment-config.server';
import { showErrorToast, showSuccessToast } from '@/hooks/utils/use-toast';
// This is the config page itself, so the admin must see every provider the
// app supports (to configure one that isn't enabled yet) — not the subset
// already enabled for some clinic, which is what "ENABLED_" would imply.
import { SUPPORTED_PAYMENT_PROVIDERS } from '@/lib/payments/providers';
import {
  PROVIDER_ENVIRONMENTS,
  PROVIDER_FIELDS,
  PROVIDER_LABELS,
  buildPaymentConfigUpdate,
  buildVerifyCredentials,
  initialEnvironment,
  missingFieldsMessage,
  missingRequiredFields,
  providerUsesEnvironment,
  storedProviderStatus,
} from './payment-provider-settings.logic';

type Props = {
  clinicId: string;
  /**
   * Clinic default currency the caller lets the admin edit elsewhere (clinic admin form).
   * Sent only when it differs from the stored default; omit to leave the stored one alone.
   */
  currency?: string | undefined;
};
type ProviderCredentials = Record<PaymentProvider, PaymentProviderCredentials>;

const EMPTY_CREDENTIALS: ProviderCredentials = {
  cashfree: {},
  razorpay: {},
  phonepe: {},
  zoho: {},
  easebuzz: {},
  paytm: {},
  payu: {},
};

/** Query key read by useClinicPaymentConfig (PaymentButton / checkout). */
const clinicPaymentConfigKey = (clinicId: string) => ['clinic-payment-config', clinicId] as const;

export function PaymentProviderSettings({ clinicId, currency }: Props) {
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<ClinicPaymentConfig | null>(null);
  const [provider, setProvider] = useState<PaymentProvider>('cashfree');
  const [enabled, setEnabled] = useState(true);
  // Only the environments the admin picked; everything else shows the stored value.
  const [environmentEdits, setEnvironmentEdits] = useState<Partial<Record<PaymentProvider, string>>>({});
  const [credentials, setCredentials] = useState<ProviderCredentials>(EMPTY_CREDENTIALS);
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<{ valid: boolean; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getClinicPaymentConfig(clinicId)
      .then((nextConfig) => {
        if (!active || !nextConfig) return;
        const nextProvider = (nextConfig.primary?.provider || SUPPORTED_PAYMENT_PROVIDERS[0] || 'cashfree') as PaymentProvider;
        setConfig(nextConfig);
        setProvider(nextProvider);
        setEnabled(nextConfig.primary?.enabled ?? true);
        setEnvironmentEdits({});
      })
      .catch((error) => {
        if (active) showErrorToast(error instanceof Error ? error.message : 'Unable to load payment configuration.');
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [clinicId]);

  const configured = config?.primary?.provider === provider && config.primary.hasCredentials;
  const loadedEnvironment = initialEnvironment(provider, storedProviderStatus(config, provider));
  const environment = environmentEdits[provider] ?? loadedEnvironment;
  const environmentOptions = PROVIDER_ENVIRONMENTS[provider];
  // A stored value outside the adapter's list (older saves) stays visible instead of a blank select.
  const shownEnvironmentOptions =
    environment && !environmentOptions.some((option) => option.value === environment)
      ? [...environmentOptions, { value: environment, label: `${environment} (saved)` }]
      : environmentOptions;
  const missingFields = missingRequiredFields(config, provider, credentials[provider]);
  const blockedMessage = missingFields.length > 0 ? missingFieldsMessage(provider, missingFields) : null;

  const setCredential = (key: string, value: string) => {
    setCredentials((current) => ({ ...current, [provider]: { ...current[provider], [key]: value } }));
    setVerification(null);
  };

  const verify = async () => {
    setVerifying(true);
    setVerification(null);
    try {
      const result = await verifyClinicPaymentProvider(provider, buildVerifyCredentials(provider, credentials[provider], environment));
      setVerification({ valid: result.valid, message: result.valid ? result.details || 'Credentials look valid.' : result.error || 'Credentials are incomplete.' });
      if (result.valid) showSuccessToast(`${PROVIDER_LABELS[provider]} credential format validated.`);
    } catch (error) {
      showErrorToast(error instanceof Error ? error.message : 'Unable to verify credentials.');
    } finally {
      setVerifying(false);
    }
  };

  const save = async () => {
    if (blockedMessage) return;
    setSaving(true);
    try {
      const nextConfig = await updateClinicPaymentConfig(
        clinicId,
        buildPaymentConfigUpdate(config, {
          provider,
          enabled,
          environment,
          environmentChanged: environment !== loadedEnvironment,
          credentials: credentials[provider],
          currency,
        })
      );
      setConfig(nextConfig);
      setCredentials(EMPTY_CREDENTIALS);
      setEnvironmentEdits({});
      setVerification(null);
      // Checkout (PaymentButton) caches this clinic's config; make it pick up the new gateway.
      await queryClient.invalidateQueries({ queryKey: clinicPaymentConfigKey(clinicId) });
      showSuccessToast(`${PROVIDER_LABELS[provider]} is now the clinic payment provider.`);
    } catch (error) {
      showErrorToast(error instanceof Error ? error.message : 'Unable to save payment configuration.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-teal-200 bg-teal-50/70 shadow-sm dark:border-teal-900/70 dark:bg-teal-950/20">
      <CardHeader className="gap-2 px-4 py-4 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>Payment Provider</CardTitle>
            <CardDescription>Choose the gateway used by the bridge and mobile checkout.</CardDescription>
          </div>
          <KeyRound className="size-5 text-teal-700 dark:text-teal-300" />
        </div>
        {config?.primary ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {configured ? <CheckCircle2 className="size-4 text-emerald-600" /> : <CircleAlert className="size-4 text-amber-600" />}
            {configured ? `${PROVIDER_LABELS[provider]} credentials are configured.` : 'Credentials are not configured yet.'}
          </div>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4 px-4 pb-4 sm:px-5">
        {loading ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Loading gateway configuration…</div> : (
          <>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <div className="grid gap-2">
                <Label htmlFor="payment-provider">Active provider</Label>
                <select id="payment-provider" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={provider} onChange={(event) => { setProvider(event.target.value as PaymentProvider); setVerification(null); }}>
                  {SUPPORTED_PAYMENT_PROVIDERS.map((p) => (
                    <option key={p} value={p}>{PROVIDER_LABELS[p] || p}</option>
                  ))}
                </select>
              </div>
              {providerUsesEnvironment(provider) ? (
                <div className="grid gap-2"><Label htmlFor="payment-environment">Environment</Label><select id="payment-environment" className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={environment} onChange={(event) => { const next = event.target.value; setEnvironmentEdits((current) => ({ ...current, [provider]: next })); setVerification(null); }}>{shownEnvironmentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
              ) : null}
              <div className="flex h-10 items-center gap-2 rounded-md border border-border bg-background px-3"><Label htmlFor="payment-enabled">Enabled</Label><Switch id="payment-enabled" checked={enabled} onCheckedChange={setEnabled} /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {PROVIDER_FIELDS[provider].map((field) => {
                const inputId = `payment-${provider}-${field.key}`;
                const isVisible = visible[inputId];
                return <div className="grid gap-2" key={field.key}><Label htmlFor={inputId}>{field.label}</Label><div className="relative"><Input id={inputId} className="h-10 pr-10" type={field.secret && !isVisible ? 'password' : 'text'} value={credentials[provider][field.key] || ''} onChange={(event) => setCredential(field.key, event.target.value)} placeholder={configured ? 'Leave blank to keep saved value' : undefined} autoComplete="new-password" />{field.secret ? <button type="button" className="absolute inset-y-0 right-0 px-3 text-muted-foreground" onClick={() => setVisible((current) => ({ ...current, [inputId]: !isVisible }))} aria-label={isVisible ? `Hide ${field.label}` : `Show ${field.label}`}>{isVisible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button> : null}</div></div>;
              })}
            </div>
            <p className="flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-700" />Secrets are never returned to this screen. Leave a field blank to retain the encrypted value already stored by the backend.</p>
            {blockedMessage ? <p role="alert" className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"><CircleAlert className="mt-0.5 size-4 shrink-0" />{blockedMessage}</p> : null}
            {verification ? <div className={`rounded-md border px-3 py-2 text-sm ${verification.valid ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>{verification.message}</div> : null}
            <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" onClick={verify} disabled={verifying || saving}>{verifying ? <Loader2 className="size-4 animate-spin" /> : null}Validate credential format</Button><Button type="button" onClick={save} disabled={saving || verifying || Boolean(blockedMessage)}>{saving ? <Loader2 className="size-4 animate-spin" /> : null}Save provider</Button></div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
