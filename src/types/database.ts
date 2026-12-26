export type Currency = "ARS" | "USD";
export type AccountType = "cash" | "debit" | "wallet" | "credit_card";
export type TransactionType = "expense" | "income";
export type CurrencyView = "CONSOLIDATED_ARS" | "ARS" | "USD";

export interface UserSettings {
  user_id: string;
  usd_to_ars_rate: number;
  default_currency: Currency;
  display_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  currency: Currency;
  initial_balance: number;
  credit_closing_day: number | null;
  credit_due_day: number | null;
  color: string;
  icon: string;
  is_archived: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  type: TransactionType;
  icon: string;
  color: string;
  is_system: boolean;
  sort_order: number;
  created_at: string;
}

export interface FuelLog {
  id: string;
  user_id: string;
  transaction_id: string;
  liters: number;
  price_per_liter: number;
  odometer_km: number | null;
  fuel_type: string;
  station: string | null;
  full_tank: boolean;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  category_id: string | null;
  account_id: string | null;
  date: string; // YYYY-MM-DD
  description: string;
  notes: string | null;
  installment_group_id: string | null;
  installment_number: number | null;
  installment_total: number | null;
  created_at: string;
  category?: Category | null;
  account?: Account | null;
  fuel_log?: FuelLog | null;
}

export interface RecurringService {
  id: string;
  user_id: string;
  name: string;
  category_id: string | null;
  account_id: string | null;
  default_amount: number;
  currency: Currency;
  due_day: number;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  category?: Category | null;
  account?: Account | null;
}

export interface ServicePayment {
  id: string;
  user_id: string;
  service_id: string;
  month_year: string; // YYYY-MM
  due_date: string; // YYYY-MM-DD
  amount: number;
  currency: Currency;
  status: "pending" | "paid";
  paid_at: string | null;
  transaction_id: string | null;
  created_at: string;
  service?: RecurringService | null;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  month_year: string; // YYYY-MM or 'default'
  limit_amount: number;
  currency: Currency;
  alert_threshold_pct: number;
  created_at: string;
  category?: Category | null;
}

export type ShoppingPriority = "urgent" | "normal" | "low";
export type FamilyRole = "owner" | "member";
export type SubscriptionPlan = "free" | "pro";
export type SubscriptionStatus =
  | "free"
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "lifetime";

export interface Subscription {
  user_id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  mp_preapproval_id: string | null;
  mp_payer_email: string | null;
  monthly_price_ars: number;
  created_at: string;
  updated_at: string;
}

export interface FamilyMember {
  id: string;
  family_id: string;
  user_id: string;
  role: FamilyRole;
  member_name: string;
  joined_at: string;
}

export interface Family {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  members: FamilyMember[];
  myRole: FamilyRole;
}

export interface ShoppingItem {
  id: string;
  user_id: string;
  family_id: string | null;
  name: string;
  quantity: string;
  store: string;
  estimated_price: number | null;
  priority: ShoppingPriority;
  notes: string | null;
  added_by_name: string | null;
  checked_by_name: string | null;
  is_checked: boolean;
  checked_at: string | null;
  created_at: string;
}

export interface QuickAddPrefill {
  amount?: number;
  currency?: Currency;
  category_id?: string | null;
  account_id?: string | null;
  date?: string;
  description?: string;
  notes?: string | null;
  installments?: number;
  fuel?: {
    liters: number;
    price_per_liter: number;
    odometer_km?: number | null;
    fuel_type: string;
    station?: string | null;
    full_tank?: boolean;
  } | null;
}

export interface QuickAddPreset {
  type: TransactionType;
  categorySlug?: string;
  title?: string;
  prefill?: QuickAddPrefill;
}
