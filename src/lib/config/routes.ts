import { Role } from '@/types/auth.types';
import { getSidebarLinksByRole, SidebarLink } from './sidebarLinks';

export type RouteGuardKind = 'public' | 'auth-only' | 'profile-gated' | 'role-gated' | 'protected';

export interface RouteGuardPolicy {
  kind: RouteGuardKind;
  roles?: Role[];
}

const PUBLIC_ROUTE_PATHS = [
  '/',
  '/status',
  '/about',
  '/gallery',
  '/team',
  '/treatments',
  '/contact',
  '/privacy',
  '/privacy-policy',
  '/terms',
  '/terms-of-service',
  '/refund-cancellation',
  '/shipping-delivery',
  '/disclaimer',
  '/payment/callback',
  '/drdeshmukh',
  // Short link to the Android app (also /app/qr, /app/whatsapp, /app/web).
  '/app',
  '/data-deletion',
  '/email/unsubscribe',
  '/auth/login',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-otp',
];

const AUTH_ONLY_ROUTE_PATHS = [
  '/profile-completion',
];

const PROFILE_GATED_ROUTE_PREFIXES = [
  '/patient',
];

export const ROUTES = {
  LOGIN: '/auth/login',
  // REGISTER: removed - registration is now handled implicitly via OTP/Google login
  FORGOT_PASSWORD: '/auth/forgot-password',
  RESET_PASSWORD: '/auth/reset-password',
  VERIFY_OTP: '/auth/verify-otp',
  PROFILE_COMPLETION: '/profile-completion',
  STATUS: '/status',
  DASHBOARD: {
    SUPER_ADMIN: '/super-admin/dashboard',
    CLINIC_ADMIN: '/clinic-admin/dashboard',
    DOCTOR: '/doctor/dashboard',
    ASSISTANT_DOCTOR: '/assistant-doctor/dashboard',
    PATIENT: '/patient/dashboard',
    RECEPTIONIST: '/receptionist/dashboard',
    PHARMACIST: '/pharmacist/dashboard',
    CLINIC_LOCATION_HEAD: '/clinic-location-head/dashboard',
    THERAPIST: '/therapist/dashboard',
    LAB_TECHNICIAN: '/lab-technician/dashboard',
    SUPPORT_STAFF: '/support-staff/dashboard',
    NURSE: '/nurse/dashboard',
    FINANCE_BILLING: '/finance-billing/dashboard',
    COUNSELOR: '/counselor/dashboard',
  },
  SHARED_ANALYTICS: '/analytics',
  SHARED_EHR: '/ehr',
  SHARED_APPOINTMENTS: '/appointments',
  SHARED_QUEUE: '/queue',
  SHARED_PHARMACY: '/pharmacy',
  SHARED_SETTINGS: '/settings',
  SHARED_PROFILE: '/profile',
  HOME: '/',
  PATIENT_HOME: '/patient/dashboard',
  PATIENT_APPOINTMENTS: '/patient/appointments',
  PATIENT_HEALTH: '/patient/health',
  PATIENT_PAYMENTS: '/patient/payments',
  PATIENT_LIBRARY: '/patient/library',
  STAFF_HEALTH_LIBRARY: '/health-library',
  DOCTOR_APPOINTMENTS: '/doctor/appointments',
};

export const ROLE_DASHBOARDS = {
  SUPER_ADMIN: ROUTES.DASHBOARD.SUPER_ADMIN,
  CLINIC_ADMIN: ROUTES.DASHBOARD.CLINIC_ADMIN,
  DOCTOR: ROUTES.DASHBOARD.DOCTOR,
  ASSISTANT_DOCTOR: ROUTES.DASHBOARD.ASSISTANT_DOCTOR,
  PATIENT: ROUTES.DASHBOARD.PATIENT,
  RECEPTIONIST: ROUTES.DASHBOARD.RECEPTIONIST,
  PHARMACIST: ROUTES.DASHBOARD.PHARMACIST,
  CLINIC_LOCATION_HEAD: ROUTES.DASHBOARD.CLINIC_LOCATION_HEAD,
  THERAPIST: ROUTES.DASHBOARD.THERAPIST,
  LAB_TECHNICIAN: ROUTES.DASHBOARD.LAB_TECHNICIAN,
  SUPPORT_STAFF: ROUTES.DASHBOARD.SUPPORT_STAFF,
  NURSE: ROUTES.DASHBOARD.NURSE,
  FINANCE_BILLING: ROUTES.DASHBOARD.FINANCE_BILLING,
  COUNSELOR: ROUTES.DASHBOARD.COUNSELOR,
};

export function getDashboardByRole(role: string): string {
  // Replace any whitespace sequence with '_' so 'CLINIC ADMIN' → 'CLINIC_ADMIN'
  const normalizedRole = role.toUpperCase().replace(/\s+/g, '_');
  return ROLE_DASHBOARDS[normalizedRole as keyof typeof ROLE_DASHBOARDS] || ROUTES.LOGIN;
}

export function isAuthPath(path: string): boolean {
  return path.startsWith('/auth/');
}

export function isPublicRoute(path: string): boolean {
  return getRouteGuardPolicy(path).kind === 'public' || path.startsWith('/api/public');
}

export function isAuthOnlyRoute(path: string): boolean {
  return getRouteGuardPolicy(path).kind === 'auth-only';
}

export function isProtectedRoute(path: string): boolean {
  const kind = getRouteGuardPolicy(path).kind;
  return kind === 'profile-gated' || kind === 'role-gated' || kind === 'protected';
}

export function shouldSkipProxy(path: string): boolean {
  return (
    path.startsWith('/_next') ||
    path.startsWith('/api/') ||
    path.includes('.') ||
    path.startsWith('/favicon.ico')
  );
}

export function getRouteGuardPolicy(path: string): RouteGuardPolicy {
  const normalizedPath = path.trim();

  if (
    PUBLIC_ROUTE_PATHS.includes(normalizedPath) ||
    PUBLIC_ROUTE_PATHS.some((route) => normalizedPath.startsWith(route + '/'))
  ) {
    return { kind: 'public' };
  }

  if (
    AUTH_ONLY_ROUTE_PATHS.includes(normalizedPath) ||
    AUTH_ONLY_ROUTE_PATHS.some((route) => normalizedPath.startsWith(route + '/'))
  ) {
    return { kind: 'auth-only' };
  }

  if (
    PROFILE_GATED_ROUTE_PREFIXES.some(
      (route) => normalizedPath === route || normalizedPath.startsWith(`${route}/`)
    )
  ) {
    return { kind: 'profile-gated', roles: [Role.PATIENT] };
  }

  const roles = getProtectedRouteRoles(normalizedPath);
  if (roles.length > 0) {
    return { kind: 'role-gated', roles };
  }

  return { kind: 'protected' };
}

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * Product rule: the doctor and the assistant never see billing amounts. The doctor's old
 * earnings page stays in the code base but no clinic role may open it any more
 * (only SUPER_ADMIN, who has no doctor earnings of their own).
 */
const DOCTOR_EARNINGS_PREFIX = '/doctor/earnings';

/**
 * `/doctor/*` pages the ASSISTANT_DOCTOR may still open. They are the shared screens the
 * assistant's own stubs link to until the assistant tree (`/assistant-doctor/*`) has its own
 * version of each; remove an entry here when its in-role replacement ships.
 */
export const ASSISTANT_SHARED_DOCTOR_PREFIXES: readonly string[] = [
  // Appointments, patients, EHR, drafts, notifications and profile now live under
  // /assistant-doctor/*. The patient record stays shared because the queue's case-sheet link
  // and the diet-chart print link still point at /doctor/patients/[id].
  '/doctor/patients',
];

/** Everything else under `/doctor` is for the doctor alone (the one clinical decision maker). */
function doctorRouteRoles(path: string): Role[] {
  if (matchesPrefix(path, DOCTOR_EARNINGS_PREFIX)) return [Role.SUPER_ADMIN];
  // Sub-pages of prescriptions (new, [id], edit, print, sent) are authoring screens: doctor only.
  if (path.startsWith('/doctor/prescriptions/')) return [Role.DOCTOR];
  const sharedWithAssistant = ASSISTANT_SHARED_DOCTOR_PREFIXES.some((prefix) => matchesPrefix(path, prefix));
  return sharedWithAssistant ? [Role.DOCTOR, Role.ASSISTANT_DOCTOR] : [Role.DOCTOR];
}

export function getProtectedRouteRoles(path: string): Role[] {
  if (path.startsWith('/super-admin')) return [Role.SUPER_ADMIN];
  if (path.startsWith('/clinic-admin')) return [Role.CLINIC_ADMIN];
  if (matchesPrefix(path, '/doctor')) return doctorRouteRoles(path);
  if (path.startsWith('/assistant-doctor')) return [Role.ASSISTANT_DOCTOR];
  if (path.startsWith('/patient')) return [Role.PATIENT];
  if (path.startsWith('/receptionist')) return [Role.RECEPTIONIST];
  if (path.startsWith('/pharmacist')) return [Role.PHARMACIST];
  if (path.startsWith('/clinic-location-head')) return [Role.CLINIC_LOCATION_HEAD];
  if (path.startsWith('/therapist')) return [Role.THERAPIST];
  if (path.startsWith('/lab-technician')) return [Role.LAB_TECHNICIAN];
  if (path.startsWith('/support-staff')) return [Role.SUPPORT_STAFF];
  if (path.startsWith('/nurse')) return [Role.NURSE];
  if (path.startsWith('/finance-billing')) return [Role.FINANCE_BILLING];
  if (path.startsWith('/counselor')) return [Role.COUNSELOR];

  // Shared routes — proxy-level RBAC matching sidebar access and backend controller roles
  if (path.startsWith('/queue')) return [
    Role.SUPER_ADMIN, Role.CLINIC_ADMIN,
    Role.DOCTOR, Role.ASSISTANT_DOCTOR,
    Role.RECEPTIONIST, Role.CLINIC_LOCATION_HEAD,
    Role.THERAPIST, Role.NURSE, Role.COUNSELOR,
  ];

  // Staff clinical / analytics shells. Role lists mirror the backend @Roles of the matching
  // controllers (analytics, ehr, ayurveda, diet, ipd). The backend stays the real boundary; this
  // only stops roles that can never load the data from opening an empty staff screen.
  // Patients read their own record through /patient/*, never through these shells.
  if (matchesPrefix(path, '/analytics')) return [
    Role.SUPER_ADMIN, Role.CLINIC_ADMIN,
    Role.DOCTOR, Role.ASSISTANT_DOCTOR,
    Role.RECEPTIONIST, Role.NURSE, Role.FINANCE_BILLING,
  ];
  if (matchesPrefix(path, '/ehr')) return [
    Role.SUPER_ADMIN, Role.CLINIC_ADMIN,
    Role.DOCTOR, Role.ASSISTANT_DOCTOR,
    Role.NURSE,
    Role.LAB_TECHNICIAN, Role.THERAPIST, Role.COUNSELOR,
  ];
  // Note: RECEPTIONIST is deliberately absent from /ehr. The controllers list it in @Roles for a few
  // routes, but the RBAC matrix has no 'ehr:read' for it, so every call is a 403.
  if (
    matchesPrefix(path, '/ayurveda') ||
    matchesPrefix(path, '/diet') ||
    matchesPrefix(path, '/ipd')
  ) return [
    Role.SUPER_ADMIN, Role.CLINIC_ADMIN,
    Role.DOCTOR, Role.ASSISTANT_DOCTOR, Role.NURSE,
  ];

  // API route exception for invoice PDF streaming
  if (path.startsWith('/api/billing/invoices/') && path.endsWith('/download')) return [
    Role.SUPER_ADMIN, Role.CLINIC_ADMIN,
    Role.RECEPTIONIST, Role.PHARMACIST,
    Role.CLINIC_LOCATION_HEAD, Role.THERAPIST,
    Role.NURSE, Role.COUNSELOR,
    Role.LAB_TECHNICIAN, Role.SUPPORT_STAFF,
    Role.FINANCE_BILLING, Role.PATIENT,
  ];

  // Billing amounts: not for the doctor or the assistant doctor (clinic admin owns billing).
  if (path.startsWith('/billing')) return [
    Role.SUPER_ADMIN, Role.CLINIC_ADMIN,
    Role.RECEPTIONIST, Role.PHARMACIST,
    Role.CLINIC_LOCATION_HEAD, Role.THERAPIST,
    Role.NURSE, Role.COUNSELOR,
    Role.LAB_TECHNICIAN, Role.SUPPORT_STAFF,
    Role.FINANCE_BILLING,
  ];

  if (path.startsWith('/pharmacy')) return [
    Role.PHARMACIST, Role.CLINIC_ADMIN, Role.SUPER_ADMIN,
  ];

  // Staff Health Library (categories, post language, translations). Mirrors the backend:
  // categories are DOCTOR / CLINIC_ADMIN / SUPER_ADMIN. Patients read through /patient/library.
  if (matchesPrefix(path, ROUTES.STAFF_HEALTH_LIBRARY)) return [
    Role.SUPER_ADMIN, Role.CLINIC_ADMIN, Role.DOCTOR,
  ];

  return [];
}

/** @alias getProtectedRouteRoles — kept for backwards compatibility */
export const getAllowedRolesForPath = getProtectedRouteRoles;

export function getRoutesByRole(role: string): SidebarLink[] {
  return getSidebarLinksByRole(role);
}
