"use client";

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import type {
  Account,
  AccountType,
  Budget,
  Category,
  Currency,
  CurrencyView,
  FuelLog,
  QuickAddPreset,
  RecurringService,
  ServicePayment,
  ShoppingItem,
  ShoppingPriority,
  Transaction,
  TransactionType,
  UserSettings,
} from "@/types/database";
import {
  addMonthsToDate,
  buildDueDate,
  getCurrentMonthYear,
} from "@/lib/format";

export interface AddTransactionInput {
  type: TransactionType;
  amount: number;
  currency: Currency;
  category_id: string | null;
  account_id: string | null;
  date: string;
  description: string;
  notes?: string | null;
  installments?: number; // >= 1, when > 1 splits across N months
  installmentMode?: "total" | "per_installment";
  fuel?: {
    liters: number;
    price_per_liter: number;
    odometer_km: number | null;
    fuel_type: string;
    station: string | null;
    full_tank: boolean;
  } | null;
}

export interface UpdateTransactionInput {
  id: string;
  type: TransactionType;
  amount: number;
  currency: Currency;
  category_id: string | null;
  account_id: string | null;
  date: string;
  description: string;
  notes?: string | null;
  fuel?: {
    liters: number;
    price_per_liter: number;
    odometer_km: number | null;
    fuel_type: string;
    station: string | null;
    full_tank: boolean;
  } | null;
}

interface FinanceContextValue {
  user: User | null;
  loading: boolean;
  refreshing: boolean;
  todayISO: string;
  selectedMonth: string;
  setSelectedMonth: (m: string) => void;
  currencyView: CurrencyView;
  setCurrencyView: (v: CurrencyView) => void;
  settings: UserSettings | null;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  fuelLogs: FuelLog[];
  recurringServices: RecurringService[];
  servicePayments: ServicePayment[];
  budgets: Budget[];
  shoppingItems: ShoppingItem[];
  // Quick-add & Receipt Scanner modal state
  quickAddOpen: boolean;
  quickAddPreset: QuickAddPreset | null;
  editingTransaction: Transaction | null;
  openQuickAdd: (preset?: QuickAddPreset) => void;
  openEditTransaction: (tx: Transaction) => void;
  closeQuickAdd: () => void;
  receiptScannerOpen: boolean;
  openReceiptScanner: () => void;
  closeReceiptScanner: () => void;
  // Data operations
  refreshAll: () => Promise<void>;
  addTransaction: (input: AddTransactionInput) => Promise<string | null>;
  updateTransaction: (input: UpdateTransactionInput) => Promise<void>;
  deleteTransaction: (id: string, deleteAllInstallments?: boolean) => Promise<void>;
  createRecurringService: (input: {
    name: string;
    category_id: string | null;
    account_id: string | null;
    default_amount: number;
    currency: Currency;
    due_day: number;
    notes?: string | null;
  }) => Promise<void>;
  updateRecurringService: (
    id: string,
    patch: Partial<RecurringService>
  ) => Promise<void>;
  deleteRecurringService: (id: string) => Promise<void>;
  markServicePaid: (input: {
    paymentId: string;
    amount: number;
    currency: Currency;
    account_id: string | null;
    paidDate: string;
  }) => Promise<void>;
  unmarkServicePaid: (paymentId: string) => Promise<void>;
  upsertBudget: (input: {
    category_id: string;
    month_year: string;
    limit_amount: number;
    currency: Currency;
    alert_threshold_pct: number;
  }) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  createAccount: (input: {
    name: string;
    type: AccountType;
    currency: Currency;
    initial_balance: number;
    credit_closing_day?: number | null;
    credit_due_day?: number | null;
    color: string;
    icon: string;
  }) => Promise<void>;
  updateAccount: (id: string, patch: Partial<Account>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  createCategory: (input: {
    name: string;
    type: TransactionType;
    color: string;
    icon: string;
  }) => Promise<void>;
  addShoppingItem: (input: {
    name: string;
    quantity?: string;
    store?: string;
    estimated_price?: number | null;
    priority?: ShoppingPriority;
    notes?: string | null;
  }) => Promise<void>;
  updateShoppingItem: (
    id: string,
    patch: Partial<{
      name: string;
      quantity: string;
      store: string;
      estimated_price: number | null;
      priority: ShoppingPriority;
      notes: string | null;
      is_checked: boolean;
    }>
  ) => Promise<void>;
  toggleShoppingItem: (id: string) => Promise<void>;
  deleteShoppingItem: (id: string) => Promise<void>;
  clearCheckedShoppingItems: (storeFilter?: string | null) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  signOut: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({
  children,
  initialMonth,
  todayISO,
}: {
  children: React.ReactNode;
  initialMonth: string;
  todayISO: string;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedMonth, setSelectedMonth] = useState<string>(
    () => initialMonth || getCurrentMonthYear()
  );
  const [currencyView, setCurrencyView] =
    useState<CurrencyView>("CONSOLIDATED_ARS");

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rawTransactions, setRawTransactions] = useState<Transaction[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [recurringServices, setRecurringServices] = useState<RecurringService[]>(
    []
  );
  const [servicePayments, setServicePayments] = useState<ServicePayment[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddPreset, setQuickAddPreset] = useState<QuickAddPreset | null>(
    null
  );
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [receiptScannerOpen, setReceiptScannerOpen] = useState(false);

  const fetchAllData = useCallback(
    async (isInitial = false) => {
      if (!isInitial) setRefreshing(true);

      try {
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();

        if (!authUser) {
          setUser(null);
          return;
        }
        setUser(authUser);

        if (isInitial) {
          // Ensure default settings, categories and accounts exist for the user
          await supabase.rpc("ensure_my_defaults");
        }

        const [
          settingsRes,
          accountsRes,
          categoriesRes,
          txRes,
          fuelRes,
          servicesRes,
          paymentsRes,
          budgetsRes,
          shoppingRes,
        ] = await Promise.all([
          supabase
            .from("user_settings")
            .select("*")
            .eq("user_id", authUser.id)
            .maybeSingle(),
          supabase
            .from("accounts")
            .select("*")
            .eq("user_id", authUser.id)
            .order("created_at", { ascending: true }),
          supabase
            .from("categories")
            .select("*")
            .eq("user_id", authUser.id)
            .order("sort_order", { ascending: true }),
          supabase
            .from("transactions")
            .select("*")
            .eq("user_id", authUser.id)
            .order("date", { ascending: false })
            .order("created_at", { ascending: false }),
          supabase
            .from("fuel_logs")
            .select("*")
            .eq("user_id", authUser.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("recurring_services")
            .select("*")
            .eq("user_id", authUser.id)
            .order("due_day", { ascending: true }),
          supabase
            .from("service_payments")
            .select("*")
            .eq("user_id", authUser.id)
            .order("due_date", { ascending: true }),
          supabase
            .from("budgets")
            .select("*")
            .eq("user_id", authUser.id)
            .order("created_at", { ascending: true }),
          supabase
            .from("shopping_items")
            .select("*")
            .eq("user_id", authUser.id)
            .order("is_checked", { ascending: true })
            .order("created_at", { ascending: false }),
        ]);

        if (settingsRes.data) {
          setSettings({
            ...settingsRes.data,
            usd_to_ars_rate: Number(settingsRes.data.usd_to_ars_rate),
          });
        }
        if (accountsRes.data) {
          setAccounts(
            accountsRes.data.map((a) => ({
              ...a,
              initial_balance: Number(a.initial_balance),
            }))
          );
        }
        if (categoriesRes.data) {
          setCategories(categoriesRes.data);
        }
        if (txRes.data) {
          setRawTransactions(
            txRes.data.map((t) => ({
              ...t,
              amount: Number(t.amount),
            }))
          );
        }
        if (fuelRes.data) {
          setFuelLogs(
            fuelRes.data.map((f) => ({
              ...f,
              liters: Number(f.liters),
              price_per_liter: Number(f.price_per_liter),
              odometer_km: f.odometer_km != null ? Number(f.odometer_km) : null,
            }))
          );
        }
        if (servicesRes.data) {
          setRecurringServices(
            servicesRes.data.map((s) => ({
              ...s,
              default_amount: Number(s.default_amount),
            }))
          );
        }
        if (paymentsRes.data) {
          setServicePayments(
            paymentsRes.data.map((p) => ({
              ...p,
              amount: Number(p.amount),
            }))
          );
        }
        if (budgetsRes.data) {
          setBudgets(
            budgetsRes.data.map((b) => ({
              ...b,
              limit_amount: Number(b.limit_amount),
            }))
          );
        }
        if (shoppingRes.data) {
          setShoppingItems(
            shoppingRes.data.map((item) => ({
              ...item,
              estimated_price:
                item.estimated_price != null
                  ? Number(item.estimated_price)
                  : null,
            }))
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [supabase]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await fetchAllData(true);
    })();
    return () => {
      active = false;
    };
  }, [fetchAllData]);

  // Auto-generate pending service_payments for active recurring_services in selectedMonth
  useEffect(() => {
    if (!user || loading || recurringServices.length === 0) return;

    const activeServices = recurringServices.filter((s) => s.is_active);
    const existingForMonth = new Set(
      servicePayments
        .filter((p) => p.month_year === selectedMonth)
        .map((p) => p.service_id)
    );

    const missing = activeServices.filter((s) => !existingForMonth.has(s.id));
    if (missing.length === 0) return;

    let cancelled = false;
    (async () => {
      const toInsert = missing.map((s) => ({
        user_id: user.id,
        service_id: s.id,
        month_year: selectedMonth,
        due_date: buildDueDate(selectedMonth, s.due_day),
        amount: s.default_amount,
        currency: s.currency,
        status: "pending" as const,
      }));

      const { data, error } = await supabase
        .from("service_payments")
        .upsert(toInsert, {
          onConflict: "service_id,month_year",
          ignoreDuplicates: true,
        })
        .select("*");

      if (!cancelled && !error && data && data.length > 0) {
        setServicePayments((prev) => {
          const map = new Map(prev.map((p) => [p.id, p]));
          for (const row of data) {
            map.set(row.id, { ...row, amount: Number(row.amount) });
          }
          return Array.from(map.values()).sort((a, b) =>
            a.due_date.localeCompare(b.due_date)
          );
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, loading, recurringServices, selectedMonth, servicePayments, supabase]);

  // Hydrate transactions with category, account, and fuel_log using O(1) Maps
  const transactions = useMemo<Transaction[]>(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const fuelMap = new Map(fuelLogs.map((f) => [f.transaction_id, f]));

    return rawTransactions.map((tx) => ({
      ...tx,
      category: tx.category_id ? catMap.get(tx.category_id) ?? null : null,
      account: tx.account_id ? accMap.get(tx.account_id) ?? null : null,
      fuel_log: fuelMap.get(tx.id) ?? null,
    }));
  }, [rawTransactions, categories, accounts, fuelLogs]);

  const hydratedServices = useMemo<RecurringService[]>(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    return recurringServices.map((s) => ({
      ...s,
      category: s.category_id ? catMap.get(s.category_id) ?? null : null,
      account: s.account_id ? accMap.get(s.account_id) ?? null : null,
    }));
  }, [recurringServices, categories, accounts]);

  const hydratedPayments = useMemo<ServicePayment[]>(() => {
    const srvMap = new Map(hydratedServices.map((s) => [s.id, s]));
    return servicePayments.map((p) => ({
      ...p,
      service: srvMap.get(p.service_id) ?? null,
    }));
  }, [servicePayments, hydratedServices]);

  const hydratedBudgets = useMemo<Budget[]>(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    return budgets.map((b) => ({
      ...b,
      category: catMap.get(b.category_id) ?? null,
    }));
  }, [budgets, categories]);

  const openQuickAdd = useCallback((preset?: QuickAddPreset) => {
    startTransition(() => {
      setEditingTransaction(null);
      setQuickAddPreset(preset ?? { type: "expense" });
      setQuickAddOpen(true);
    });
  }, []);

  const openEditTransaction = useCallback((tx: Transaction) => {
    startTransition(() => {
      setQuickAddPreset(null);
      setEditingTransaction(tx);
      setQuickAddOpen(true);
    });
  }, []);

  const closeQuickAdd = useCallback(() => {
    startTransition(() => {
      setQuickAddOpen(false);
      setEditingTransaction(null);
      setQuickAddPreset(null);
    });
  }, []);

  const openReceiptScanner = useCallback(() => {
    startTransition(() => {
      setQuickAddOpen(false);
      setReceiptScannerOpen(true);
    });
  }, []);

  const closeReceiptScanner = useCallback(() => {
    startTransition(() => {
      setReceiptScannerOpen(false);
    });
  }, []);

  const addTransaction = useCallback(
    async (input: AddTransactionInput): Promise<string | null> => {
      if (!user) throw new Error("No autenticado");

      const installments = Math.min(
        48,
        Math.max(1, Math.floor(input.installments ?? 1))
      );
      const isInstallment = input.type === "expense" && installments > 1;
      const groupId = isInstallment ? crypto.randomUUID() : null;

      const perInstallmentAmount = isInstallment
        ? input.installmentMode === "per_installment"
          ? input.amount
          : Math.round((input.amount / installments) * 100) / 100
        : input.amount;

      const rows = Array.from({ length: installments }, (_, idx) => ({
        user_id: user.id,
        type: input.type,
        amount: perInstallmentAmount,
        currency: input.currency,
        category_id: input.category_id,
        account_id: input.account_id,
        date: isInstallment ? addMonthsToDate(input.date, idx) : input.date,
        description: input.description.trim(),
        notes: input.notes?.trim() || null,
        installment_group_id: groupId,
        installment_number: isInstallment ? idx + 1 : null,
        installment_total: isInstallment ? installments : null,
      }));

      const { data: inserted, error } = await supabase
        .from("transactions")
        .insert(rows)
        .select("*");

      if (error) throw error;

      if (input.fuel && inserted && inserted[0]) {
        const { error: fuelError } = await supabase.from("fuel_logs").insert({
          user_id: user.id,
          transaction_id: inserted[0].id,
          liters: input.fuel.liters,
          price_per_liter: input.fuel.price_per_liter,
          odometer_km: input.fuel.odometer_km,
          fuel_type: input.fuel.fuel_type,
          station: input.fuel.station?.trim() || null,
          full_tank: input.fuel.full_tank,
        });
        if (fuelError) throw fuelError;
      }

      await fetchAllData(false);
      return inserted && inserted[0] ? (inserted[0].id as string) : null;
    },
    [user, supabase, fetchAllData]
  );

  const updateTransaction = useCallback(
    async (input: UpdateTransactionInput) => {
      if (!user) throw new Error("No autenticado");

      const { error } = await supabase
        .from("transactions")
        .update({
          type: input.type,
          amount: input.amount,
          currency: input.currency,
          category_id: input.category_id,
          account_id: input.account_id,
          date: input.date,
          description: input.description.trim(),
          notes: input.notes?.trim() || null,
        })
        .eq("id", input.id)
        .eq("user_id", user.id);

      if (error) throw error;

      if (input.fuel) {
        const { error: fuelError } = await supabase.from("fuel_logs").upsert(
          {
            user_id: user.id,
            transaction_id: input.id,
            liters: input.fuel.liters,
            price_per_liter: input.fuel.price_per_liter,
            odometer_km: input.fuel.odometer_km,
            fuel_type: input.fuel.fuel_type,
            station: input.fuel.station?.trim() || null,
            full_tank: input.fuel.full_tank,
          },
          { onConflict: "transaction_id" }
        );
        if (fuelError) throw fuelError;
      }

      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const deleteTransaction = useCallback(
    async (id: string, deleteAllInstallments = false) => {
      if (!user) return;
      const target = rawTransactions.find((t) => t.id === id);

      if (deleteAllInstallments && target?.installment_group_id) {
        const { error } = await supabase
          .from("transactions")
          .delete()
          .eq("installment_group_id", target.installment_group_id)
          .eq("user_id", user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("transactions")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);
        if (error) throw error;
      }

      await fetchAllData(false);
    },
    [user, rawTransactions, supabase, fetchAllData]
  );

  const createRecurringService = useCallback(
    async (input: {
      name: string;
      category_id: string | null;
      account_id: string | null;
      default_amount: number;
      currency: Currency;
      due_day: number;
      notes?: string | null;
    }) => {
      if (!user) return;
      const { data: created, error } = await supabase
        .from("recurring_services")
        .insert({
          user_id: user.id,
          name: input.name.trim(),
          category_id: input.category_id,
          account_id: input.account_id,
          default_amount: input.default_amount,
          currency: input.currency,
          due_day: input.due_day,
          notes: input.notes?.trim() || null,
          is_active: true,
        })
        .select("*")
        .single();
      if (error) throw error;

      if (created) {
        await supabase.from("service_payments").upsert(
          {
            user_id: user.id,
            service_id: created.id,
            month_year: selectedMonth,
            due_date: buildDueDate(selectedMonth, created.due_day),
            amount: created.default_amount,
            currency: created.currency,
            status: "pending",
          },
          { onConflict: "service_id,month_year", ignoreDuplicates: true }
        );
      }

      await fetchAllData(false);
    },
    [user, selectedMonth, supabase, fetchAllData]
  );

  const updateRecurringService = useCallback(
    async (id: string, patch: Partial<RecurringService>) => {
      if (!user) return;
      const { error } = await supabase
        .from("recurring_services")
        .update({
          name: patch.name,
          category_id: patch.category_id,
          account_id: patch.account_id,
          default_amount: patch.default_amount,
          currency: patch.currency,
          due_day: patch.due_day,
          notes: patch.notes,
          is_active: patch.is_active,
        })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const deleteRecurringService = useCallback(
    async (id: string) => {
      if (!user) return;
      const { error } = await supabase
        .from("recurring_services")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const markServicePaid = useCallback(
    async (input: {
      paymentId: string;
      amount: number;
      currency: Currency;
      account_id: string | null;
      paidDate: string;
    }) => {
      if (!user) return;
      const payment = hydratedPayments.find((p) => p.id === input.paymentId);
      if (!payment) return;

      const servicesCategory =
        payment.service?.category_id ??
        categories.find((c) => c.slug === "servicios" && c.type === "expense")
          ?.id ??
        null;

      // Create the expense transaction
      const { data: tx, error: txError } = await supabase
        .from("transactions")
        .insert({
          user_id: user.id,
          type: "expense",
          amount: input.amount,
          currency: input.currency,
          category_id: servicesCategory,
          account_id: input.account_id,
          date: input.paidDate,
          description: `Pago ${payment.service?.name ?? "Servicio"}`,
          notes: `Servicio correspondiente a ${payment.month_year}`,
        })
        .select("*")
        .single();

      if (txError) throw txError;

      const { error: payError } = await supabase
        .from("service_payments")
        .update({
          amount: input.amount,
          currency: input.currency,
          status: "paid",
          paid_at: new Date().toISOString(),
          transaction_id: tx.id,
        })
        .eq("id", input.paymentId)
        .eq("user_id", user.id);

      if (payError) throw payError;
      await fetchAllData(false);
    },
    [user, hydratedPayments, categories, supabase, fetchAllData]
  );

  const unmarkServicePaid = useCallback(
    async (paymentId: string) => {
      if (!user) return;
      const payment = servicePayments.find((p) => p.id === paymentId);
      if (!payment) return;

      if (payment.transaction_id) {
        await supabase
          .from("transactions")
          .delete()
          .eq("id", payment.transaction_id)
          .eq("user_id", user.id);
      }

      const { error } = await supabase
        .from("service_payments")
        .update({
          status: "pending",
          paid_at: null,
          transaction_id: null,
        })
        .eq("id", paymentId)
        .eq("user_id", user.id);

      if (error) throw error;
      await fetchAllData(false);
    },
    [user, servicePayments, supabase, fetchAllData]
  );

  const upsertBudget = useCallback(
    async (input: {
      category_id: string;
      month_year: string;
      limit_amount: number;
      currency: Currency;
      alert_threshold_pct: number;
    }) => {
      if (!user) return;
      const { error } = await supabase.from("budgets").upsert(
        {
          user_id: user.id,
          category_id: input.category_id,
          month_year: input.month_year,
          limit_amount: input.limit_amount,
          currency: input.currency,
          alert_threshold_pct: input.alert_threshold_pct,
        },
        { onConflict: "user_id,category_id,month_year,currency" }
      );
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      if (!user) return;
      const { error } = await supabase
        .from("budgets")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const createAccount = useCallback(
    async (input: {
      name: string;
      type: AccountType;
      currency: Currency;
      initial_balance: number;
      credit_closing_day?: number | null;
      credit_due_day?: number | null;
      color: string;
      icon: string;
    }) => {
      if (!user) return;
      const { error } = await supabase.from("accounts").insert({
        user_id: user.id,
        name: input.name.trim(),
        type: input.type,
        currency: input.currency,
        initial_balance: input.initial_balance,
        credit_closing_day: input.credit_closing_day ?? null,
        credit_due_day: input.credit_due_day ?? null,
        color: input.color,
        icon: input.icon,
      });
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const updateAccount = useCallback(
    async (id: string, patch: Partial<Account>) => {
      if (!user) return;
      const { error } = await supabase
        .from("accounts")
        .update({
          name: patch.name,
          type: patch.type,
          currency: patch.currency,
          initial_balance: patch.initial_balance,
          credit_closing_day: patch.credit_closing_day,
          credit_due_day: patch.credit_due_day,
          color: patch.color,
          icon: patch.icon,
          is_archived: patch.is_archived,
        })
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const deleteAccount = useCallback(
    async (id: string) => {
      if (!user) return;
      const { error } = await supabase
        .from("accounts")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const createCategory = useCallback(
    async (input: {
      name: string;
      type: TransactionType;
      color: string;
      icon: string;
    }) => {
      if (!user) return;
      const slug = input.name
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

      const { error } = await supabase.from("categories").insert({
        user_id: user.id,
        name: input.name.trim(),
        slug: `${slug}-${Date.now().toString(36).slice(-3)}`,
        type: input.type,
        color: input.color,
        icon: input.icon,
        is_system: false,
        sort_order: 50,
      });
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const addShoppingItem = useCallback(
    async (input: {
      name: string;
      quantity?: string;
      store?: string;
      estimated_price?: number | null;
      priority?: ShoppingPriority;
      notes?: string | null;
    }) => {
      if (!user) return;
      const cleanName = input.name.trim();
      if (!cleanName) return;
      const { data, error } = await supabase
        .from("shopping_items")
        .insert({
          user_id: user.id,
          name: cleanName,
          quantity: (input.quantity ?? "1").trim() || "1",
          store: (input.store ?? "chino").trim() || "chino",
          estimated_price:
            input.estimated_price != null && Number.isFinite(input.estimated_price)
              ? input.estimated_price
              : null,
          priority: input.priority ?? "normal",
          notes: input.notes?.trim() || null,
          is_checked: false,
        })
        .select("*")
        .single();
      if (error) throw error;
      if (data) {
        const normalized: ShoppingItem = {
          ...data,
          estimated_price:
            data.estimated_price != null ? Number(data.estimated_price) : null,
        };
        setShoppingItems((prev) => [normalized, ...prev]);
      }
    },
    [user, supabase]
  );

  const updateShoppingItem = useCallback(
    async (
      id: string,
      patch: Partial<{
        name: string;
        quantity: string;
        store: string;
        estimated_price: number | null;
        priority: ShoppingPriority;
        notes: string | null;
        is_checked: boolean;
      }>
    ) => {
      if (!user) return;
      const payload: Record<string, unknown> = {};
      if (patch.name !== undefined) payload.name = patch.name.trim();
      if (patch.quantity !== undefined)
        payload.quantity = patch.quantity.trim() || "1";
      if (patch.store !== undefined) payload.store = patch.store.trim() || "chino";
      if (patch.estimated_price !== undefined)
        payload.estimated_price = patch.estimated_price;
      if (patch.priority !== undefined) payload.priority = patch.priority;
      if (patch.notes !== undefined) payload.notes = patch.notes?.trim() || null;
      if (patch.is_checked !== undefined) {
        payload.is_checked = patch.is_checked;
        payload.checked_at = patch.is_checked ? new Date().toISOString() : null;
      }

      const { data, error } = await supabase
        .from("shopping_items")
        .update(payload)
        .eq("id", id)
        .eq("user_id", user.id)
        .select("*")
        .single();
      if (error) throw error;
      if (data) {
        const normalized: ShoppingItem = {
          ...data,
          estimated_price:
            data.estimated_price != null ? Number(data.estimated_price) : null,
        };
        setShoppingItems((prev) =>
          prev.map((item) => (item.id === id ? normalized : item))
        );
      }
    },
    [user, supabase]
  );

  const toggleShoppingItem = useCallback(
    async (id: string) => {
      if (!user) return;
      const target = shoppingItems.find((item) => item.id === id);
      if (!target) return;
      const nextChecked = !target.is_checked;
      const nextCheckedAt = nextChecked ? new Date().toISOString() : null;

      setShoppingItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, is_checked: nextChecked, checked_at: nextCheckedAt }
            : item
        )
      );

      const { error } = await supabase
        .from("shopping_items")
        .update({ is_checked: nextChecked, checked_at: nextCheckedAt })
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) {
        setShoppingItems((prev) =>
          prev.map((item) => (item.id === id ? target : item))
        );
        throw error;
      }
    },
    [user, supabase, shoppingItems]
  );

  const deleteShoppingItem = useCallback(
    async (id: string) => {
      if (!user) return;
      const snapshot = shoppingItems;
      setShoppingItems((prev) => prev.filter((item) => item.id !== id));
      const { error } = await supabase
        .from("shopping_items")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) {
        setShoppingItems(snapshot);
        throw error;
      }
    },
    [user, supabase, shoppingItems]
  );

  const clearCheckedShoppingItems = useCallback(
    async (storeFilter?: string | null) => {
      if (!user) return;
      const snapshot = shoppingItems;
      setShoppingItems((prev) =>
        prev.filter((item) => {
          if (!item.is_checked) return true;
          if (storeFilter && storeFilter !== "all") {
            return item.store !== storeFilter;
          }
          return false;
        })
      );

      let query = supabase
        .from("shopping_items")
        .delete()
        .eq("user_id", user.id)
        .eq("is_checked", true);

      if (storeFilter && storeFilter !== "all") {
        query = query.eq("store", storeFilter);
      }

      const { error } = await query;
      if (error) {
        setShoppingItems(snapshot);
        throw error;
      }
    },
    [user, supabase, shoppingItems]
  );

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      if (!user) return;
      const { error } = await supabase
        .from("user_settings")
        .update({
          usd_to_ars_rate: patch.usd_to_ars_rate,
          default_currency: patch.default_currency,
          display_name: patch.display_name,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);
      if (error) throw error;
      await fetchAllData(false);
    },
    [user, supabase, fetchAllData]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }, [supabase, router]);

  const value = useMemo<FinanceContextValue>(
    () => ({
      user,
      loading,
      refreshing,
      todayISO,
      selectedMonth,
      setSelectedMonth,
      currencyView,
      setCurrencyView,
      settings,
      accounts,
      categories,
      transactions,
      fuelLogs,
      recurringServices: hydratedServices,
      servicePayments: hydratedPayments,
      budgets: hydratedBudgets,
      shoppingItems,
      quickAddOpen,
      quickAddPreset,
      editingTransaction,
      openQuickAdd,
      openEditTransaction,
      closeQuickAdd,
      receiptScannerOpen,
      openReceiptScanner,
      closeReceiptScanner,
      refreshAll: () => fetchAllData(false),
      addTransaction,
      updateTransaction,
      deleteTransaction,
      createRecurringService,
      updateRecurringService,
      deleteRecurringService,
      markServicePaid,
      unmarkServicePaid,
      upsertBudget,
      deleteBudget,
      createAccount,
      updateAccount,
      deleteAccount,
      createCategory,
      addShoppingItem,
      updateShoppingItem,
      toggleShoppingItem,
      deleteShoppingItem,
      clearCheckedShoppingItems,
      updateSettings,
      signOut,
    }),
    [
      user,
      loading,
      refreshing,
      todayISO,
      selectedMonth,
      currencyView,
      settings,
      accounts,
      categories,
      transactions,
      fuelLogs,
      hydratedServices,
      hydratedPayments,
      hydratedBudgets,
      shoppingItems,
      quickAddOpen,
      quickAddPreset,
      editingTransaction,
      openQuickAdd,
      openEditTransaction,
      closeQuickAdd,
      receiptScannerOpen,
      openReceiptScanner,
      closeReceiptScanner,
      fetchAllData,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      createRecurringService,
      updateRecurringService,
      deleteRecurringService,
      markServicePaid,
      unmarkServicePaid,
      upsertBudget,
      deleteBudget,
      createAccount,
      updateAccount,
      deleteAccount,
      createCategory,
      addShoppingItem,
      updateShoppingItem,
      toggleShoppingItem,
      deleteShoppingItem,
      clearCheckedShoppingItems,
      updateSettings,
      signOut,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used inside FinanceProvider");
  }
  return ctx;
}
