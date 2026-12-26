import type { Subscription, SubscriptionStatus } from "@/types/database";

export const PRO_MONTHLY_PRICE_ARS = 5500;
export const PRO_TRIAL_DAYS = 7;

export const PLAN_LIMITS = {
  free: {
    maxAccounts: 3,
    maxBudgets: 3,
    maxAiRequestsPerMonth: 5,
    canCreateFamily: false,
  },
  pro: {
    maxAccounts: Infinity,
    maxBudgets: Infinity,
    maxAiRequestsPerMonth: 150,
    canCreateFamily: true,
  },
} as const;

export interface ResolvedPlanState {
  isPro: boolean;
  isTrialing: boolean;
  isLifetime: boolean;
  isPaidActive: boolean;
  hasUsedTrial: boolean;
  trialDaysLeft: number;
  status: SubscriptionStatus;
  statusLabel: string;
  monthlyPriceArs: number;
  aiMonthlyLimit: number;
  maxAccounts: number;
  maxBudgets: number;
}

export function resolvePlanState(
  sub: Subscription | null | undefined,
  nowMs: number = Date.now()
): ResolvedPlanState {
  if (!sub) {
    return {
      isPro: false,
      isTrialing: false,
      isLifetime: false,
      isPaidActive: false,
      hasUsedTrial: false,
      trialDaysLeft: 0,
      status: "free",
      statusLabel: "Plan Gratis",
      monthlyPriceArs: PRO_MONTHLY_PRICE_ARS,
      aiMonthlyLimit: PLAN_LIMITS.free.maxAiRequestsPerMonth,
      maxAccounts: PLAN_LIMITS.free.maxAccounts,
      maxBudgets: PLAN_LIMITS.free.maxBudgets,
    };
  }

  const hasUsedTrial = Boolean(sub.trial_started_at);
  const trialEndsMs = sub.trial_ends_at ? Date.parse(sub.trial_ends_at) : 0;
  const periodEndsMs = sub.current_period_end
    ? Date.parse(sub.current_period_end)
    : 0;

  const isLifetime = sub.plan === "pro" && sub.status === "lifetime";
  const isTrialing =
    sub.plan === "pro" && sub.status === "trialing" && trialEndsMs > nowMs;
  const isPaidActive =
    sub.plan === "pro" &&
    sub.status === "active" &&
    (!sub.current_period_end || periodEndsMs > nowMs);

  const isPro = isLifetime || isTrialing || isPaidActive;
  const trialDaysLeft = isTrialing
    ? Math.max(1, Math.ceil((trialEndsMs - nowMs) / (1000 * 60 * 60 * 24)))
    : 0;

  let statusLabel = "Plan Gratis";
  if (isLifetime) {
    statusLabel = "Pro · Acceso fundador";
  } else if (isPaidActive) {
    statusLabel = "ControlaTuti Pro";
  } else if (isTrialing) {
    statusLabel = `Prueba Pro · ${trialDaysLeft} ${
      trialDaysLeft === 1 ? "día" : "días"
    }`;
  } else if (sub.status === "past_due") {
    statusLabel = "Pago pendiente";
  } else if (sub.status === "canceled") {
    statusLabel = "Suscripción cancelada";
  }

  return {
    isPro,
    isTrialing,
    isLifetime,
    isPaidActive,
    hasUsedTrial,
    trialDaysLeft,
    status: isPro ? sub.status : sub.status === "trialing" ? "free" : sub.status,
    statusLabel,
    monthlyPriceArs: sub.monthly_price_ars || PRO_MONTHLY_PRICE_ARS,
    aiMonthlyLimit: isPro
      ? PLAN_LIMITS.pro.maxAiRequestsPerMonth
      : PLAN_LIMITS.free.maxAiRequestsPerMonth,
    maxAccounts: isPro
      ? PLAN_LIMITS.pro.maxAccounts
      : PLAN_LIMITS.free.maxAccounts,
    maxBudgets: isPro
      ? PLAN_LIMITS.pro.maxBudgets
      : PLAN_LIMITS.free.maxBudgets,
  };
}
