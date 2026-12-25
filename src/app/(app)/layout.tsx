import { Suspense } from "react";
import { connection } from "next/server";
import { FinanceProvider } from "@/context/FinanceContext";
import { AppShell } from "@/components/AppShell";
import { getCurrentMonthYear, getTodayISO } from "@/lib/format";

async function DynamicAppShell({ children }: { children: React.ReactNode }) {
  await connection();
  const initialMonth = getCurrentMonthYear();
  const todayISO = getTodayISO();

  return (
    <FinanceProvider initialMonth={initialMonth} todayISO={todayISO}>
      <AppShell>{children}</AppShell>
    </FinanceProvider>
  );
}

function ShellFallback() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center">
      <div className="w-7 h-7 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
    </div>
  );
}

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <DynamicAppShell>{children}</DynamicAppShell>
    </Suspense>
  );
}
