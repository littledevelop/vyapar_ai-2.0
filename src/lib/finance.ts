export type FinancialKind = "SALE" | "PURCHASE" | "EXPENSE";

export type FinancialActivity = {
  kind: FinancialKind;
  amount: number;
  date: string;
};

export type FinancialMonth = {
  month: string;
  sales: number;
  purchases: number;
  expenses: number;
  netProfit: number;
};

export type FinancialSummary = {
  totals: {
    sales: number;
    purchases: number;
    expenses: number;
    netProfit: number;
    transactionCount: number;
  };
  monthly: FinancialMonth[];
};

export function hasRecordedCosts(summary: FinancialSummary): boolean {
  return summary.totals.purchases > 0 || summary.totals.expenses > 0;
}

export function summarizeFinancialActivities(
  activities: readonly FinancialActivity[],
): FinancialSummary {
  const totals = {
    sales: 0,
    purchases: 0,
    expenses: 0,
    netProfit: 0,
    transactionCount: activities.length,
  };
  const monthly = new Map<
    string,
    { sales: number; purchases: number; expenses: number }
  >();

  for (const activity of activities) {
    const month = activity.date.slice(0, 7);
    const monthTotals = monthly.get(month) ?? {
      sales: 0,
      purchases: 0,
      expenses: 0,
    };

    if (activity.kind === "SALE") {
      totals.sales += activity.amount;
      monthTotals.sales += activity.amount;
    } else if (activity.kind === "PURCHASE") {
      totals.purchases += activity.amount;
      monthTotals.purchases += activity.amount;
    } else {
      totals.expenses += activity.amount;
      monthTotals.expenses += activity.amount;
    }

    monthly.set(month, monthTotals);
  }

  totals.netProfit = totals.sales - totals.purchases - totals.expenses;

  return {
    totals,
    monthly: [...monthly.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, monthTotals]) => ({
        month,
        ...monthTotals,
        netProfit:
          monthTotals.sales - monthTotals.purchases - monthTotals.expenses,
      })),
  };
}
