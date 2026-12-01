/**
 * 🎯 CENTRAL CONFIGURATION - SINGLE SOURCE OF TRUTH
 * 
 * This is the ONLY configuration file used throughout the entire application.
 * Use this for: UI components, hooks, actions, API clients, WebSocket, and everything else.
 * 
 * Import: import { APP_CONFIG } from '@/lib/config/config'
 * 
 * @module Config
 */

import { z } from 'zod';

// ============================================================================
// ENVIRONMENT DETECTION
// ============================================================================

export type Environment = 'development' | 'staging' | 'production';

function getBackendBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || '';
}

function getEnvironment(): Environment {
  const env = process.env.NODE_ENV;
  const customEnv = process.env.NEXT_PUBLIC_ENVIRONMENT;
  const apiUrl = getBackendBaseUrl();

  if (customEnv) {
    return customEnv as Environment;
  }

  if (env === 'production') {
    if (apiUrl.includes('staging') || apiUrl.includes('stg')) {
      return 'staging';
    }
    return 'production';
  }

  return 'development';
}

export const currentEnvironment = getEnvironment();
export const isDevelopment = currentEnvironment === 'development';
export const isStaging = currentEnvironment === 'staging';
export const isProduction = currentEnvironment === 'production';

// ============================================================================
// ENVIRONMENT VARIABLE SCHEMA & VALIDATION
// ============================================================================

const envSchema = z.object({
  // API Configuration
  NEXT_PUBLIC_API_URL: z.string().optional(),
  NEXT_PUBLIC_API_BASE_URL: z.string().optional(),
  NEXT_PUBLIC_API_VERSION: z.string().default('v1'),
  NEXT_PUBLIC_API_PREFIX: z.string().optional(),  // ✅ API prefix (e.g., /api/v1)
  NEXT_PUBLIC_CLINIC_API_URL: z.string().optional(),
  NEXT_PUBLIC_FASHION_API_URL: z.string().optional(),
  
  // WebSocket Configuration
  NEXT_PUBLIC_WEBSOCKET_URL: z.string().optional(),
  NEXT_PUBLIC_WS_TIMEOUT: z.string().optional(),
  NEXT_PUBLIC_WS_MAX_RECONNECT_ATTEMPTS: z.string().optional(),
  
  // Authentication Configuration
  NEXT_PUBLIC_AUTH_ENABLED: z.string().optional().transform(val => val === 'true'),
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: z.string().optional(),
  NEXT_PUBLIC_FACEBOOK_APP_ID: z.string().optional(),
  NEXT_PUBLIC_APPLE_CLIENT_ID: z.string().optional(),
  
  // Clinic Configuration
  NEXT_PUBLIC_CLINIC_ID: z.string().optional(),
  NEXT_PUBLIC_APP_NAME: z.string().optional(),
  // Name the product shows for itself (invoice header, video lobby, payment descriptions).
  NEXT_PUBLIC_CLINIC_BRAND_NAME: z.string().optional(),
  
  // App Configuration
  NEXT_PUBLIC_APP_URL: z.string().optional(),
  NEXT_PUBLIC_APP_VERSION: z.string().optional(),
  NEXT_PUBLIC_PAYMENT_BRIDGE_URL: z.string().optional(),
  
  // Third-party API Keys
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z.string().optional(),
  NEXT_PUBLIC_CASHFREE_APP_ID: z.string().optional(),
  
  // Firebase Configuration
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_VAPID_KEY: z.string().optional(),
  
  // Video Configuration
  NEXT_PUBLIC_VIDEO_NO_SHOW_ENABLED: z.string().optional(),
  
  // App Domain Configuration
  NEXT_PUBLIC_MAIN_DOMAIN: z.string().optional(),
  NEXT_PUBLIC_FRONTEND_DOMAIN: z.string().optional(),
  
  // Feature Flags
  NEXT_PUBLIC_ENABLE_REAL_TIME: z.string().default('true').transform(val => val === 'true'),
  NEXT_PUBLIC_ENABLE_VIDEO_CALLS: z.string().default('true').transform(val => val === 'true'),
  NEXT_PUBLIC_ENABLE_VIDEO_RECORDING: z.string().default('false').transform(val => val === 'true'),
  NEXT_PUBLIC_ENABLE_NOTIFICATIONS: z.string().default('true').transform(val => val === 'true'),
  NEXT_PUBLIC_ENABLE_ANALYTICS: z.string().default('false').transform(val => val === 'true'),
  NEXT_PUBLIC_ENABLE_HTTPS: z.string().default('false').transform(val => val === 'true'),
  NEXT_PUBLIC_ENABLE_CORS: z.string().default('true').transform(val => val === 'true'),
  
  // Debug & Monitoring
  NEXT_PUBLIC_DEBUG_BACKEND_STATUS: z.string().default('false').transform(val => val === 'true'),
  NEXT_PUBLIC_HEALTH_CHECK_INTERVAL: z.string().optional(),
  NEXT_PUBLIC_BACKEND_URL: z.string().optional(),
  
  // Logging
  NEXT_PUBLIC_LOG_LEVEL: z.string().default('info'),
  NEXT_PUBLIC_ENABLE_CONSOLE_LOGS: z.string().default('false').transform(val => val === 'true'),
});

// Parse and validate environment variables
export const env = envSchema.parse(process.env);

// ============================================================================
// ENVIRONMENT-SPECIFIC DEFAULTS
// ============================================================================

// ⚠️ SECURITY: No hardcoded URLs - all URLs must come from environment variables
// This prevents exposing internal infrastructure details in the codebase
const envDefaults = {
  development: {
    // Development defaults - fallback to localhost only if env vars are not set
    // This prevents "Invalid URL" errors during SSR when env vars aren't loaded yet
    // In production, env vars MUST be set (no fallbacks)
    apiUrl: getBackendBaseUrl() || 'http://localhost:8088',
    // ✅ FIX: Socket.IO expects base HTTP URL, not ws:// with /socket.io
    // Socket.IO automatically handles protocol upgrade and path
    websocketUrl: process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'http://localhost:8088',
    appUrl: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    enableDebug: true,
    enableAnalytics: false,
    logLevel: 'debug' as const,
  },
  staging: {
    // Staging - all URLs must come from env vars
    apiUrl: getBackendBaseUrl() || '',
    websocketUrl: process.env.NEXT_PUBLIC_WEBSOCKET_URL || '',
    appUrl: process.env.NEXT_PUBLIC_APP_URL || '',
    enableDebug: true,
    enableAnalytics: true,
    logLevel: 'info' as const,
  },
  production: {
    // ⚠️ SECURITY: All URLs MUST be provided via environment variables
    // No hardcoded URLs - prevents accidental exposure and allows flexible deployment
    apiUrl: getBackendBaseUrl(),
    websocketUrl:
      process.env.NEXT_PUBLIC_WEBSOCKET_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      '',
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
    enableDebug: false,
    enableAnalytics: true,
    logLevel: 'error' as const,
  },
} as const;

const currentEnvDefaults = envDefaults[currentEnvironment];
const resolvedBackendApiBaseUrl =
  env.NEXT_PUBLIC_API_BASE_URL || env.NEXT_PUBLIC_API_URL || currentEnvDefaults.apiUrl;

function normalizeWebSocketBaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl || !rawUrl.trim()) {
    return '';
  }

  const trimmed = rawUrl.trim();
  try {
    const normalized = /^[a-z]+:\/\//i.test(trimmed)
      ? trimmed
      : /^(localhost|127\.0\.0\.1|\[::1\]|::1)(:\d+)?(\/.*)?$/i.test(trimmed)
        ? `http://${trimmed}`
        : `https://${trimmed}`;
    const parsed = new URL(normalized);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    const cleaned = trimmed.replace(/\/+$/, '');
    if (/^(localhost|127\.0\.0\.1|\[::1\]|::1)(:\d+)?(\/.*)?$/i.test(cleaned)) {
      return `http://${cleaned}`;
    }
    return cleaned;
  }
}

function isVideoNoShowEnabled(): boolean {
  const value = env.NEXT_PUBLIC_VIDEO_NO_SHOW_ENABLED;
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true';
  }
  return false;
}

// ============================================================================
// CENTRAL APPLICATION CONFIGURATION
// ============================================================================

export const APP_CONFIG = {
  // ============================================
  // ENVIRONMENT
  // ============================================
  ENVIRONMENT: currentEnvironment,
  IS_DEVELOPMENT: isDevelopment,
  IS_STAGING: isStaging,
  IS_PRODUCTION: isProduction,
  
  // ============================================
  // API CONFIGURATION
  // ============================================
  API: {
    // ✅ API prefix is now configurable via environment variable
    PREFIX: env.NEXT_PUBLIC_API_PREFIX || '/api/v1',
    // Raw backend URL without prefix (for health checks, etc.)
    RAW_URL: resolvedBackendApiBaseUrl,
    // Backend uses /api/v1 prefix for all API endpoints (see HealthCareBackend/src/main.ts line 768)
    BASE_URL: `${resolvedBackendApiBaseUrl}${env.NEXT_PUBLIC_API_PREFIX || '/api/v1'}`,
    CLINIC_URL: `${env.NEXT_PUBLIC_CLINIC_API_URL || resolvedBackendApiBaseUrl}${env.NEXT_PUBLIC_API_PREFIX || '/api/v1'}`,
    // Health endpoint is excluded from /api/v1 prefix (public endpoint)
    HEALTH_BASE_URL: resolvedBackendApiBaseUrl,
    VERSION: env.NEXT_PUBLIC_API_VERSION,
    TIMEOUT: {
      REQUEST: 30000,
      UPLOAD: 120000,
      DOWNLOAD: 60000,
    },
    RETRY: {
      MAX_ATTEMPTS: 3,
      DELAY: 1000,
      BACKOFF_MULTIPLIER: 2,
    },
    RATE_LIMIT: {
      REQUESTS_PER_MINUTE: 120,
      REQUESTS_PER_HOUR: 5000,
      CONCURRENT_REQUESTS: 10,
    },
    CACHE: {
      TTL: 5 * 60 * 1000,
      STALE_TIME: 5 * 60 * 1000,
      MAX_AGE: 30 * 60 * 1000,
      MAX_SIZE: 100000,
    },
    PAGINATION: {
      DEFAULT_PAGE_SIZE: 20,
      MAX_PAGE_SIZE: 100,
      LARGE_LIST_PAGE_SIZE: 50,
    },
    BATCHING: {
      ENABLED: true,
      MAX_BATCH_SIZE: 50,
      BATCH_DELAY: 100,
      MAX_WAIT_TIME: 500,
    },
  },
  
  // ============================================
  // WEBSOCKET CONFIGURATION
  // ============================================
  WEBSOCKET: {
    URL: normalizeWebSocketBaseUrl(
      env.NEXT_PUBLIC_WEBSOCKET_URL || currentEnvDefaults.websocketUrl
    ),
    TIMEOUT: parseInt(env.NEXT_PUBLIC_WS_TIMEOUT || '10000', 10),
    MAX_RECONNECT_ATTEMPTS: parseInt(env.NEXT_PUBLIC_WS_MAX_RECONNECT_ATTEMPTS || '5', 10),
  },
  
  // ============================================
  // AUTHENTICATION CONFIGURATION
  // ============================================
  AUTH: {
    ENABLED: env.NEXT_PUBLIC_AUTH_ENABLED ?? true,
    GOOGLE_CLIENT_ID: env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '',
    FACEBOOK_APP_ID: env.NEXT_PUBLIC_FACEBOOK_APP_ID || '',
    APPLE_CLIENT_ID: env.NEXT_PUBLIC_APPLE_CLIENT_ID || '',
  },
  
  // ============================================
  // CLINIC CONFIGURATION
  // ============================================
  CLINIC: {
    // ✅ Trim clinic ID to prevent whitespace issues
    // NOTE: 'CL0002' is the development fallback only - production must set NEXT_PUBLIC_CLINIC_ID
    ID: env.NEXT_PUBLIC_CLINIC_ID?.trim() || 'CL0002',
    APP_NAME: env.NEXT_PUBLIC_APP_NAME || 'Dr.Chandrakumar Deshmukh',
    /** Shown wherever the app names itself to patients: invoices, the video lobby, payment descriptions. */
    BRAND_NAME: env.NEXT_PUBLIC_CLINIC_BRAND_NAME?.trim() || 'Dr. Chandrakumar Deshmukh Clinic',
  },
  
  // ============================================
  // APP CONFIGURATION
  // ============================================
  APP: {
    URL: env.NEXT_PUBLIC_APP_URL || currentEnvDefaults.appUrl,
    VERSION: env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
  },

  // ============================================
  // PAYMENT BRIDGE CONFIGURATION
  // ============================================
  PAYMENT: {
    // Opt-in only: no implicit production default. Without an explicit value the in-app
    // checkout runs (a local `next build && next start` used to jump to the live bridge).
    // Read as the literal `process.env.NEXT_PUBLIC_PAYMENT_BRIDGE_URL`: Next.js only inlines
    // NEXT_PUBLIC_* values written that way. `env` above is parsed from the `process.env` object,
    // which is empty in the browser bundle, so `env.NEXT_PUBLIC_PAYMENT_BRIDGE_URL` was always
    // undefined there: every web payment skipped the bridge and opened Cashfree from the app's
    // own origin, which Cashfree rejects ("domain is not enabled or approved").
    BRIDGE_URL: process.env.NEXT_PUBLIC_PAYMENT_BRIDGE_URL?.trim() || '',
  },
  
  // ============================================
  // THIRD-PARTY SERVICES
  // ============================================
  SERVICES: {
    GOOGLE_MAPS_API_KEY: env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '',
    CASHFREE_APP_ID: env.NEXT_PUBLIC_CASHFREE_APP_ID || '',
  },
  
  // ============================================
  // FIREBASE CONFIGURATION
  // ============================================
  FIREBASE: {
    API_KEY: env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
    AUTH_DOMAIN: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
    PROJECT_ID: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
    STORAGE_BUCKET: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
    MESSAGING_SENDER_ID: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
    APP_ID: env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
    VAPID_KEY: env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || '',
  },
  
  // ============================================
  // VIDEO CONFIGURATION
  // ============================================
  VIDEO: {
    NO_SHOW_ENABLED: isVideoNoShowEnabled(),
  },
  
  // ============================================
  // FEATURE FLAGS
  // ============================================
  FEATURES: {
    REAL_TIME: env.NEXT_PUBLIC_ENABLE_REAL_TIME,
    VIDEO_CALLS: env.NEXT_PUBLIC_ENABLE_VIDEO_CALLS,
    VIDEO_RECORDING: env.NEXT_PUBLIC_ENABLE_VIDEO_RECORDING ?? false,
    NOTIFICATIONS: env.NEXT_PUBLIC_ENABLE_NOTIFICATIONS,
    ANALYTICS: env.NEXT_PUBLIC_ENABLE_ANALYTICS || currentEnvDefaults.enableAnalytics,
    HTTPS: env.NEXT_PUBLIC_ENABLE_HTTPS,
    CORS: env.NEXT_PUBLIC_ENABLE_CORS,
    DEBUG: currentEnvDefaults.enableDebug,
  },
  
  // ============================================
  // DEBUG & MONITORING
  // ============================================
  DEBUG: {
    BACKEND_STATUS: env.NEXT_PUBLIC_DEBUG_BACKEND_STATUS ?? false,
    HEALTH_CHECK_INTERVAL: parseInt(env.NEXT_PUBLIC_HEALTH_CHECK_INTERVAL || '15000', 10),
    BACKEND_URL: env.NEXT_PUBLIC_BACKEND_URL || resolvedBackendApiBaseUrl,
  },
  
  // ============================================
  // LOGGING CONFIGURATION
  // ============================================
  LOGGING: {
    LEVEL: (env.NEXT_PUBLIC_LOG_LEVEL || currentEnvDefaults.logLevel) as 'debug' | 'info' | 'warn' | 'error',
    ENABLE_CONSOLE: env.NEXT_PUBLIC_ENABLE_CONSOLE_LOGS ?? isDevelopment,
  },
} as const;

// ============================================================================
// API ENDPOINTS
// ============================================================================

export const API_ENDPOINTS = {
  // Authentication Endpoints
  
  AUTH: {
    BASE: '/auth',
    // ✅ Backend endpoints (verified)
    LOGIN: '/auth/login',                    // POST /auth/login
    // REGISTER endpoint removed - registration handled via OTP/Google
    REFRESH: '/auth/refresh',                // POST /auth/refresh
    LOGOUT: '/auth/logout',                  // POST /auth/logout
    FORGOT_PASSWORD: '/auth/forgot-password', // POST /auth/forgot-password
    RESET_PASSWORD: '/auth/reset-password',  // POST /auth/reset-password
    CHANGE_PASSWORD: '/auth/change-password', // POST /auth/change-password
    REQUEST_OTP: '/auth/request-otp',        // POST /auth/request-otp
    VERIFY_OTP: '/auth/verify-otp',           // POST /auth/verify-otp
    VERIFY_PHONE: '/auth/verify-phone',       // POST /auth/verify-phone
    SESSIONS: '/auth/sessions',              // GET /auth/sessions (list). One session is ended with POST /auth/logout { sessionId }
    GOOGLE_LOGIN: '/auth/google',            // POST /auth/google
    VERIFY_EMAIL: '/auth/verify-email',
    RESEND_VERIFICATION: '/auth/resend-verification',
    PERMISSIONS: '/auth/permissions',
    PERMISSION_VALIDATE: '/auth/permissions/validate',
    // Super admin: app store reviewer login (GET status, PUT enable, DELETE disable)
    REVIEW_LOGIN: '/auth/admin/review-login',
    REVIEW_LOGIN_REGENERATE: '/auth/admin/review-login/regenerate', // POST
  },
  
  // Clinic Management Endpoints
  CLINICS: {
    BASE: '/clinics',
    CREATE: '/clinics',
    GET_ALL: '/clinics',
    GET_BY_ID: (id: string) => `/clinics/${id}`,
    GET_BY_APP_NAME: (appName: string) => `/clinics/app/${appName}`,
    UPDATE: (id: string) => `/clinics/${id}`,
    DELETE: (id: string) => `/clinics/${id}`,
    STATS: (id: string) => `/clinics/${id}/stats`,
    OPERATING_HOURS: (id: string) => `/clinics/${id}/operating-hours`,
    ANALYTICS: (id: string) => `/clinics/${id}/analytics`,
    // No /clinics/:id/settings route: settings are the `settings` JSON of GET/PUT /clinics/:id.
  },
  
  // Clinic Locations Endpoints
  CLINIC_LOCATIONS: {
    BASE: (clinicId: string) => `/clinics/${clinicId}/locations`,
    CREATE: (clinicId: string) => `/clinics/${clinicId}/locations`,
    GET_ALL: (clinicId: string) => `/clinics/${clinicId}/locations`,
    GET_BY_ID: (clinicId: string, locationId: string) => `/clinics/${clinicId}/locations/${locationId}`,
    UPDATE: (clinicId: string, locationId: string) => `/clinics/${clinicId}/locations/${locationId}`,
    DELETE: (clinicId: string, locationId: string) => `/clinics/${clinicId}/locations/${locationId}`,
    QR_GENERATE: (locationId: string) => `/clinics/locations/${locationId}/qr`,
    QR_VERIFY: '/clinics/locations/verify-qr',
  },
  
  // Appointments Endpoints
  APPOINTMENTS: {
    BASE: '/appointments',
    CREATE: '/appointments',
    GET_ALL: '/appointments',
    SERVICES: '/appointments/services/catalog',
    CHECK_IN_LOCATIONS: '/appointments/check-in/locations',
    CHECK_IN_HISTORY: '/appointments/check-in/history',
    MY_APPOINTMENTS: '/appointments/my-appointments', // Patient-specific endpoint
    GET_BY_TENANT: (tenantId: string) => `/appointments/tenant/${tenantId}`,
    GET_BY_ID: (id: string) => `/appointments/${id}`,
    UPDATE: (id: string) => `/appointments/${id}`, // PUT (the backend has no PATCH /appointments/:id)
    REASSIGN_DOCTOR: (id: string) => `/appointments/${id}/reassign-doctor`,
    REASSIGNMENT_CANDIDATES: (id: string) => `/appointments/${id}/reassignment-candidates`,
    ASSISTANT_COVERAGE: '/appointments/assistant-coverage',
    DELETE: (id: string) => `/appointments/${id}`,
    CANCEL: (id: string) => `/appointments/${id}/status`,
    CONFIRM: (id: string) => `/appointments/${id}/status`,
    STATUS: (id: string) => `/appointments/${id}/status`, // Consolidated endpoint
    VIDEO_REJECT_PROPOSAL: (id: string) => `/appointments/${id}/video/reject`,
    CHECK_IN: (id: string) => `/appointments/${id}/check-in`,
    FORCE_CHECK_IN: (id: string) => `/appointments/${id}/force-check-in`,
    // POST /appointments/check-in/scan-qr is deprecated (backend delegate); patient QR uses IN_PERSON.CHECK_IN.
    // The backend has no /start-consultation route: a visit is started with
    // PATCH /appointments/:id/status and body { status: 'IN_PROGRESS' }.
    START: (id: string) => `/appointments/${id}/status`,
    COMPLETE: (id: string) => `/appointments/${id}/complete`,
    COMPLETE_BULK: '/appointments/complete/bulk',
    RESCHEDULE: (id: string) => `/appointments/${id}/reschedule`,
    DOCTOR_AVAILABILITY: (doctorId: string) => `/appointments/doctor/${doctorId}/availability`,
    UPDATE_AVAILABILITY: (doctorId: string) => `/appointments/doctor/${doctorId}/availability`,
    SUMMARY_TRIGGER: '/appointments/summary/trigger',
    /** Day at a glance; for a doctor's today it also carries `liveQueue` (same order as GET /queue). */
    SUMMARY_DAILY: '/appointments/summary/daily',
    // Deprecated compatibility alias for queue callers that still reference
    // APPOINTMENTS.QUEUE. All queue flows now resolve to the standalone /queue/* API.
    QUEUE: {
      GET: (_queueType: string) => `/queue`,
      ADD: '/queue/add',
      REMOVE: (queueId: string) => `/queue/${queueId}`,
      CALL_NEXT: (_queueType: string) => '/queue/call-next',
      REORDER: (_queueType: string) => '/queue/reorder',
      STATS: '/queue/stats',
      ANALYTICS: '/queue/analytics',
    },
    QR: {
      GENERATE: (locationId: string) => `/appointments/locations/${locationId}/qr-code`,
      VERIFY: '/appointments/verify-qr',
    },
    ANALYTICS: '/appointments/analytics/wait-times',
    UPCOMING: (userId: string) => `/appointments/user/${userId}/upcoming`,
    TEST_CONTEXT: '/appointments/test/context',
    VIDEO_PROPOSE: '/appointments/video/propose',
    VIDEO_CONFIRM_SLOT: (id: string) => `/appointments/${id}/video/confirm-slot`,
    VIDEO_CONFIRM_FINAL_SLOT: (id: string) => `/appointments/${id}/video/confirm-final-slot`,
    NO_SHOW_CHECK: '/appointments/noshow/check',
    PATIENT_FOLLOW_UP_PLANS: (patientId: string) => `/appointments/patients/${patientId}/follow-up-plans`,
    FOLLOW_UP_PLAN_SCHEDULE: (id: string) => `/appointments/follow-up-plans/${id}/schedule`,
    FOLLOW_UP_PLAN_UPDATE: (id: string) => `/appointments/follow-up-plans/${id}`,
    FOLLOW_UP_PLAN_DELETE: (id: string) => `/appointments/follow-up-plans/${id}`,
    RECURRING_CREATE: '/appointments/recurring',
    RECURRING_GET: (id: string) => `/appointments/series/${id}`,
    RECURRING_UPDATE: (id: string) => `/appointments/series/${id}`,
    RECURRING_DELETE: (id: string) => `/appointments/series/${id}`,
    ANALYTICS_CHECK_IN_PATTERNS: '/appointments/analytics/check-in-patterns',
    ANALYTICS_NO_SHOW_CORRELATION: '/appointments/analytics/no-show-correlation',
  },
  
  // Queue Endpoints (Standalone queue management)
  QUEUE: {
    BASE: '/queue',
    GET: '/queue',
    // The signed-in patient's own queue entry for today (optionally `?appointmentId=`).
    ME: '/queue/me',
    DASHBOARD: '/queue/dashboard',
    FILTERS: '/queue/filters',
    GET_BY_TYPE: (queueType: string) => `/queue/${queueType}`,
    STATS: '/queue/stats',
    UPDATE_STATUS: (patientId: string) => `/queue/${patientId}/status`,
    CALL_NEXT: '/queue/call-next',
    ADD: '/queue/add',
    REMOVE: (queueId: string) => `/queue/${queueId}`,
    REORDER: '/queue/reorder',
    HISTORY: '/queue/history',
    ANALYTICS: '/queue/analytics',
    UPDATE_POSITION: (queueId: string) => `/queue/${queueId}/position`,
    // API_CONTRACT 4: keyed by the appointment id; body { priority: NORMAL | SENIOR | PREGNANT | EMERGENCY, reason? }
    PRIORITY: (appointmentId: string) => `/queue-ops/appointments/${appointmentId}/priority`,
    PAUSE: '/queue/pause',
    RESUME: '/queue/resume',
    CONFIG: '/queue/config',
    NOTIFICATIONS: {
      GET: '/queue/notifications',
      MARK_READ: (notificationId: string) => `/queue/notifications/${notificationId}/read`,
      SEND: '/queue/notifications',
    },
    WAIT_TIMES: '/queue/wait-times',
    ESTIMATE_WAIT_TIME: '/queue/estimate-wait-time',
    CAPACITY: '/queue/capacity',
    PERFORMANCE: '/queue/performance',
    EXPORT: '/queue/export',
    ALERTS: {
      GET: '/queue/alerts',
      CREATE: '/queue/alerts',
      UPDATE: (alertId: string) => `/queue/alerts/${alertId}`,
      DELETE: (alertId: string) => `/queue/alerts/${alertId}`,
    },
    TRANSFER: (entryId: string) => `/queue/${entryId}/transfer`,
  },
  
  // Pharmacy Endpoints
  PHARMACY: {
    BASE: '/pharmacy',
    PRESCRIPTIONS: {
      GET: (prescriptionId: string) => `/pharmacy/prescriptions/${prescriptionId}`,
      LIST: '/pharmacy/prescriptions',
      SUMMARY: '/pharmacy/prescriptions/summary',
      QUEUE: '/pharmacy/prescriptions/queue',
      GET_BY_PATIENT: (userId: string) => `/pharmacy/prescriptions/patient/${userId}`,
      CREATE: '/pharmacy/prescriptions',
      UPDATE_STATUS: (prescriptionId: string) => `/pharmacy/prescriptions/${prescriptionId}/status`,
      DISPENSE: (prescriptionId: string) => `/pharmacy/prescriptions/${prescriptionId}/dispense`,
      REVERSE_DISPENSE: (prescriptionId: string) =>
        `/pharmacy/prescriptions/${prescriptionId}/reverse-dispense`,
      PAYMENT_SUMMARY: (prescriptionId: string) =>
        `/pharmacy/prescriptions/${prescriptionId}/payment-summary`,
      PROCESS_PAYMENT: (prescriptionId: string) =>
        `/pharmacy/prescriptions/${prescriptionId}/process-payment`,
      RECORD_CASH_PAYMENT: (prescriptionId: string) =>
        `/pharmacy/prescriptions/${prescriptionId}/record-cash-payment`,
    },
    SUPPLIERS: '/pharmacy/suppliers',
    AUDIT_BATCHES: '/pharmacy/audit/batches',
    ALLERGY_SUMMARY: (patientId: string) => `/pharmacy/patients/${patientId}/allergy-summary`,
  },

  // Ayurveda Endpoints
  AYURVEDA: {
    BASE: '/ayurveda',
    PRAKRITI: {
      ASSESSMENTS: '/ayurveda/prakriti/assessments',
      CREATE: '/ayurveda/prakriti/assessments',
      GET_BY_ID: (id: string) => `/ayurveda/prakriti/assessments/${id}`,
      UPDATE: (id: string) => `/ayurveda/prakriti/assessments/${id}`,
      GET_BY_PATIENT: (patientId: string) => `/ayurveda/prakriti/assessments?patientId=${patientId}`,
    },
    NADI: {
      BASE: '/ayurveda/nadi-pariksha',
      CREATE: '/ayurveda/nadi-pariksha',
      GET_BY_PATIENT: (patientId: string) => `/ayurveda/nadi-pariksha?patientId=${patientId}`,
    },
    // Diagnoses: create and read by id only (per patient they come with TIMELINE).
    DIAGNOSIS: {
      CREATE: '/ayurveda/diagnoses',
      GET_BY_ID: (id: string) => `/ayurveda/diagnoses/${id}`,
    },
    SAMPRAPTI: {
      CREATE: (diagnosisId: string) => `/ayurveda/samprapti/${diagnosisId}/stage`,
      GET_BY_DIAGNOSIS: (diagnosisId: string) => `/ayurveda/samprapti/${diagnosisId}/stages`,
    },
    DOSHA: {
      BASE: '/ayurveda/dosha-imbalance',
      CREATE: '/ayurveda/dosha-imbalance',
      GET_BY_PATIENT: (patientId: string) => `/ayurveda/dosha-imbalance?patientId=${patientId}`,
    },
    TIMELINE: (patientId: string) => `/ayurveda/patients/${patientId}/timeline`,
  },

  // Diet Endpoints
  DIET: {
    BASE: '/diet',
    PLANS: {
      GENERATE: '/diet/plans/generate',
      LIST: '/diet/plans',
      GET_BY_ID: (id: string) => `/diet/plans/${id}`,
      UPDATE: (id: string) => `/diet/plans/${id}`,
      GET_BY_PATIENT: (patientId: string) => `/diet/plans?patientId=${patientId}`,
    },
    FOODS: {
      LIST: '/diet/foods',
      CREATE: '/diet/foods',
      // No search route: GET /diet/foods filters by ?category= and ?tag= only.
    },
    COMPATIBILITY_CHECK: '/diet/compatibility/check',
  },

  // IPD Endpoints
  IPD: {
    ADMISSIONS: {
      BASE: '/ipd/admissions',
      CREATE: '/ipd/admissions',
      LIST: '/ipd/admissions',
      GET_BY_ID: (id: string) => `/ipd/admissions/${id}`,
      TRANSFER_BED: (id: string) => `/ipd/admissions/${id}/transfer-bed`,
      DISCHARGE: (id: string) => `/ipd/admissions/${id}/discharge`,
      DISCHARGE_SUMMARY: (id: string) => `/ipd/admissions/${id}/discharge-summary`,
      ACTIVE: '/ipd/admissions/active',
    },
    BEDS: {
      LIST: '/ipd/beds',
      GET_BY_ID: (id: string) => `/ipd/beds/${id}`,
      UPDATE_STATUS: (id: string) => `/ipd/beds/${id}/status`,
      CREATE: '/ipd/beds',
      UPDATE: (id: string) => `/ipd/beds/${id}`,
      OCCUPANCY_STATS: '/ipd/occupancy-stats',
    },
    WARDS: {
      LIST: '/ipd/wards',
      CREATE: '/ipd/wards',
      UPDATE: (id: string) => `/ipd/wards/${id}`,
      STATISTICS: '/ipd/ward-statistics',
    },
  },
  
  // Patients Endpoints
  /** Staff patient list: search, filters and paging that run on the server (page sizes 10/50/200/500). */
  PATIENT_DIRECTORY: {
    BASE: '/patient-directory',
    FACETS: '/patient-directory/facets',
  },
  PATIENTS: {
    BASE: '/patients',
    GET_ALL: '/patients',
    GET_CLINIC_PATIENTS: (clinicId: string) => `/clinics/${clinicId}/patients`,
    // GET /patients/:id — `:id` is the patient's USER id (User.id), never the Patient-record id.
    // The backend has no /clinics/:clinicId/patients/:patientId route; clinic scope comes from the
    // X-Clinic-ID header, so the first argument is kept for callers only.
    GET_BY_ID: (_clinicId: string, patientUserId: string) => `/patients/${patientUserId}`,
    CREATE: '/patients',
    // PUT / DELETE /patients/:id are keyed on the patient's USER id too.
    UPDATE: (patientId: string) => `/patients/${patientId}`,
    DELETE: (patientId: string) => `/patients/${patientId}`,
    // No backend routes exist for a patient's appointments (use GET /appointments), medical history,
    // vitals and lab results (use EHR.* — keyed on the user id), timeline, stats, search
    // (use GET /patients?search=), export or care plan, so there are no entries for them here.
    /** Composed single-round-trip summary for the patient dashboard.
     *  Replaces 5+ separate calls (appointments, vitals, prescriptions,
     *  comprehensive EHR, invoices, payments) on `/patient/dashboard`. */
    DASHBOARD_SUMMARY: '/patients/me/dashboard-summary',
    // Files on a patient's own record: GET lists them, POST uploads one (`:id` = patient or user id).
    DOCUMENTS: (patientId: string) => `/patients/${encodeURIComponent(patientId)}/documents`,
  },
  
  // Doctors Endpoints
  // `:id` is the doctor's USER id. Dead routes (DELETE, STATS, APPOINTMENTS, SEARCH, PERFORMANCE,
  // PROFILE, EARNINGS, EXPORT, SPECIALIZATIONS) were removed; earnings live under ANALYTICS.
  DOCTORS: {
    BASE: '/doctors',
    GET_ALL: '/doctors',
    GET_CLINIC_DOCTORS: (clinicId: string) => `/clinics/${clinicId}/doctors`,
    GET_BY_ID: (doctorId: string) => `/doctors/${doctorId}`,
    CREATE: '/doctors',
    UPDATE: (doctorId: string) => `/doctors/${doctorId}`,
    // No schedule routes: the weekly schedule is `workingHours` on GET / PATCH /doctors/:id.
    AVAILABILITY: {
      GET: (doctorId: string) => `/appointments/doctor/${doctorId}/availability`,
    },
    /** Per-day OPD-window overrides (L1): create-or-replace one dated override for a doctor
     * day (`[]` = closed). The URL doctor-id accepts the Doctor entity id or the doctor's
     * User id — the backend resolves both. */
    DAY_AVAILABILITY: (doctorId: string) => `/doctors/${encodeURIComponent(doctorId)}/day-availability`,
    PATIENTS: (clinicId: string, doctorId: string) => `/clinics/${clinicId}/doctors/${doctorId}/patients`,
    REVIEWS: {
      GET: (doctorId: string) => `/doctors/${doctorId}/reviews`,
      CREATE: (doctorId: string) => `/doctors/${doctorId}/reviews`,
    },
  },

  // Staff Endpoints
  STAFF: {
    BASE: '/staff',
    GET_ALL: '/staff',
    GET_BY_ID: (id: string) => `/staff/${id}`,
    CREATE: '/staff',
    UPDATE: (id: string) => `/staff/${id}`,
    DELETE: (id: string) => `/staff/${id}`,
  },

  // Profile Completion Endpoints (accessible to all authenticated users including PATIENT)
  PROFILE_COMPLETION: {
    COMPLETE: '/profile/completion/complete',
    UPDATE: '/profile/completion/update',
  },

  // Users Endpoints (Updated to /users for naming consistency)
  USERS: {
    BASE: '/user',
    PROFILE: '/user/profile',
    // Self-service soft delete of the signed-in user's own account.
    DEACTIVATE_ME: '/user/me/deactivate',
    GET_BY_ID: (id: string) => `/user/${id}`,
    UPDATE: (id: string) => `/user/${id}`,
    DELETE: (id: string) => `/user/${id}`,
    GET_ALL: '/user/all',
    CREATE: '/user',
    GET_BY_ROLE: {
      PATIENT: '/user/role/patient',
      DOCTORS: '/user/role/doctors',
      RECEPTIONISTS: '/user/role/receptionists',
      CLINIC_ADMINS: '/user/role/clinic-admins',
    },
    GET_BY_CLINIC: (clinicId: string) => `/clinics/${clinicId}/staff`,
    UPDATE_ROLE: (id: string) => `/user/${id}/role`,
    CHANGE_LOCATION: (id: string) => `/user/${id}/change-location`,
    SEARCH: '/user/search',
    STATS: '/user/stats',
    // Backend: GET /user/:id/activity (there is no /activity-logs route).
    ACTIVITY_LOGS: (id: string) => `/user/${id}/activity`,
    // No bulk-update, export, admin change-password, toggle-verification or /user/sessions routes:
    // sessions are AUTH.SESSIONS (GET /auth/sessions) + POST /auth/logout { sessionId }.
  },
  
  // Health Check Endpoints (Public, no /api/v1 prefix)
  HEALTH: {
    BASE: '/health',
    DETAILED: '/health?detailed=true',
    STATUS: '/health',
    READY: '/health',
    LIVE: '/health',
  },
  
  // Billing Endpoints
  BILLING: {
    PLANS: {
      BASE: '/billing/plans',
      GET_ALL: '/billing/plans',
      GET_BY_ID: (id: string) => `/billing/plans/${id}`,
      CREATE: '/billing/plans',
      UPDATE: (id: string) => `/billing/plans/${id}`,
      DELETE: (id: string) => `/billing/plans/${id}`,
    },
    SUBSCRIPTIONS: {
      BASE: '/billing/subscriptions',
      CREATE: '/billing/subscriptions',
      GET_BY_ID: (id: string) => `/billing/subscriptions/${id}`,
      GET_USER_SUBSCRIPTIONS: (userId: string) => `/billing/subscriptions/user/${userId}`,
      GET_CLINIC_SUBSCRIPTIONS: '/billing/subscriptions/clinic',
      GET_ACTIVE: (userId: string) => `/billing/subscriptions/user/${userId}/active`,
      UPDATE: (id: string) => `/billing/subscriptions/${id}`,
      CANCEL: (id: string) => `/billing/subscriptions/${id}/cancel`,
      RENEW: (id: string) => `/billing/subscriptions/${id}/renew`,
      USAGE_STATS: (id: string) => `/billing/subscriptions/${id}/usage-stats`,
      RESET_QUOTA: (id: string) => `/billing/subscriptions/${id}/reset-quota`,
      CHECK_COVERAGE: (id: string) => `/billing/subscriptions/${id}/coverage`,
      BOOK_APPOINTMENT: (subscriptionId: string, appointmentId: string) => 
        `/billing/subscriptions/${subscriptionId}/book-appointment/${appointmentId}`,
      BOOK_INPERSON: (subscriptionId: string) =>
        `/billing/subscriptions/${subscriptionId}/book-inperson`,
      PROCESS_PAYMENT: (id: string) => `/billing/subscriptions/${id}/process-payment`,
      /** Staff: the plan bill to collect cash / UPI-at-desk against (no gateway order). */
      DESK_INVOICE: (id: string) => `/billing/subscriptions/${id}/desk-invoice`,
    },
    INVOICES: {
      BASE: '/billing/invoices',
      CREATE: '/billing/invoices',
      GET_BY_ID: (id: string) => `/billing/invoices/${id}`,
      GET_USER_INVOICES: (userId: string) => `/billing/invoices/user/${userId}`,
      GET_CLINIC_INVOICES: '/billing/invoices/clinic',
      UPDATE: (id: string) => `/billing/invoices/${id}`,
      PROCESS_PAYMENT: (id: string) => `/billing/invoices/${id}/process-payment`,
      MARK_PAID: (id: string) => `/billing/invoices/${id}/mark-paid`,
      GENERATE_PDF: (id: string) => `/billing/invoices/${id}/generate-pdf`,
      SEND_WHATSAPP: (id: string) => `/billing/invoices/${id}/send-whatsapp`,
      // Next.js proxy route (src/app/api/billing/invoices/[id]/download) — keyed by invoice id.
      DOWNLOAD: (id: string) => `/api/billing/invoices/${id}/download`,
      // Backend route behind that proxy, for calls made through the API client (returns the PDF).
      DOWNLOAD_PDF: (id: string) => `/billing/invoices/${id}/download`,
      // Offline collection at the desk (cash / UPI / card): creates a COMPLETED payment.
      RECORD_PAYMENT: (id: string) => `/billing/invoices/${id}/record-payment`,
    },
    // Per-patient Bill History (consultation + pharmacy + other invoices and their payments)
    PATIENT_BILLS: (patientId: string) => `/billing/patients/${patientId}/bills`,
    // Consultation fee invoice for an OPD visit (idempotent per visit)
    VISIT_CONSULTATION_INVOICE: (visitId: string) => `/billing/visits/${visitId}/consultation-invoice`,
    PAYMENTS: {
      BASE: '/billing/payments',
      CREATE: '/billing/payments',
      GET_BY_ID: (id: string) => `/billing/payments/${id}`,
      GET_USER_PAYMENTS: (userId: string) => `/billing/payments/user/${userId}`,
      GET_CLINIC_PAYMENTS: '/billing/payments/clinic',
      GET_LEDGER: '/billing/payments/ledger',
      UPDATE: (id: string) => `/billing/payments/${id}`,
      // Backend PaymentController: POST /payments/callback
      CALLBACK: '/payments/callback',
      PAYMENT_CALLBACK: '/payments/callback',
      REFUND: (id: string) => `/billing/payments/${id}/refund`,
      RECONCILE: (id: string) => `/billing/payments/${id}/reconcile`,
    },
    APPOINTMENT_PAYMENTS: {
      PROCESS_PAYMENT: (id: string) => `/billing/appointments/${id}/process-payment`,
      PAYOUT_STATUS: (id: string) => `/billing/appointments/${id}/payout-status`,
      RELEASE_PAYOUT: (id: string) => `/billing/appointments/${id}/release-payout`,
      MANUAL_RECONCILE: (id: string) => `/billing/appointments/${id}/manual-reconcile`,
    },
    ANALYTICS: {
      REVENUE: '/billing/analytics/revenue',
      SUBSCRIPTIONS: '/billing/analytics/subscriptions',
    },
  },
  
  // OPD registration / per-visit case-sheet
  PATIENT_VISITS: {
    CREATE: '/patient-visits',
    GET: (visitId: string) => `/patient-visits/${visitId}`,
    UPDATE: (visitId: string) => `/patient-visits/${visitId}`,
    LIST_BY_PATIENT: (patientId: string) => `/patient-visits/patient/${patientId}`,
    CASE_SHEET: (visitId: string) => `/patient-visits/${visitId}/case-sheet`,
    VITALS_EXAMINATION: (visitId: string) => `/patient-visits/${visitId}/vitals-examination`,
    CLASSICAL_EXAMS: (visitId: string) => `/patient-visits/${visitId}/classical-exams`,
    // Therapy / Panchakarma (visit_therapy_plans / visit_therapy_sessions)
    THERAPY_PLANS: (visitId: string) => `/patient-visits/${visitId}/therapy-plans`,
    THERAPY_PLAN: (planId: string) => `/patient-visits/therapy-plans/${planId}`,
    THERAPY_SESSIONS: (planId: string) => `/patient-visits/therapy-plans/${planId}/sessions`,
    THERAPY_SESSION: (sessionId: string) => `/patient-visits/therapy-sessions/${sessionId}`,
    THERAPY_PROGRESS: (patientId: string) => `/patient-visits/patient/${patientId}/therapy-progress`,
    THERAPY_MY_SESSIONS: '/patient-visits/therapy/my-sessions',
    THERAPISTS: '/patient-visits/therapists',
    // Diet chart (Take / Avoid / Occasional, en/gu/hi/mr)
    DIET_CHART: (visitId: string) => `/patient-visits/${visitId}/diet-chart`,
    DIET_CHART_FOODS: '/patient-visits/diet-chart-foods',
    DIET_CHART_FOOD: (foodId: string) => `/patient-visits/diet-chart-foods/${foodId}`,
  },

  // Investigations & Documents (patient_documents; private storage)
  PATIENT_DOCUMENTS: {
    UPLOAD: (category: 'investigations' | 'documents') => `/patient-documents/${category}`,
    LIST_BY_PATIENT: (patientId: string) => `/patient-documents/patient/${patientId}`,
    LIST_BY_VISIT: (visitId: string) => `/patient-documents/visit/${visitId}`,
    URL: (documentId: string) => `/patient-documents/${documentId}/url`,
    CONTENT: (documentId: string) => `/patient-documents/${documentId}/content`,
    UPDATE: (documentId: string) => `/patient-documents/${documentId}`,
    DELETE: (documentId: string) => `/patient-documents/${documentId}`,
  },

  // Health Library (wellness articles and videos written by the clinic)
  HEALTH_LIBRARY: {
    BASE: '/health-library',
    GET_BY_ID: (id: string) => `/health-library/${encodeURIComponent(id)}`,
    CATEGORIES: '/health-library/categories',
    CATEGORY: (id: string) => `/health-library/categories/${encodeURIComponent(id)}`,
    TRANSLATIONS: (id: string) => `/health-library/${encodeURIComponent(id)}/translations`,
    TRANSLATION: (id: string, language: string) =>
      `/health-library/${encodeURIComponent(id)}/translations/${encodeURIComponent(language)}`,
    REFRESH_TRANSLATIONS: (id: string) => `/health-library/${encodeURIComponent(id)}/translations/refresh`,
  },

  // Family members (dependents under a head-of-family patient)
  FAMILY_MEMBERS: {
    CREATE: '/family-members',
    // Patient self-service: the head of the family is the signed-in patient.
    ME: '/family-members/me',
    ME_BY_ID: (id: string) => `/family-members/me/${encodeURIComponent(id)}`,
    LIST_BY_PATIENT: (patientId: string) => `/family-members/patient/${patientId}`,
    UPDATE: (id: string) => `/family-members/${id}`,
    DELETE: (id: string) => `/family-members/${id}`,
  },

  // EHR Endpoints
  EHR: {
    BASE: '/ehr',
    COMPREHENSIVE: (userId: string) => `/ehr/comprehensive/${userId}`,
    MEDICAL_HISTORY: {
      CREATE: '/ehr/medical-history',
      GET_BY_USER: (userId: string) => `/ehr/medical-history/${userId}`,
      UPDATE: (id: string) => `/ehr/medical-history/${id}`,
      DELETE: (id: string) => `/ehr/medical-history/${id}`,
    },
    FAMILY_HISTORY: {
      CREATE: '/ehr/family-history',
      GET_BY_USER: (userId: string) => `/ehr/family-history/${userId}`,
      UPDATE: (id: string) => `/ehr/family-history/${id}`,
      DELETE: (id: string) => `/ehr/family-history/${id}`,
    },
    LAB_REPORTS: {
      CREATE: '/ehr/lab-reports',
      GET_BY_USER: (userId: string) => `/ehr/lab-reports/${userId}`,
      UPDATE: (id: string) => `/ehr/lab-reports/${id}`,
      DELETE: (id: string) => `/ehr/lab-reports/${id}`,
    },
    RADIOLOGY_REPORTS: {
      CREATE: '/ehr/radiology-reports',
      GET_BY_USER: (userId: string) => `/ehr/radiology-reports/${userId}`,
      UPDATE: (id: string) => `/ehr/radiology-reports/${id}`,
      DELETE: (id: string) => `/ehr/radiology-reports/${id}`,
    },
    SURGICAL_RECORDS: {
      CREATE: '/ehr/surgical-records',
      GET_BY_USER: (userId: string) => `/ehr/surgical-records/${userId}`,
      UPDATE: (id: string) => `/ehr/surgical-records/${id}`,
      DELETE: (id: string) => `/ehr/surgical-records/${id}`,
    },
    VITALS: {
      CREATE: '/ehr/vitals',
      GET_BY_USER: (userId: string, type?: string) => 
        `/ehr/vitals/${userId}${type ? `?type=${type}` : ''}`,
      UPDATE: (id: string) => `/ehr/vitals/${id}`,
      DELETE: (id: string) => `/ehr/vitals/${id}`,
    },
    ALLERGIES: {
      CREATE: '/ehr/allergies',
      GET_BY_USER: (userId: string) => `/ehr/allergies/${userId}`,
      UPDATE: (id: string) => `/ehr/allergies/${id}`,
      DELETE: (id: string) => `/ehr/allergies/${id}`,
    },
    MEDICATIONS: {
      CREATE: '/ehr/medications',
      GET_BY_USER: (userId: string, activeOnly?: boolean) => 
        `/ehr/medications/${userId}${activeOnly !== undefined ? `?activeOnly=${activeOnly}` : ''}`,
      UPDATE: (id: string) => `/ehr/medications/${id}`,
      DELETE: (id: string) => `/ehr/medications/${id}`,
    },
    IMMUNIZATIONS: {
      CREATE: '/ehr/immunizations',
      GET_BY_USER: (userId: string) => `/ehr/immunizations/${userId}`,
      UPDATE: (id: string) => `/ehr/immunizations/${id}`,
      DELETE: (id: string) => `/ehr/immunizations/${id}`,
    },
    /** A prescription written as an EHR record (diagnosis, advice, free-text medicines). */
    PRESCRIPTIONS: {
      CREATE: '/ehr/prescriptions',
    },
    ANALYTICS: {
      HEALTH_TRENDS: (userId: string, vitalType: string, startDate?: string, endDate?: string) => {
        const params = new URLSearchParams();
        params.append('vitalType', vitalType);
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        return `/ehr/analytics/health-trends/${userId}?${params.toString()}`;
      },
      MEDICATION_ADHERENCE: (userId: string) => `/ehr/analytics/medication-adherence/${userId}`,
    },
  },
  
  // Video Consultation Endpoints
  VIDEO: {
    BASE: '/video',
    TOKEN: '/video/token',
    CONSULTATION: {
      START: '/video/consultation/start',
      END: '/video/consultation/end',
      STATUS: (appointmentId: string) => `/video/consultation/${appointmentId}/status`,
      REPORT: (appointmentId: string) => `/video/consultation/${appointmentId}/report`,
      SHARE_IMAGE: (appointmentId: string) => `/video/consultation/${appointmentId}/share-image`,
      // Post-call: the visit summary and the patient's star rating.
      SUMMARY: (appointmentId: string) => `/video/consultation/${encodeURIComponent(appointmentId)}/summary`,
      RATE: (appointmentId: string) => `/video/consultation/${encodeURIComponent(appointmentId)}/rate`,
    },
    HISTORY: '/video/history',
    PARTICIPANTS: {
      // POST body: { appointmentId, connectionId, action: 'kick' | 'mute' | 'unmute' | 'forceUnpublish' }
      MANAGE: '/video/participant/manage',
      GET: (appointmentId: string) => `/video/participants/${appointmentId}`,
    },
    ANALYTICS: (appointmentId: string) => `/video/analytics/${appointmentId}`,
    HEALTH: '/health',
    // Phase 1 & 2 Features - Backend uses consultationId
    CHAT: {
      SEND: '/video/chat/send',
      GET: (consultationId: string) => `/video/chat/${consultationId}/history`,
      TYPING: '/video/chat/typing',
    },
    WAITING_ROOM: {
      JOIN: '/video/waiting-room/join',
      LEAVE: '/video/waiting-room/leave',
      GET_QUEUE: (consultationId: string) => `/video/waiting-room/${consultationId}/queue`,
      ADMIT: '/video/waiting-room/admit',
    },
    NOTES: {
      CREATE: '/video/notes',
      UPDATE: (noteId: string) => `/video/notes/${noteId}`,
      GET: (consultationId: string) => `/video/notes/${consultationId}`,
      // No DELETE route: a consultation note can be created, updated (PATCH) and saved to the EHR only.
      SAVE_TO_EHR: (noteId: string) => `/video/notes/${noteId}/save-to-ehr`,
    },
    VIRTUAL_BACKGROUND: {
      GET: (consultationId: string) => `/video/virtual-background/${consultationId}`,
      UPDATE: '/video/virtual-background',
      PRESETS: '/video/virtual-background/presets',
    },
    QUALITY: {
      UPDATE: '/video/quality/update',
      GET: (consultationId: string, userId: string) => `/video/quality/${consultationId}/${userId}`,
    },
    ANNOTATION: {
      CREATE: '/video/annotations',
      GET: (consultationId: string) => `/video/annotations/${consultationId}`,
      DELETE: (annotationId: string) => `/video/annotations/${annotationId}`,
    },
    TRANSCRIPTION: {
      CREATE: '/video/transcription',
      GET: (consultationId: string) => `/video/transcription/${consultationId}`,
      SEARCH: (consultationId: string) => `/video/transcription/${consultationId}/search`,
      SAVE_TO_EHR: (consultationId: string) => `/video/transcription/${consultationId}/save-to-ehr`,
    },
    // Super Admin monitoring & control
    ADMIN: {
      LIST_SESSIONS: '/video/admin/sessions',
      TERMINATE_SESSION: (sessionId: string) => `/video/admin/sessions/${sessionId}/terminate`,
      GET_PROVIDER_SETTINGS: '/video/admin/provider-settings',
      UPDATE_PROVIDER_SETTINGS: '/video/admin/provider-settings',
    },
  },
  
  // Communication Endpoints
  COMMUNICATION: {
    BASE: '/communication',
    /** The notification inbox (header bell and notifications pages); chat has its own CHAT.HISTORY. */
    INBOX: {
      LIST: (userId: string) => `/communication/history/${userId}`,
      MARK_READ: (notificationId: string) => `/communication/history/${notificationId}/read`,
      MARK_ALL_READ: '/communication/history/mark-all-read',
      DELETE: (notificationId: string) => `/communication/${notificationId}`,
    },
    SEND: '/communication/send',
    APPOINTMENT_REMINDER: '/communication/appointment/reminder',
    PUSH: {
      SEND: '/communication/push',
      SEND_MULTIPLE: '/communication/push/multiple',
      SEND_TOPIC: '/communication/push/topic',
      SUBSCRIBE: '/communication/push/subscribe',
      UNSUBSCRIBE: '/communication/push/unsubscribe',
      REGISTER_DEVICE_TOKEN: '/communication/push/device-token',
    },
    EMAIL: {
      SEND: '/communication/email',
    },
    // In-app notification inbox (Notification rows), not chat messages.
    NOTIFICATIONS: {
      HISTORY: (userId: string) => `/communication/history/${userId}`,                    // GET ?type&isRead&limit&offset
      UNREAD_COUNT: (userId: string) => `/communication/history/${userId}/unread-count`, // GET
      MARK_READ: (notificationId: string) => `/communication/history/${notificationId}/read`, // PATCH, no body
      MARK_ALL_READ: '/communication/history/mark-all-read',                                // PATCH ?userId=
      DELETE: (notificationId: string) => `/communication/${notificationId}`,              // DELETE
    },
    CHAT: {
      BACKUP: '/communication/chat/backup',
      HISTORY: (userId: string) => `/communication/chat/history/${userId}`,
      STATS: '/communication/chat/stats',
    },
    STATS: '/communication/stats',
    ANALYTICS: '/communication/analytics',
    HEALTH: '/communication/health',
    TEST: '/communication/test',
  },
  
  // Notification Preferences Endpoints
  NOTIFICATION_PREFERENCES: {
    BASE: '/notification-preferences',
    GET_MY: '/notification-preferences/me',
    GET_BY_USER: (userId: string) => `/notification-preferences/${userId}`, // GET, SUPER_ADMIN / CLINIC_ADMIN only
    CREATE: '/notification-preferences',
    UPDATE_MY: '/notification-preferences/me',                              // PUT (own preferences)
    UPDATE: (userId: string) => `/notification-preferences/${userId}`,      // PUT, SUPER_ADMIN / CLINIC_ADMIN only
    DELETE_MY: '/notification-preferences/me',                              // DELETE (own preferences)
    DELETE: (userId: string) => `/notification-preferences/${userId}`,      // DELETE, SUPER_ADMIN / CLINIC_ADMIN only
  },
  
  // Email Unsubscribe Endpoints (Backend-only - no frontend integration needed)
  // Backend handles unsubscribe directly via /api/v1/email/unsubscribe?token=...
  // Frontend integration not required - backend returns JSON response
  // EMAIL_UNSUBSCRIBE: {
  //   BASE: '/email/unsubscribe',
  //   UNSUBSCRIBE: (token: string) => `/email/unsubscribe/${token}`,
  //   VERIFY: (token: string) => `/email/unsubscribe/verify/${token}`,
  //   PROCESS: (token: string) => `/email/unsubscribe/${token}`,
  // },
  
  // EHR Clinic Endpoints (Clinic-wide EHR features)
  EHR_CLINIC: {
    BASE: '/ehr/clinic',
    COMPREHENSIVE: (userId: string) => `/ehr/clinic/comprehensive/${userId}`,
    PATIENT_RECORDS: (clinicId: string) => `/ehr/clinic/${clinicId}/patients/records`,
    ANALYTICS: (clinicId: string) => `/ehr/clinic/${clinicId}/analytics`,
    PATIENT_SUMMARY: (clinicId: string) => `/ehr/clinic/${clinicId}/patients/summary`,
    SEARCH: (clinicId: string) => `/ehr/clinic/${clinicId}/search`,
    CRITICAL_ALERTS: (clinicId: string) => `/ehr/clinic/${clinicId}/alerts/critical`,
    /** Paginated appointments of one patient (clinical staff). Query: page, limit, status. */
    PATIENT_APPOINTMENTS: (patientId: string) => `/ehr/clinic/patients/${patientId}/appointments`,
    /** Care plan of one patient: GET (staff and the patient themselves), PUT (doctors and admins). */
    PATIENT_CARE_PLAN: (patientId: string) => `/ehr/clinic/patients/${patientId}/care-plan`,
  },
  
  // Plugin Endpoints (Optional - Admin-only tool for plugin monitoring/management)
  // Note: Plugins are automatically used by the appointment system - these endpoints
  // are only for admin monitoring, configuration, and manual execution.
  // Frontend integration is optional since plugins work automatically.
  // PLUGINS: {
  //   BASE: '/api/appointments/plugins',
  //   INFO: '/api/appointments/plugins/info',
  //   BY_DOMAIN: (domain: string) => `/api/appointments/plugins/domain/${domain}`,
  //   DOMAIN_FEATURES: (domain: string) => `/api/appointments/plugins/domain/${domain}/features`,
  //   EXECUTE: '/api/appointments/plugins/execute',
  //   EXECUTE_BATCH: '/api/appointments/plugins/execute-batch',
  //   HEALTH: '/api/appointments/plugins/health',
  //   HEALTH_METRICS: '/api/appointments/plugins/health/metrics',
  //   HEALTH_DOMAIN: (domain: string) => `/api/appointments/plugins/health/domain/${domain}`,
  //   HEALTH_ALERTS: '/api/appointments/plugins/health/alerts',
  //   CONFIG: '/api/appointments/plugins/config',
  //   CONFIG_BY_NAME: (pluginName: string) => `/api/appointments/plugins/config/${pluginName}`,
  //   UPDATE_CONFIG: (pluginName: string) => `/api/appointments/plugins/config/${pluginName}`,
  // },
  
  // Medical Records Endpoints
  // Served by the EHR controller (@Controller('ehr')), so every path is /ehr-scoped.
  // `patientId` is the Patient-RECORD id (HealthRecord.patientId), not the user id.
  // UPDATE is PUT. The backend has no template routes.
  MEDICAL_RECORDS: {
    BASE: '/ehr/medical-records',
    GET_BY_PATIENT: (patientId: string) => `/ehr/medical-records/patient/${patientId}`,
    CREATE: '/ehr/medical-records',
    UPDATE: (recordId: string) => `/ehr/medical-records/${recordId}`,
    DELETE: (recordId: string) => `/ehr/medical-records/${recordId}`,
    GET_BY_ID: (recordId: string) => `/ehr/medical-records/${recordId}`,
    UPLOAD: (recordId: string) => `/ehr/medical-records/${recordId}/upload`,
  },
  
  // Prescriptions Endpoints (align with pharmacy backend)
  // GET_BY_PATIENT takes the patient's USER id. UPDATE is PATCH, PHARMACIST only, body
  // `{ status: 'FILLED' | 'CANCELLED', notes? }`. There is no edit, delete or PDF route.
  PRESCRIPTIONS: {
    BASE: '/pharmacy/prescriptions',
    GET_BY_PATIENT: (patientUserId: string) => `/pharmacy/prescriptions/patient/${patientUserId}`,
    CREATE: '/pharmacy/prescriptions',
    UPDATE: (prescriptionId: string) => `/pharmacy/prescriptions/${prescriptionId}/status`,
    GET_BY_ID: (prescriptionId: string) => `/pharmacy/prescriptions/${prescriptionId}`,
  },
  
  // No MEDICINES block: the backend has no /medicines routes (the catalogue is PHARMACY.* / /pharmacy/inventory).
  
  // Analytics Endpoints
  ANALYTICS: {
    BASE: '/analytics',
    DASHBOARD: '/analytics/dashboard',
    /** The signed-in doctor's own earnings. Query: from, to (IST days). Doctors only. */
    DOCTOR_MY_EARNINGS: '/analytics/doctor/me/earnings',
    /** Gross, doctor share and convenience fee per doctor. Query: from, to. SUPER_ADMIN and CLINIC_ADMIN only. */
    EARNINGS_SPLIT: '/analytics/earnings/split',
    APPOINTMENTS: '/analytics/appointments',
    PATIENTS: '/analytics/patients',
    REVENUE: '/analytics/revenue',
    CLINICS_PERFORMANCE: '/analytics/clinics/performance',
    SERVICES_UTILIZATION: '/analytics/services/utilization',
    WAIT_TIMES: '/analytics/wait-times',
    SATISFACTION: '/analytics/satisfaction',
    QUEUE: '/analytics/queue',
    EXPORT: '/analytics/export',
  },
  
  // No REPORTS block: the backend has no /reports/* routes (reports are built from ANALYTICS.*).

  
  // Clinic Communication Endpoints
  CLINIC_COMMUNICATION: {
    GET: (clinicId: string) => `/clinics/${clinicId}/communication/config`,
    UPDATE: (clinicId: string) => `/clinics/${clinicId}/communication/config`,
    UPDATE_SES: (clinicId: string) => `/clinics/${clinicId}/communication/ses`,
    TEST_EMAIL: (clinicId: string) => `/clinics/${clinicId}/communication/test-email`,
    TEST_WHATSAPP: (clinicId: string) => `/clinics/${clinicId}/communication/test-whatsapp`,
    TEST_SMS: (clinicId: string) => `/clinics/${clinicId}/communication/test-sms`,
  },

  // ==========================================================================
  // TestByDoctor build: one group per backend area, paths per API_CONTRACT.md.
  // Routes the backend does not serve yet are listed in src/lib/config/pendingEndpoints.md.
  // ==========================================================================

  // Prescription drafts (AsPrescribe, AsDrafts, DocDraftReview). API_CONTRACT section 5. A draft is created with PHARMACY.PRESCRIPTIONS.CREATE by the assistant (stored as DRAFT).
  RX_DRAFTS: {
    LIST: '/rx-drafts',                                          // ?status=DRAFT|RETURNED|APPROVED (&days=30 for APPROVED)
    GET: (id: string) => `/rx-drafts/${id}`,
    UPDATE: (id: string) => `/pharmacy/prescriptions/${id}`,     // PATCH items / notes / diagnosis
    APPROVE: (id: string) => `/rx-drafts/${id}/approve`,         // DOCTOR
    RETURN: (id: string) => `/rx-drafts/${id}/return`,           // DOCTOR, body { note }
    RESUBMIT: (id: string) => `/rx-drafts/${id}/resubmit`,       // ASSISTANT_DOCTOR, RETURNED -> DRAFT, body { note? }
    DISCARD: (id: string) => `/rx-drafts/${id}/discard`,
  },

  // Direct dispensing from clinic stock (API_CONTRACT §6).
  DIRECT_DISPENSE: {
    STOCK: '/direct-dispense/stock',                            // ?q&status=IN_STOCK|LOW|OUT&limit (no price for DOCTOR / ASSISTANT_DOCTOR)
    LIST: '/direct-dispense',                                   // ?status&patientId&mine=true&limit
    CREATE: '/direct-dispense',                                 // POST { patientId? | walkInName?+walkInPhone?, prescriptionId?, locationId?, note?, items }
    GET: (id: string) => `/direct-dispense/${id}`,
    UNDO: (id: string) => `/direct-dispense/${id}/undo`,        // dispenser, inside the 10 min undo window
    REVERSE: (id: string) => `/direct-dispense/${id}/reverse`,  // CLINIC_ADMIN, PHARMACIST { reason }
  },

  // Doctor favourites, investigations and staff leave (API_CONTRACT sections 2, 13, 14)
  DOCTOR_FAVOURITES: {
    LIST: '/doctor-favourites',                                 // ?kind=MEDICINE|RX_TEMPLATE|DIAGNOSIS|INVESTIGATION|PATIENT|OTHER
    UPSERT: '/doctor-favourites',                               // PUT { kind, itemKey, label, payload?, sortOrder? }
    BULK: '/doctor-favourites/bulk',                            // PUT { items } one-off import of the old localStorage list
    DELETE: (id: string) => `/doctor-favourites/${id}`,
  },
  INVESTIGATIONS: {
    LIST: '/investigations',                                    // ?patientId&status
    CREATE: '/investigations',                                  // POST { patientId, appointmentId?, visitId?, tests, urgency?, labDestination?, notes? }
    STATUS: (id: string) => `/investigations/${id}/status`,     // PATCH { status }
  },
  LEAVE_REQUESTS: {
    CREATE: '/leave-requests',
    MINE: '/leave-requests/mine',
    CANCEL: (id: string) => `/leave-requests/${id}/cancel`,
    LIST: '/leave-requests',                                    // CLINIC_ADMIN ?status&from&to&userId
    IMPACT: (id: string) => `/leave-requests/${id}/impact`,     // "N booked patients will be notified"
    APPROVE: (id: string) => `/leave-requests/${id}/approve`,   // { note?, notifyPatients? }
    DECLINE: (id: string) => `/leave-requests/${id}/decline`,   // { note? }
  },

  // Pharmacy additions (CaInventory, CaPurchaseOrder, PhExpiry, PhInventoryAlertSettings, PhHandover).
  // Paths per API_CONTRACT sections 8 and 12. Pharmacy billing reuses BILLING.* (the API scopes the
  // clinic invoice / payment lists to pharmacy rows for PHARMACIST).
  PHARMACY_EXT: {
    EXPIRING: '/pharmacy/inventory/expiring-soon',
    BATCH_AUDIT: (batchId: string) => `/pharmacy-ops/batches/${batchId}/audit`,
    EXPIRY_RETURN: (batchId: string) => `/pharmacy-ops/batches/${batchId}/return-to-supplier`, // { quantity, reason, supplierId? }
    EXPIRY_DISCARD: (batchId: string) => `/pharmacy-ops/batches/${batchId}/discard`,          // { quantity, reason }
    REORDER_RULES: '/pharmacy/inventory/reorder-rules',                                        // POST one rule per medicine
    REORDER_EVALUATION: '/pharmacy/inventory/reorder-evaluation',                              // what the rules would order now
    HANDOVER_CODE: (prescriptionId: string) => `/pharmacy-ops/prescriptions/${prescriptionId}/handover/code`, // PATIENT: 6-digit code + QR
    HANDOVER_GET: (prescriptionId: string) => `/pharmacy-ops/prescriptions/${prescriptionId}/handover`,
    HANDOVER_VERIFY: (prescriptionId: string) => `/pharmacy-ops/prescriptions/${prescriptionId}/handover/verify`, // { code, method? }
    HANDOVER_VERIFY_WITHOUT_CODE: (prescriptionId: string) =>
      `/pharmacy-ops/prescriptions/${prescriptionId}/handover/verify-without-code`, // { identityCheck, identityValue, reason }
    HANDOVER_CONFIRM: (handoverId: string) => `/pharmacy-ops/handovers/${handoverId}/confirm`,
    HANDOVER_UNDO: (handoverId: string) => `/pharmacy-ops/handovers/${handoverId}/undo`,
  },

  // In-app help chat (API_CONTRACT: `support`). Patient: own thread; front desk / clinic admin: the clinic's open threads.
  SUPPORT: {
    MY_THREAD: '/support/thread',                                   // PATIENT
    SEND: '/support/messages',                                      // PATIENT { body, quickReply? }
    THREADS: '/support/threads',                                    // RECEPTIONIST, CLINIC_ADMIN
    THREAD: (threadId: string) => `/support/threads/${threadId}`,   // full thread, when the API serves it
    REPLY: (threadId: string) => `/support/threads/${threadId}/reply`, // { body }
  },

  // Patient lab booking (WebLabBooking)
  LAB_BOOKING: {
    // API_CONTRACT §13 (B13 WebLabBooking): packages + pickup windows, no prices.
    PACKAGES: '/lab-bookings/packages',
    CREATE: '/lab-bookings',
    MINE: '/lab-bookings/mine',
    CANCEL: (id: string) => `/lab-bookings/${id}/cancel`,
    // Staff (reception, clinic admin, lab technician): GET /lab-bookings?status=, PATCH status.
    LIST: '/lab-bookings',
    SET_STATUS: (id: string) => `/lab-bookings/${id}/status`,
  },

  // Clinic admin billing ops, staff, holidays, QR and check-in log (API_CONTRACT §2, 3, 7, 9, 10, 15).
  // Check-in itself (patient QR and staff one-click) and the reception desk are IN_PERSON.*.
  CLINIC_ADMIN_OPS: {
    BILLING_SUMMARY: '/billing-ops/summary',                    // ?from&to -> billed / collected / outstanding / overdue
    OVERDUE_INVOICES: '/billing-ops/invoices/overdue',          // ?limit
    INVOICE_REMINDERS: (invoiceId: string) => `/billing-ops/invoices/${invoiceId}/reminders`, // GET list, POST send
    INVOICE_RECEIPT: (invoiceId: string) => `/billing-ops/invoices/${invoiceId}/receipt`,
    STAFF_INVITES: '/staff-admin/invites',                      // POST create, GET ?status
    STAFF_INVITE_RESEND: (inviteId: string) => `/staff-admin/invites/${inviteId}/resend`,
    STAFF_INVITE_REVOKE: (inviteId: string) => `/staff-admin/invites/${inviteId}/revoke`,
    STAFF_MEMBERS: '/staff-admin/members',                      // ?role&q
    STAFF_MEMBER: (userId: string) => `/staff-admin/members/${userId}`,
    HOLIDAYS: '/clinic-holidays',                               // GET ?from&to&locationId, POST
    HOLIDAY: (holidayId: string) => `/clinic-holidays/${holidayId}`, // PATCH, DELETE
    CHECK_IN_LOG: '/check-in-log',                              // ?date|from&to&locationId&outcome&method
    CHECK_IN_FAILED: '/check-in-log/failed',                    // ?date
    CHECK_IN_SUMMARY: '/check-in-log/summary',                  // ?date
    CHECK_IN_RESOLVE: (attemptId: string) => `/check-in-log/${attemptId}/resolve`, // { resolution, note? }
    LOCATION_QR: (locationId: string) => `/appointments/locations/${locationId}/qr-code`,
    LOCATION_QR_REGENERATE: (locationId: string) => `/appointments/locations/${locationId}/qr-code/regenerate`, // { reason? }
    AUDIT: '/clinic-audit',                                     // ?entityType&entityId&from&to&limit
  },

  // Logging Endpoints
  LOGGING: {
    AUDIT: '/logger/audit',
    LOGS: '/logger/logs',
    EVENTS: '/logger/events',
  },
  // In-person flow V2 (API_CONTRACT "In-person flow V2"): booking location, patient QR check-in,
  // reception one-click check-in (same endpoint), visit stage / token / people ahead / ETA.
  IN_PERSON: {
    LOCATIONS: '/in-person/locations',                          // ?lat&lng -> nearest first
    MY_TODAY: '/in-person/me/today',                            // patient: today's in-person visits
    VISIT: (appointmentId: string) => `/in-person/appointments/${appointmentId}`,
    CHECK_IN: '/in-person/check-in',                            // patient {qrCode, appointmentId?} | staff {appointmentId}
    DESK: '/in-person/desk',                                    // reception: ?date&locationId
    DESK_FEES_DUE: '/in-person/desk/fees-due',                  // reception: ?date -> unpaid desk fees of the day
    WALK_IN: '/in-person/walk-in',                              // POST {patientId, locationId?, durationMinutes?, notes?} (contract 18.5)
  },
} as const;

// ============================================================================
// HTTP STATUS CODES & ERROR CODES
// ============================================================================
// Re-exported from constants.ts for convenience
// You can import from either '@/lib/config/config' or '@/lib/config/constants'

export { HTTP_STATUS, ERROR_CODES } from './constants';

// ============================================================================
// ERROR MESSAGES (User-Facing)
// ============================================================================
// Re-exported from error-messages.ts for convenience

export { ERROR_MESSAGES } from './error-messages';
export * from './constants';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  code?: string;
  statusCode?: number;
  timestamp?: string;
  path?: string;
  method?: string;
  requestId?: string;
  /** Raw Content-Disposition of a file (non-JSON) response, for the server-chosen file name. */
  contentDisposition?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    hasNext?: boolean;
    hasPrev?: boolean;
  };
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  filters?: Record<string, unknown>;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ErrorResponse {
  success: false;
  error: string;
  code: string;
  message: string;
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  requestId: string;
  details?: Record<string, unknown>;
}

export interface RequestHeaders {
  'Content-Type'?: string;
  'Authorization'?: string;
  'X-Session-ID'?: string;
  'X-Clinic-ID'?: string;
  'X-Request-ID'?: string;
  'X-Client-Version'?: string;
  'X-Client-Platform'?: string;
  'Accept-Language'?: string;
  'User-Agent'?: string;
}

export interface ApiClientConfig {
  baseURL: string;
  timeout?: number;
  headers?: RequestHeaders;
  withCredentials?: boolean;
  retry?: {
    maxAttempts: number;
    delay: number;
    backoffMultiplier: number;
  };
}

// ============================================================================
// VALIDATION & INITIALIZATION
// ============================================================================

function validateEnvironment(): void {
  // Keep validation non-fatal so the app can rely on resolved config values
  // from .env.local and environment-specific defaults without hard failing on
  // missing URL env keys during build or local development.
  // Validate API URL format only when a URL is available.
  const apiUrl = env.NEXT_PUBLIC_API_BASE_URL || env.NEXT_PUBLIC_API_URL || APP_CONFIG.API.BASE_URL;
  if (apiUrl && apiUrl.trim() !== '') {
    try {
      new URL(apiUrl);
    } catch {
      const errorMessage = `? Invalid API URL format: ${apiUrl}\n` +
        `Please provide a valid URL via NEXT_PUBLIC_API_BASE_URL environment variable`;
      console.error(errorMessage);
    }
  } else {
    console.warn('??  NEXT_PUBLIC_API_BASE_URL not set. Using resolved defaults.');
  }

  // Validate WebSocket URL format only when explicitly provided.
  const wsUrl = env.NEXT_PUBLIC_WEBSOCKET_URL;
  if (wsUrl && wsUrl.trim() !== '') {
    try {
      new URL(wsUrl);
    } catch {
      const errorMessage = `? Invalid WebSocket URL format: ${wsUrl}\n` +
        `Please provide a valid URL via NEXT_PUBLIC_WEBSOCKET_URL environment variable`;
      console.error(errorMessage);
    }
  }
}
// ? Singleton flag to prevent multiple logs - use global to persist across module reloads
// Initialize the flag if it doesn't exist
if (typeof global !== 'undefined') {
  if (!(global as any).__hasLoggedEnvironment) {
    (global as any).__hasLoggedEnvironment = false;
  }
}

function logEnvironmentInfo(): void {
  // ✅ Only log once per process to prevent duplicate logs
  // Use global flag to persist across Next.js hot reloads and module re-executions
  if (typeof global === 'undefined') {
    return; // Can't log on client-side
  }
  
  if ((global as any).__hasLoggedEnvironment) {
    return; // Already logged
  }

  if (isProduction && !APP_CONFIG.FEATURES.DEBUG) {
    return; // Don't log in production unless debug is enabled
  }

  // Set flag BEFORE logging to prevent race conditions
  (global as any).__hasLoggedEnvironment = true;
  
  console.warn('🌍 Environment Configuration:', {
    environment: currentEnvironment,
    apiUrl: APP_CONFIG.API.BASE_URL,
    websocketUrl: APP_CONFIG.WEBSOCKET.URL,
    debug: APP_CONFIG.FEATURES.DEBUG,
    analytics: APP_CONFIG.FEATURES.ANALYTICS,
    logLevel: APP_CONFIG.LOGGING.LEVEL,
  });
}

// Initialize validation on import (server-side only)
if (typeof window === 'undefined') {
  validateEnvironment();
  if (isDevelopment || isStaging) {
    logEnvironmentInfo();
  }
}

// ============================================================================
// ROUTING CONFIGURATION (Re-exported for convenience)
// ============================================================================
// ============================================================================
// WEBSOCKET EXPORTS
// ============================================================================
// ✅ WebSocket exports moved to @/lib/config/websocket to prevent circular dependencies
// Import directly: import { WebSocketManager } from '@/lib/config/websocket'

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

export const HealthcareErrorsService = {
  logError(operation: string, error: unknown) {
    if (isProduction && !APP_CONFIG.FEATURES.DEBUG) return;
    console.error(`[HealthcareErrorsService] ${operation}`, error);
  },
};

export default APP_CONFIG;
