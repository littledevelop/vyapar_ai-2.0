import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import { hasRecordedCosts, summarizeFinancialActivities } from "../lib/finance";
import { apiUrl } from "../lib/api";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Landmark,
  Mic,
  PackagePlus,
  ReceiptText,
  Send,
  Sparkles,
  Upload,
} from "lucide-react";

type Kind = "SALE" | "PURCHASE" | "EXPENSE";
type BankFlowKind = "BANK_IN" | "BANK_OUT";
type ActivityKind = Kind | BankFlowKind;
type Language = "EN" | "HI" | "GU";
type Period = "day" | "week" | "month";

type Product = {
  id: number;
  name: string;
  unit: string;
  openingStock: number;
  lowStockAt: number;
  unitCost: number | null;
  salePrice: number | null;
};

type Transaction = {
  id: number;
  kind: ActivityKind;
  amount: number;
  description: string;
  date: string;
  productId: number | null;
  quantity: number | null;
  unitPrice: number | null;
  costBasis: number | null;
  isBankImport: boolean;
};

type Bill = {
  id: string;
  shopName: string;
  date: string;
  totalAmount: number;
  category: "Sales" | "Purchase" | "Kharch";
  confidence: number;
  reviewStatus: "PENDING" | "APPROVED";
};

type CashBalance = {
  openingBalance: number;
  effectiveDate: string;
};

type OperationsData = {
  products: Product[];
  transactions: Transaction[];
  cashBalance: CashBalance;
};

type VoiceDraft = {
  kind: Kind | null;
  amount: number | null;
  description: string;
  date: string | null;
  productName: string | null;
  quantity: number | null;
  clarification: string;
};

type Activity = {
  id: string;
  kind: ActivityKind;
  amount: number;
  description: string;
  date: string;
};

type Snapshot = {
  cashFlow: {
    period: Period;
    received: number;
    paid: number;
    closingCash: number;
  };
  bankFlow: {
    received: number;
    paid: number;
  };
  totals: {
    sales: number;
    purchases: number;
    expenses: number;
    netProfit: number;
    transactionCount: number;
  };
  monthly: Array<{
    month: string;
    sales: number;
    purchases: number;
    expenses: number;
    netProfit: number;
  }>;
  inventory: Array<{
    name: string;
    stock: number;
    unit: string;
    lowStockAt: number;
    unitCost: number | null;
    salePrice: number | null;
  }>;
  productPerformance: Array<{
    name: string;
    quantitySold: number;
    salesRevenue: number;
    grossProfit: number | null;
    unitCost: number | null;
    salePrice: number | null;
  }>;
};

type SnapshotCore = Omit<Snapshot, "cashFlow" | "bankFlow">;

type StatementRow = {
  rowNumber: number;
  date: string;
  description: string;
  amount: number;
  kind: ActivityKind;
  direction: BankFlowKind;
  include: boolean;
  alreadyImported: boolean;
};

type ParsedStatementPreviewRow = Omit<
  StatementRow,
  "direction" | "include" | "alreadyImported"
> & {
  kind: BankFlowKind;
};

type StatementPreview = {
  batchId: string;
  rows: ParsedStatementPreviewRow[];
  ocrConfidence: number | null;
  ocrWarning: string | null;
  duplicateRows: {
    rowNumber: number;
    kind: ActivityKind;
  }[];
  duplicateCount: number;
};

type MunimBriefCopy = {
  eyebrow: string;
  title: string;
  period: Record<Period, string>;
  summary: (
    period: string,
    received: string,
    paid: string,
    closingCash: string,
  ) => string;
  stockHeading: string;
  lowStockTitle: (count: number) => string;
  noProducts: string;
  healthyStock: (count: number) => string;
  reviewStock: string;
  manageStock: string;
};

const munimBriefCopy: Record<Language, MunimBriefCopy> = {
  EN: {
    eyebrow: "YOUR MUNIM'S NOTE",
    title: "A clear closeout, at a glance",
    period: { day: "Today", week: "This week", month: "This month" },
    summary: (period, received, paid, closingCash) =>
      `${period}: ${received} in, ${paid} out. Closing cash ${closingCash}.`,
    stockHeading: "STOCK WATCH",
    lowStockTitle: (count) =>
      `${count} item${count === 1 ? "" : "s"} need a restock check`,
    noProducts: "Add a product to start getting low-stock alerts.",
    healthyStock: (count) =>
      `All ${count} tracked product${count === 1 ? " is" : "s are"} above the alert level.`,
    reviewStock: "Review stock",
    manageStock: "Add products",
  },
  HI: {
    eyebrow: "आज का मुनीम नोट",
    title: "दुकान का साफ़ हिसाब, एक नज़र में",
    period: { day: "आज", week: "इस सप्ताह", month: "इस महीने" },
    summary: (period, received, paid, closingCash) =>
      `${period}: ${received} आए, ${paid} गए। बंद नकद ${closingCash}।`,
    stockHeading: "स्टॉक पर नज़र",
    lowStockTitle: (count) => `${count} सामान में स्टॉक कम है`,
    noProducts: "कम-स्टॉक अलर्ट के लिए पहला प्रोडक्ट जोड़ें।",
    healthyStock: (count) => `${count} प्रोडक्ट अलर्ट सीमा से ऊपर हैं।`,
    reviewStock: "स्टॉक देखें",
    manageStock: "प्रोडक्ट जोड़ें",
  },
  GU: {
    eyebrow: "આજનો મુનીમ અહેવાલ",
    title: "દુકાનનો હિસાબ, એક નજરમાં",
    period: { day: "આજે", week: "આ અઠવાડિયે", month: "આ મહિને" },
    summary: (period, received, paid, closingCash) =>
      `${period}: ${received} મળ્યા, ${paid} ચૂકવાયા. બંધ રોકડ ${closingCash}.`,
    stockHeading: "સ્ટોક પર નજર",
    lowStockTitle: (count) => `${count} વસ્તુઓમાં સ્ટોક ઓછો છે`,
    noProducts: "લો-સ્ટોક એલર્ટ માટે પહેલું ઉત્પાદન ઉમેરો.",
    healthyStock: (count) => `${count} ઉત્પાદન એલર્ટ મર્યાદા ઉપર છે.`,
    reviewStock: "સ્ટોક તપાસો",
    manageStock: "ઉત્પાદન ઉમેરો",
  },
};

const TOKEN_KEY = "vyapar_access_token";
const LANG_KEY = "vyapar_lang";
const USER_KEY = "vyapar_user";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function storedDemoMode(): boolean {
  const profile = localStorage.getItem(USER_KEY);
  if (!profile) return false;
  try {
    const parsed: unknown = JSON.parse(profile);
    return isRecord(parsed) && parsed.isDemo === true;
  } catch (error) {
    console.error("Unable to read the saved account profile:", error);
    return false;
  }
}

function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function money(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

function stockFor(product: Product, transactions: Transaction[]): number {
  return transactions.reduce((stock, item) => {
    if (item.productId !== product.id || item.quantity === null) return stock;
    if (item.kind === "PURCHASE") return stock + item.quantity;
    if (item.kind === "SALE") return stock - item.quantity;
    return stock;
  }, product.openingStock);
}

function startOfPeriod(period: Period): string {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  if (period === "week")
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  if (period === "month") date.setDate(1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function kindFromCategory(category: Bill["category"]): Kind {
  if (category === "Sales") return "SALE";
  if (category === "Purchase") return "PURCHASE";
  return "EXPENSE";
}

function activityLabel(kind: ActivityKind): string {
  if (kind === "SALE") return "Sale";
  if (kind === "PURCHASE") return "Purchase";
  if (kind === "EXPENSE") return "Expense";
  return kind === "BANK_IN" ? "Bank received" : "Bank paid";
}

function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(apiUrl(path), { ...init, headers });
}

function isOperationsData(value: unknown): value is OperationsData {
  if (
    !isRecord(value) ||
    !Array.isArray(value.products) ||
    !Array.isArray(value.transactions) ||
    !isRecord(value.cashBalance) ||
    typeof value.cashBalance.openingBalance !== "number" ||
    typeof value.cashBalance.effectiveDate !== "string"
  ) {
    return false;
  }
  return (
    value.products.every(
      (product) =>
        isRecord(product) &&
        typeof product.id === "number" &&
        typeof product.name === "string" &&
        typeof product.unit === "string" &&
        typeof product.openingStock === "number" &&
        typeof product.lowStockAt === "number" &&
        (typeof product.unitCost === "number" || product.unitCost === null) &&
        (typeof product.salePrice === "number" || product.salePrice === null),
    ) &&
    value.transactions.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "number" &&
        (item.kind === "SALE" ||
          item.kind === "PURCHASE" ||
          item.kind === "EXPENSE" ||
          item.kind === "BANK_IN" ||
          item.kind === "BANK_OUT") &&
        typeof item.amount === "number" &&
        typeof item.description === "string" &&
        typeof item.date === "string" &&
        (typeof item.productId === "number" || item.productId === null) &&
        (typeof item.quantity === "number" || item.quantity === null) &&
        (typeof item.unitPrice === "number" || item.unitPrice === null) &&
        (typeof item.costBasis === "number" || item.costBasis === null) &&
        typeof item.isBankImport === "boolean",
    )
  );
}

function isStatementPreview(value: unknown): value is StatementPreview {
  return (
    isRecord(value) &&
    typeof value.batchId === "string" &&
    /^[a-f\d]{64}$/i.test(value.batchId) &&
    (typeof value.ocrConfidence === "number" || value.ocrConfidence === null) &&
    (typeof value.ocrWarning === "string" || value.ocrWarning === null) &&
    typeof value.duplicateCount === "number" &&
    Array.isArray(value.duplicateRows) &&
    value.duplicateRows.every(
      (row) =>
        isRecord(row) &&
        Number.isSafeInteger(row.rowNumber) &&
        (row.kind === "SALE" ||
          row.kind === "PURCHASE" ||
          row.kind === "EXPENSE" ||
          row.kind === "BANK_IN" ||
          row.kind === "BANK_OUT"),
    ) &&
    Array.isArray(value.rows) &&
    value.rows.every(
      (row) =>
        isRecord(row) &&
        Number.isSafeInteger(row.rowNumber) &&
        typeof row.date === "string" &&
        typeof row.description === "string" &&
        typeof row.amount === "number" &&
        (row.kind === "BANK_IN" || row.kind === "BANK_OUT"),
    )
  );
}

function isBills(value: unknown): value is Bill[] {
  return (
    Array.isArray(value) &&
    value.every(
      (bill) =>
        isRecord(bill) &&
        typeof bill.id === "string" &&
        typeof bill.shopName === "string" &&
        typeof bill.date === "string" &&
        typeof bill.totalAmount === "number" &&
        typeof bill.confidence === "number" &&
        (bill.reviewStatus === "PENDING" || bill.reviewStatus === "APPROVED") &&
        (bill.category === "Sales" ||
          bill.category === "Purchase" ||
          bill.category === "Kharch"),
    )
  );
}

function isVoiceDraft(value: unknown): value is VoiceDraft {
  return (
    isRecord(value) &&
    (value.kind === null ||
      value.kind === "SALE" ||
      value.kind === "PURCHASE" ||
      value.kind === "EXPENSE") &&
    (value.amount === null ||
      (typeof value.amount === "number" && Number.isFinite(value.amount))) &&
    typeof value.description === "string" &&
    (value.date === null || typeof value.date === "string") &&
    (value.productName === null || typeof value.productName === "string") &&
    (value.quantity === null ||
      (typeof value.quantity === "number" &&
        Number.isFinite(value.quantity))) &&
    typeof value.clarification === "string"
  );
}

export default function Operations() {
  const [isDemo] = useState(storedDemoMode);
  const [language, setLanguage] = useState<Language>(() => {
    const savedLanguage = localStorage.getItem(LANG_KEY);
    return savedLanguage === "EN" ||
      savedLanguage === "HI" ||
      savedLanguage === "GU"
      ? savedLanguage
      : "EN";
  });
  const [period, setPeriod] = useState<Period>("day");
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [cashBalance, setCashBalance] = useState<CashBalance>({
    openingBalance: 0,
    effectiveDate: today(),
  });
  const [balanceAmount, setBalanceAmount] = useState("0");
  const [balanceDate, setBalanceDate] = useState(today);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [balanceBusy, setBalanceBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [copilotError, setCopilotError] = useState("");
  const [kind, setKind] = useState<Kind>("SALE");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [transactionDate, setTransactionDate] = useState(today);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [productName, setProductName] = useState("");
  const [openingStock, setOpeningStock] = useState("0");
  const [unit, setUnit] = useState("");
  const [lowStockAt, setLowStockAt] = useState("5");
  const [productUnitCost, setProductUnitCost] = useState("");
  const [productSalePrice, setProductSalePrice] = useState("");
  const [priceEdits, setPriceEdits] = useState<
    Record<number, { unitCost: string; salePrice: string }>
  >({});
  const [priceSavingId, setPriceSavingId] = useState<number | null>(null);
  const [unitPrice, setUnitPrice] = useState("");
  const [statementRows, setStatementRows] = useState<StatementRow[]>([]);
  const [statementBatchId, setStatementBatchId] = useState("");
  const [statementConfidence, setStatementConfidence] = useState<number | null>(
    null,
  );
  const [statementWarning, setStatementWarning] = useState("");
  const [statementBusy, setStatementBusy] = useState(false);
  const [statementImportBusy, setStatementImportBusy] = useState(false);
  const [statementError, setStatementError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [draft, setDraft] = useState<VoiceDraft | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [copilotBusy, setCopilotBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      window.location.replace("/app");
      return () => {
        active = false;
      };
    }

    void Promise.all([
      apiFetch("/api/operations").then(async (response) => {
        const body: unknown = await response.json();
        if (
          !response.ok ||
          !isRecord(body) ||
          body.success !== true ||
          !isOperationsData(body.data)
        ) {
          throw new Error(
            isRecord(body) && typeof body.message === "string"
              ? body.message
              : "Unable to load transactions and inventory.",
          );
        }
        return body.data;
      }),
      apiFetch("/api/bills").then(async (response) => {
        const body: unknown = await response.json();
        if (
          !response.ok ||
          !isRecord(body) ||
          body.success !== true ||
          !isBills(body.data)
        ) {
          throw new Error(
            isRecord(body) && typeof body.message === "string"
              ? body.message
              : "Unable to load bills.",
          );
        }
        return body.data;
      }),
    ])
      .then(([operations, savedBills]) => {
        if (!active) return;
        setProducts(operations.products);
        setTransactions(operations.transactions);
        setCashBalance(operations.cashBalance);
        setBalanceAmount(String(operations.cashBalance.openingBalance));
        setBalanceDate(operations.cashBalance.effectiveDate);
        setBills(savedBills);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        console.error("Unable to load cash flow and inventory:", loadError);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load business data.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activities = useMemo<Activity[]>(
    () =>
      [
        ...transactions.map((item) => ({
          id: `transaction-${item.id}`,
          kind: item.kind,
          amount: item.amount,
          description: item.description,
          date: item.date,
        })),

        ...bills
          .filter((bill) => bill.reviewStatus === "APPROVED")
          .map((bill) => ({
            id: `bill-${bill.id}`,
            kind: kindFromCategory(bill.category),
            amount: bill.totalAmount,
            description: bill.shopName,
            date: bill.date,
          })),
      ].sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, bills],
  );

  const periodActivities = activities.filter(
    (item) => item.date >= startOfPeriod(period) && item.date <= today(),
  );
  const received = periodActivities
    .filter((item) => item.kind === "SALE" || item.kind === "BANK_IN")
    .reduce((sum, item) => sum + item.amount, 0);
  const paid = periodActivities
    .filter((item) => item.kind !== "SALE" && item.kind !== "BANK_IN")
    .reduce((sum, item) => sum + item.amount, 0);
  const periodStartDate = startOfPeriod(period);
  const movementBetween = (from: string, to: string): number =>
    activities
      .filter((item) => item.date >= from && item.date < to)
      .reduce(
        (sum, item) =>
          sum +
          (item.kind === "SALE" || item.kind === "BANK_IN"
            ? item.amount
            : -item.amount),
        0,
      );
  const openingCash =
    periodStartDate >= cashBalance.effectiveDate
      ? cashBalance.openingBalance +
        movementBetween(cashBalance.effectiveDate, periodStartDate)
      : cashBalance.openingBalance -
        movementBetween(periodStartDate, cashBalance.effectiveDate);
  const closingCash = openingCash + received - paid;

  const snapshotCore = useMemo<SnapshotCore>(() => {
    const financialActivities = activities.filter(
      (item): item is Activity & { kind: Kind } =>
        item.kind === "SALE" ||
        item.kind === "PURCHASE" ||
        item.kind === "EXPENSE",
    );
    const financialSummary = summarizeFinancialActivities(financialActivities);
    const productSales = new Map<
      number,
      {
        name: string;
        quantitySold: number;
        salesRevenue: number;
        grossProfit: number;
        hasUncostedSales: boolean;
        unitCost: number | null;
        salePrice: number | null;
      }
    >();
    for (const transaction of transactions) {
      if (transaction.kind !== "SALE" || transaction.productId === null)
        continue;
      const product = products.find(
        (item) => item.id === transaction.productId,
      );
      if (!product) continue;
      const performance = productSales.get(product.id) ?? {
        name: product.name,
        quantitySold: 0,
        salesRevenue: 0,
        grossProfit: 0,
        hasUncostedSales: false,
        unitCost: product.unitCost,
        salePrice: product.salePrice,
      };
      performance.quantitySold += transaction.quantity ?? 0;
      performance.salesRevenue += transaction.amount;
      if (transaction.quantity === null || transaction.costBasis === null) {
        performance.hasUncostedSales = true;
      } else {
        performance.grossProfit +=
          transaction.amount - transaction.quantity * transaction.costBasis;
      }
      productSales.set(product.id, performance);
    }
    return {
      totals: financialSummary.totals,
      monthly: financialSummary.monthly,
      inventory: products.slice(0, 100).map((product) => ({
        name: product.name,
        stock: stockFor(product, transactions),
        unit: product.unit,
        lowStockAt: product.lowStockAt,
        unitCost: product.unitCost,
        salePrice: product.salePrice,
      })),
      productPerformance: [...productSales.values()]
        .map(({ hasUncostedSales, ...product }) => ({
          ...product,
          grossProfit: hasUncostedSales ? null : product.grossProfit,
        }))
        .sort((a, b) => b.salesRevenue - a.salesRevenue)
        .slice(0, 50),
    };
  }, [activities, products, transactions]);
  const bankImportedTransactions = transactions.filter(
    (transaction) => transaction.isBankImport,
  );
  const snapshot: Snapshot = {
    ...snapshotCore,
    cashFlow: {
      period,
      received,
      paid,
      closingCash,
    },
    bankFlow: {
      received: bankImportedTransactions
        .filter(
          (transaction) =>
            transaction.kind === "SALE" || transaction.kind === "BANK_IN",
        )
        .reduce((sum, transaction) => sum + transaction.amount, 0),
      paid: bankImportedTransactions
        .filter(
          (transaction) =>
            transaction.kind !== "SALE" && transaction.kind !== "BANK_IN",
        )
        .reduce((sum, transaction) => sum + transaction.amount, 0),
    },
  };
  const hasFinancialCostData = hasRecordedCosts(snapshot);
  const briefCopy = munimBriefCopy[language];
  const lowStockProducts = snapshot.inventory.filter(
    (product) => product.stock <= product.lowStockAt,
  );
  const stockStatus = lowStockProducts.length
    ? briefCopy.lowStockTitle(lowStockProducts.length)
    : snapshot.inventory.length
      ? briefCopy.healthyStock(snapshot.inventory.length)
      : briefCopy.noProducts;
  const stockNames = lowStockProducts
    .slice(0, 3)
    .map((product) => `${product.name} (${product.stock} ${product.unit})`)
    .join(" · ");
  const additionalLowStockCount = lowStockProducts.length - 3;

  const previewStatement = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatementError("");
    setStatementRows([]);
    setStatementBatchId("");
    setStatementConfidence(null);
    setStatementWarning("");
    setStatementBusy(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await apiFetch("/api/bank-statement/preview", {
        method: "POST",
        body: formData,
      });
      const body: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(body) ||
        body.success !== true ||
        !isStatementPreview(body.data)
      ) {
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to read this bank statement.",
        );
      }
      setStatementBatchId(body.data.batchId);
      setStatementConfidence(body.data.ocrConfidence);
      setStatementWarning(body.data.ocrWarning ?? "");
      setStatementBatchId(body.data.batchId);
      setStatementConfidence(body.data.ocrConfidence);

      const savedCategories = new Map(
        body.data.duplicateRows.map((row) => [row.rowNumber, row.kind]),
      );

      const duplicateCount = body.data.duplicateCount;
      const totalRows = body.data.rows.length;

      const duplicateMessage =
        duplicateCount > 0
          ? duplicateCount === totalRows
            ? `This bank statement has already been imported. All ${totalRows} transactions were previously imported. No duplicate entries will be added.`
            : `${duplicateCount} of ${totalRows} transactions were already imported. Their saved categories have been restored.`
          : "";

      setStatementWarning(
        [body.data.ocrWarning, duplicateMessage].filter(Boolean).join(" "),
      );

      setStatementRows(
        body.data.rows.map((row) => {
          const savedKind = savedCategories.get(row.rowNumber);
          const alreadyImported = savedKind !== undefined;

          return {
            ...row,
            direction: row.kind,
            kind: savedKind ?? row.kind,
            include: !alreadyImported,
            alreadyImported,
          };
        }),
      );
    } catch (previewError) {
      console.error("Unable to preview bank statement:", previewError);
      setStatementError(
        previewError instanceof Error
          ? previewError.message
          : "Unable to read this bank statement.",
      );
    } finally {
      setStatementBusy(false);
      event.target.value = "";
    }
  };

  const importStatement = async (): Promise<void> => {
    const rows = statementRows.filter(
      (row) => row.include && !row.alreadyImported,
    );

    if (!statementBatchId || rows.length === 0) {
      setStatementError("Select at least one valid statement row to import.");
      return;
    }
    setStatementError("");
    setStatementImportBusy(true);
    try {
      const response = await apiFetch("/api/bank-statement/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchId: statementBatchId,
          rows: rows.map((row) => ({
            rowNumber: row.rowNumber,
            date: row.date,
            description: row.description,
            amount: row.amount,
            kind: row.kind,
            direction: row.direction,
          })),
        }),
      });
      const body: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(body) ||
        body.success !== true ||
        !isRecord(body.data) ||
        typeof body.data.imported !== "number" ||
        typeof body.data.duplicates !== "number"
      ) {
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to import the reviewed statement.",
        );
      }
      const refreshedResponse = await apiFetch("/api/operations");
      const refreshed: unknown = await refreshedResponse.json();
      if (
        !refreshedResponse.ok ||
        !isRecord(refreshed) ||
        !isOperationsData(refreshed.data)
      ) {
        throw new Error(
          "Statement imported, but updated cash-flow data could not be reloaded.",
        );
      }
      setProducts(refreshed.data.products);
      setTransactions(refreshed.data.transactions);
      setStatementRows([]);
      setStatementBatchId("");
      setStatementConfidence(null);
      setStatementWarning("");
      setNotice(
        `Imported ${body.data.imported} statement rows; skipped ${body.data.duplicates} already imported. Only rows classified as sales, purchases, or expenses affect financial analytics; inventory changes only through product-linked transactions.`,
      );
    } catch (importError) {
      console.error("Unable to import reviewed bank statement:", importError);
      setStatementError(
        importError instanceof Error
          ? importError.message
          : "Unable to import the reviewed statement.",
      );
    } finally {
      setStatementImportBusy(false);
    }
  };

  const saveCashBalance = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError("");
    const parsedAmount = Number(balanceAmount);
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount < 0 ||
      parsedAmount > 999_999_999_999.99 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(balanceDate)
    ) {
      setError("Enter a valid starting cash amount and effective date.");
      return;
    }

    setBalanceBusy(true);
    try {
      const response = await apiFetch("/api/cash-balance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          openingBalance: parsedAmount,
          effectiveDate: balanceDate,
        }),
      });
      const body: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(body) ||
        body.success !== true ||
        !isRecord(body.data) ||
        typeof body.data.openingBalance !== "number" ||
        typeof body.data.effectiveDate !== "string"
      ) {
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to save the starting cash balance.",
        );
      }
      setCashBalance({
        openingBalance: body.data.openingBalance,
        effectiveDate: body.data.effectiveDate,
      });
      setNotice("Starting cash balance saved.");
    } catch (saveError) {
      console.error("Unable to save starting cash balance:", saveError);
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save the starting cash balance.",
      );
    } finally {
      setBalanceBusy(false);
    }
  };

  const saveTransaction = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError("");
    setNotice("");
    const parsedAmount = Number(amount);
    const parsedQuantity = quantity.trim() ? Number(quantity) : null;
    const parsedProductId = productId ? Number(productId) : null;
    const parsedUnitPrice =
      parsedProductId !== null && unitPrice.trim() ? Number(unitPrice) : null;
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      !description.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ||
      (parsedProductId === null) !== (parsedQuantity === null) ||
      (parsedQuantity !== null &&
        (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0)) ||
      (parsedProductId !== null &&
        (parsedUnitPrice === null ||
          !Number.isFinite(parsedUnitPrice) ||
          parsedUnitPrice <= 0)) ||
      (kind === "EXPENSE" && parsedProductId !== null)
    ) {
      setError(
        "Enter a valid amount, description, date, and matching product quantity.",
      );
      return;
    }

    setBusy(true);
    try {
      const response = await apiFetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          amount: parsedAmount,
          description: description.trim(),
          date: transactionDate,
          productId: parsedProductId,
          quantity: parsedQuantity,
          unitPrice: parsedUnitPrice,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok)
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to save transaction.",
        );
      setAmount("");
      setDescription("");
      setQuantity("");
      setUnitPrice("");
      const refreshed: unknown = await (
        await apiFetch("/api/operations")
      ).json();
      if (!isRecord(refreshed) || !isOperationsData(refreshed.data))
        throw new Error(
          "Transaction saved, but updated totals could not be loaded.",
        );
      setProducts(refreshed.data.products);
      setTransactions(refreshed.data.transactions);
      setNotice("Transaction saved.");
    } catch (saveError) {
      console.error("Unable to save transaction:", saveError);
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save transaction.",
      );
    } finally {
      setBusy(false);
    }
  };

  const addProduct = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setError("");
    const stock = Number(openingStock);
    const lowAt = Number(lowStockAt);
    const parsedUnitCost = productUnitCost.trim()
      ? Number(productUnitCost)
      : null;
    const parsedSalePrice = productSalePrice.trim()
      ? Number(productSalePrice)
      : null;
    if (
      !productName.trim() ||
      !unit.trim() ||
      !Number.isFinite(stock) ||
      stock < 0 ||
      !Number.isFinite(lowAt) ||
      lowAt < 0 ||
      (parsedUnitCost !== null &&
        (!Number.isFinite(parsedUnitCost) || parsedUnitCost <= 0)) ||
      (parsedSalePrice !== null &&
        (!Number.isFinite(parsedSalePrice) || parsedSalePrice <= 0))
    ) {
      setError("Enter a product name, unit, and valid stock values.");
      return;
    }
    setBusy(true);
    try {
      const response = await apiFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: productName.trim(),
          unit: unit.trim(),
          openingStock: stock,
          lowStockAt: lowAt,
          unitCost: parsedUnitCost,
          salePrice: parsedSalePrice,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok)
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to add product.",
        );
      const refreshed: unknown = await (
        await apiFetch("/api/operations")
      ).json();
      if (!isRecord(refreshed) || !isOperationsData(refreshed.data))
        throw new Error("Product saved, but inventory could not be reloaded.");
      setProducts(refreshed.data.products);
      setTransactions(refreshed.data.transactions);
      setProductName("");
      setUnit("");
      setOpeningStock("0");
      setProductUnitCost("");
      setProductSalePrice("");
      setNotice("Product added.");
    } catch (saveError) {
      console.error("Unable to add inventory product:", saveError);
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to add product.",
      );
    } finally {
      setBusy(false);
    }
  };

  const saveProductPrices = async (product: Product): Promise<void> => {
    const edits = priceEdits[product.id] ?? {
      unitCost: product.unitCost === null ? "" : String(product.unitCost),
      salePrice: product.salePrice === null ? "" : String(product.salePrice),
    };
    const nextUnitCost = edits.unitCost.trim() ? Number(edits.unitCost) : null;
    const nextSalePrice = edits.salePrice.trim()
      ? Number(edits.salePrice)
      : null;
    if (
      (nextUnitCost !== null &&
        (!Number.isFinite(nextUnitCost) || nextUnitCost <= 0)) ||
      (nextSalePrice !== null &&
        (!Number.isFinite(nextSalePrice) || nextSalePrice <= 0))
    ) {
      setError("Enter a valid purchase cost and selling price.");
      return;
    }

    setError("");
    setPriceSavingId(product.id);
    try {
      const response = await apiFetch(`/api/products/${product.id}/prices`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitCost: nextUnitCost,
          salePrice: nextSalePrice,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok || !isRecord(body) || body.success !== true) {
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to update product prices.",
        );
      }
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id
            ? { ...item, unitCost: nextUnitCost, salePrice: nextSalePrice }
            : item,
        ),
      );
      setPriceEdits((current) => ({
        ...current,
        [product.id]: {
          unitCost: nextUnitCost === null ? "" : String(nextUnitCost),
          salePrice: nextSalePrice === null ? "" : String(nextSalePrice),
        },
      }));
      setNotice(`Prices updated for ${product.name}.`);
    } catch (priceError) {
      console.error("Unable to update product prices:", priceError);
      setError(
        priceError instanceof Error
          ? priceError.message
          : "Unable to update product prices.",
      );
    } finally {
      setPriceSavingId(null);
    }
  };

  const applyDraft = (): void => {
    if (!draft) return;
    if (draft.kind) setKind(draft.kind);
    setAmount(draft.amount === null ? "" : String(draft.amount));
    setDescription(draft.description || draft.productName || "");
    setTransactionDate(draft.date ?? today());
    const product = draft.productName
      ? products.find(
          (item) =>
            item.name.toLowerCase() === draft.productName?.toLowerCase(),
        )
      : undefined;
    setProductId(product ? String(product.id) : "");
    setQuantity(
      product && draft.quantity !== null ? String(draft.quantity) : "",
    );
    setNotice("Draft filled in. Review each field before saving.");
  };

  const prepareVoiceDraft = async (): Promise<void> => {
    if (!transcript.trim()) return;
    setVoiceBusy(true);
    setVoiceError("");
    try {
      const response = await apiFetch("/api/voice-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: transcript.trim(),
          language:
            language === "GU" ? "gu-IN" : language === "HI" ? "hi-IN" : "en-IN",
          products: products.map((product) => product.name).slice(0, 50),
        }),
      });
      const body: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(body) ||
        body.success !== true ||
        !isVoiceDraft(body.data)
      ) {
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to prepare a voice transaction.",
        );
      }
      setDraft(body.data);
    } catch (voiceError) {
      console.error("Unable to prepare voice transaction:", voiceError);
      setVoiceError(
        voiceError instanceof Error
          ? voiceError.message
          : "Unable to prepare a voice transaction.",
      );
    } finally {
      setVoiceBusy(false);
    }
  };

  const askCopilot = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    setCopilotBusy(true);
    setAnswer("");
    setCopilotError("");
    try {
      const response = await apiFetch("/api/business-health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim(), language, snapshot }),
      });
      const body: unknown = await response.json();
      if (
        !response.ok ||
        !isRecord(body) ||
        body.success !== true ||
        !isRecord(body.data) ||
        typeof body.data.answer !== "string"
      ) {
        throw new Error(
          isRecord(body) && typeof body.message === "string"
            ? body.message
            : "Unable to answer this business question.",
        );
      }
      setAnswer(body.data.answer);
    } catch (copilotError) {
      console.error("Business Health Copilot request failed:", copilotError);
      setCopilotError(
        copilotError instanceof Error
          ? copilotError.message
          : "Unable to answer this business question.",
      );
    } finally {
      setCopilotBusy(false);
    }
  };

  const startSpeech = (): void => {
    type Recognition = {
      lang: string;
      interimResults: boolean;
      onresult:
        | ((event: {
            results: ArrayLike<ArrayLike<{ transcript: string }>>;
          }) => void)
        | null;
      onerror: (() => void) | null;
      start(): void;
    };
    type SpeechWindow = Window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const target = window as SpeechWindow;
    const Speech = target.SpeechRecognition ?? target.webkitSpeechRecognition;
    if (!Speech) {
      setError(
        "Speech recognition is not available in this browser. You can type the transcript.",
      );
      return;
    }
    const recognition = new Speech();
    recognition.lang =
      language === "GU" ? "gu-IN" : language === "HI" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      setTranscript(
        Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join(" ")
          .trim(),
      );
    };
    recognition.onerror = () =>
      setError(
        "Speech recognition failed. Check microphone permission and try again.",
      );
    recognition.start();
  };

  const periodLabel =
    period === "day" ? "Today" : period === "week" ? "This week" : "This month";
  const selectedStatementRows = statementRows.filter((row) => row.include);
  const statementMoneyIn = selectedStatementRows
    .filter((row) => row.direction === "BANK_IN")
    .reduce((sum, row) => sum + row.amount, 0);
  const statementMoneyOut = selectedStatementRows
    .filter((row) => row.direction === "BANK_OUT")
    .reduce((sum, row) => sum + row.amount, 0);

  return (
    <main className="min-h-screen bg-[#f3f6f4] text-[#132c27]">
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-10">
        <header className="mb-7 flex flex-col gap-5 rounded-3xl border border-white bg-white/90 p-4 shadow-sm shadow-slate-900/5 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#123b35] text-white shadow-lg shadow-emerald-950/15">
              <ReceiptText aria-hidden="true" className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16866f]">
                Vyapar AI · Digital Munim
              </p>
              <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
                Cash flow &amp; inventory
              </h1>
              <p className="mt-1 hidden text-sm text-slate-500 sm:block">
                Your business, clearer by the day.
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              to="/app"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:border-[#16866f] hover:bg-[#f2f8f4] hover:text-[#123b35]"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Bills dashboard
            </Link>
            <label className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 sm:justify-start">
              <span>Language</span>
              <select
                value={language}
                onChange={(event) => {
                  const next = event.target.value as Language;
                  setLanguage(next);
                  localStorage.setItem(LANG_KEY, next);
                }}
                className="max-w-40 rounded-lg border-0 bg-transparent py-2 font-bold text-[#123b35] outline-none focus:ring-2 focus:ring-[#16866f]/30"
              >
                <option value="EN">English</option>
                <option value="HI">हिन्दी</option>
                <option value="GU">ગુજરાતી</option>
              </select>
            </label>
          </div>
        </header>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
          >
            {notice}
          </p>
        )}
        {isDemo && (
          <p
            role="status"
            className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-900"
          >
            Read-only demo workspace. You can explore cash flow and inventory,
            but changes cannot be saved.
          </p>
        )}
        {loading ? (
          <div
            className="rounded-3xl border border-slate-200 bg-white p-12 text-center text-slate-600 shadow-sm"
            role="status"
          >
            <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-4 border-[#d7e9df] border-t-[#16866f]" />
            <p className="mt-4 font-semibold">
              Preparing your business overview…
            </p>
          </div>
        ) : (
          <>
            <section className="mb-7 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#123b35] via-[#174b41] to-[#0d302a] p-5 text-white shadow-xl shadow-emerald-950/15 sm:p-7 lg:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-200/80">
                    Business overview
                  </p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
                    Cash flow
                    <span className="ml-2 text-base font-semibold text-emerald-100/80">
                      · {periodLabel}
                    </span>
                  </h2>
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-2xl bg-black/15 p-1">
                  {(["day", "week", "month"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPeriod(value)}
                      aria-pressed={period === value}
                      className={`min-h-10 rounded-xl px-4 text-sm font-bold capitalize transition ${period === value ? "bg-white text-[#123b35] shadow-sm" : "text-emerald-50/80 hover:bg-white/10 hover:text-white"}`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-5 grid gap-4 rounded-2xl border border-white/15 border-l-4 border-l-amber-300 bg-white/[0.08] p-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] sm:items-center sm:px-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-300/15 text-amber-200">
                    <Sparkles aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-amber-200">
                      {briefCopy.eyebrow}
                    </p>
                    <h3 className="mt-1 text-base font-black tracking-tight text-white">
                      {briefCopy.title}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-emerald-50/90">
                      {briefCopy.summary(
                        briefCopy.period[period],
                        money(received),
                        money(paid),
                        money(closingCash),
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-3 border-t border-white/15 pt-4 sm:flex-row sm:items-center sm:justify-between sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                  <div className="min-w-0">
                    <p className="text-[11px] font-black uppercase tracking-[0.16em] text-emerald-200/80">
                      {briefCopy.stockHeading}
                    </p>
                    <p className="mt-1 text-sm font-bold text-white">
                      {stockStatus}
                    </p>
                    {stockNames && (
                      <p className="mt-1 break-words text-xs leading-5 text-emerald-50/80">
                        {stockNames}
                        {additionalLowStockCount > 0 &&
                          ` · +${additionalLowStockCount}`}
                      </p>
                    )}
                  </div>
                  <a
                    href="#inventory"
                    className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-300 px-3 text-xs font-black text-[#123b35] transition hover:bg-amber-200 focus:outline-none focus:ring-4 focus:ring-amber-200/30"
                  >
                    {lowStockProducts.length
                      ? briefCopy.reviewStock
                      : briefCopy.manageStock}
                    <ArrowDownRight aria-hidden="true" className="h-4 w-4" />
                  </a>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <Summary dark label="Opening cash" value={money(openingCash)} />
                <Summary dark label="Money received" value={money(received)} />
                <Summary dark label="Money paid" value={money(paid)} />
                <Summary
                  dark
                  label="Net cash flow"
                  value={money(received - paid)}
                />
                <Summary dark label="Closing cash" value={money(closingCash)} />
              </div>
              <form
                onSubmit={(event) => void saveCashBalance(event)}
                className="mt-5 grid gap-3 rounded-2xl border border-white/60 bg-white p-4 text-slate-900 shadow-sm sm:grid-cols-2 sm:items-end lg:grid-cols-[1fr_1fr_auto]"
              >
                <label className="text-base font-semibold">
                  Starting cash (₹)
                  <input
                    type="number"
                    min="0"
                    max="999999999999.99"
                    step="0.01"
                    required
                    value={balanceAmount}
                    onChange={(event) => setBalanceAmount(event.target.value)}
                    className="mt-1 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                </label>
                <label className="text-base font-semibold">
                  Balance effective date
                  <input
                    type="date"
                    required
                    value={balanceDate}
                    onChange={(event) => setBalanceDate(event.target.value)}
                    className="mt-1 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                </label>
                <button
                  disabled={balanceBusy}
                  className="min-h-11 rounded-xl bg-[#123b35] px-4 py-2.5 font-bold text-white transition hover:bg-[#19584e] focus:outline-none focus:ring-4 focus:ring-[#16866f]/20 disabled:cursor-wait disabled:opacity-50"
                >
                  {balanceBusy ? "Saving…" : "Save starting balance"}
                </button>
                <p className="text-xs leading-5 text-slate-500 sm:col-span-2 lg:col-span-3">
                  Enter the cash available at the start of this date. Opening
                  and closing balances carry forward from recorded bills and
                  transactions.
                </p>
              </form>
            </section>

            <section className="mb-7 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.03] sm:p-7">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16866f]">
                    Performance
                  </p>
                  <h2 className="mt-1 text-xl font-black tracking-tight sm:text-2xl">
                    Financial analytics
                  </h2>
                </div>
                <p className="text-sm text-slate-500">
                  A simple view of your recorded business activity
                </p>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Summary label="Revenue" value={money(snapshot.totals.sales)} />
                <Summary
                  label="Purchases"
                  value={money(snapshot.totals.purchases)}
                />
                <Summary
                  label="Expenses"
                  value={money(snapshot.totals.expenses)}
                />
                <Summary
                  label="Estimated net result"
                  value={
                    hasFinancialCostData
                      ? money(snapshot.totals.netProfit)
                      : "Not enough data"
                  }
                />
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                All recorded time · calculated as revenue − purchases −
                expenses. This simple cash-basis estimate is not a formal
                accounting profit calculation because inventory cost is deducted
                when purchased.
              </p>
              <div className="mt-7 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold">Monthly performance</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Revenue vs. purchases and expenses
                  </p>
                </div>
                <div className="flex gap-4 text-sm font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#16866f]" />
                    Revenue
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Outflow
                  </span>
                </div>
              </div>
              <div className="mt-4 space-y-3">
                {snapshot.monthly.map((month) => {
                  const largest = Math.max(
                    month.sales,
                    month.purchases + month.expenses,
                    1,
                  );
                  return (
                    <div
                      key={month.month}
                      className="grid gap-2 rounded-2xl bg-[#f7faf8] p-3 text-base sm:grid-cols-[5rem_1fr_12rem] sm:items-center sm:px-4"
                    >
                      <span className="font-bold text-slate-700">
                        {month.month}
                      </span>
                      <div className="space-y-1">
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#16866f] transition-[width] duration-500"
                            style={{
                              width: `${Math.min(100, (month.sales / largest) * 100)}%`,
                            }}
                          />
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-[width] duration-500"
                            style={{
                              width: `${Math.min(100, ((month.purchases + month.expenses) / largest) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                      <span
                        className={
                          month.netProfit < 0
                            ? "font-bold text-red-700"
                            : "font-bold text-emerald-800"
                        }
                      >
                        Est. result {money(month.netProfit)}
                      </span>
                    </div>
                  );
                })}
                {snapshot.monthly.length === 0 && (
                  <p className="text-sm text-slate-500">
                    Monthly trends appear after you save bills or transactions.
                  </p>
                )}
              </div>
              <div className="mt-7 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="font-bold">Top products by recorded sales</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Based on linked sales and the average cost recorded at sale
                    time. Missing cost data is never guessed.
                  </p>
                </div>
              </div>
              <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100 px-4">
                {snapshot.productPerformance.slice(0, 5).map((product) => (
                  <div
                    key={product.name}
                    className="flex flex-wrap justify-between gap-2 py-2 text-sm"
                  >
                    <span>
                      <span className="font-semibold">
                        {product.name} · {product.quantitySold} sold
                      </span>
                      <span className="block text-xs text-slate-500">
                        Sales {money(product.salesRevenue)} · Gross profit{" "}
                        {product.grossProfit === null
                          ? "cost not recorded"
                          : money(product.grossProfit)}
                      </span>
                    </span>
                  </div>
                ))}
                {snapshot.productPerformance.length === 0 && (
                  <p className="py-2 text-sm text-slate-500">
                    Link sales to products to see top sellers.
                  </p>
                )}
              </div>
            </section>

            <section className="mb-7 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.03] sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8f4ed] text-[#176b58]">
                    <Landmark aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-lg font-black tracking-tight sm:text-xl">
                      Bank statement insights
                    </h2>
                    <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
                      Upload a CSV, PDF, or clear photo. Check every extracted
                      row before import. You can classify a row for reports or
                      keep it as cash-only if it is a transfer or unclear.
                    </p>
                  </div>
                </div>
                <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#123b35] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#19584e] focus-within:ring-4 focus-within:ring-[#16866f]/20">
                  <Upload aria-hidden="true" className="h-4 w-4" />
                  {statementBusy ? "Reading statement…" : "Choose statement"}
                  <input
                    type="file"
                    accept=".csv,.pdf,.jpg,.jpeg,.png,.webp"
                    disabled={statementBusy || statementImportBusy}
                    onChange={(event) => void previewStatement(event)}
                    className="sr-only"
                  />
                </label>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                File is processed for preview and not saved. Only rows you
                confirm are added. Check for transactions already recorded
                manually; identical re-uploads are skipped.
              </p>
              {statementConfidence !== null && (
                <p className="mt-2 text-xs font-semibold text-amber-800">
                  OCR confidence: {statementConfidence}% · verify dates,
                  descriptions, amounts and direction.
                </p>
              )}
              {statementWarning && (
                <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                  {statementWarning}
                </p>
              )}
              {statementError && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800"
                >
                  {statementError}
                </p>
              )}
              {statementRows.length > 0 && (
                <div className="mt-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-700">
                      Review {statementRows.length} extracted rows · select the
                      rows to import
                    </p>
                    <button
                      type="button"
                      onClick={() => void importStatement()}
                      disabled={
                        isDemo ||
                        statementImportBusy ||
                        !statementRows.some(
                          (row) => row.include && !row.alreadyImported,
                        )
                      }
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#16866f] px-4 text-sm font-bold text-white transition hover:bg-[#126e5b] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                      {statementImportBusy ? "Importing…" : "Import selected"}
                    </button>
                  </div>
                  <div className="mb-3 grid gap-2 text-sm sm:grid-cols-3">
                    <p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-900">
                      Selected money in: {money(statementMoneyIn)}
                    </p>
                    <p className="rounded-xl bg-amber-50 p-3 font-semibold text-amber-900">
                      Selected money out: {money(statementMoneyOut)}
                    </p>
                    <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
                      “Sale”, “Purchase”, or “Expense” updates financial
                      analytics. Use cash-only for transfers and uncertain rows.
                    </p>
                  </div>
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="min-w-[760px] w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Import</th>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Details</th>
                          <th className="px-3 py-2">Amount (₹)</th>
                          <th className="px-3 py-2">Report category</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {statementRows.map((row, index) => (
                          <tr key={`${row.rowNumber}-${index}`}>
                            <td className="px-3 py-2">
                              <input
                                aria-label={`Import statement row ${row.rowNumber}`}
                                type="checkbox"
                                checked={row.include}
                                disabled={row.alreadyImported}
                                onChange={(event) =>
                                  setStatementRows((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? {
                                            ...item,
                                            include: event.target.checked,
                                          }
                                        : item,
                                    ),
                                  )
                                }
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                aria-label={`Date for row ${row.rowNumber}`}
                                type="date"
                                value={row.date}
                                onChange={(event) =>
                                  setStatementRows((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? { ...item, date: event.target.value }
                                        : item,
                                    ),
                                  )
                                }
                                className="min-h-9 rounded-lg border border-slate-200 px-2"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                aria-label={`Description for row ${row.rowNumber}`}
                                maxLength={255}
                                value={row.description}
                                onChange={(event) =>
                                  setStatementRows((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? {
                                            ...item,
                                            description: event.target.value,
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="min-h-9 w-full min-w-48 rounded-lg border border-slate-200 px-2"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                aria-label={`Amount for row ${row.rowNumber}`}
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={row.amount}
                                onChange={(event) =>
                                  setStatementRows((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? {
                                            ...item,
                                            amount: Number(event.target.value),
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="min-h-9 w-32 rounded-lg border border-slate-200 px-2"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <select
                                aria-label={`Direction for row ${row.rowNumber}`}
                                value={row.kind}
                                disabled={row.alreadyImported}
                                onChange={(event) =>
                                  setStatementRows((current) =>
                                    current.map((item, itemIndex) =>
                                      itemIndex === index
                                        ? {
                                            ...item,
                                            kind: event.target
                                              .value as ActivityKind,
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="min-h-9 rounded-lg border border-slate-200 px-2"
                              >
                                {row.direction === "BANK_IN" ? (
                                  <>
                                    <option value="BANK_IN">
                                      Cash-only money in
                                    </option>
                                    <option value="SALE">Sale / revenue</option>
                                  </>
                                ) : (
                                  <>
                                    <option value="BANK_OUT">
                                      Cash-only money out
                                    </option>
                                    <option value="PURCHASE">Purchase</option>
                                    <option value="EXPENSE">Expense</option>
                                  </>
                                )}
                              </select>
                              {row.alreadyImported && (
                                <p className="mt-1 text-xs font-semibold text-emerald-700">
                                  ✓ Previously imported
                                </p>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>

            <div className="grid items-start gap-5 lg:grid-cols-2">
              <section
                id="inventory"
                className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.03] sm:p-6"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8f4ed] text-[#176b58]">
                    <ArrowUpRight aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-lg font-black tracking-tight sm:text-xl">
                      Record a transaction
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Log money in or out and optionally update stock.
                    </p>
                  </div>
                </div>
                <form
                  onSubmit={saveTransaction}
                  className="mt-5 grid gap-4 sm:grid-cols-2"
                >
                  <label className="text-base font-semibold">
                    Type
                    <select
                      value={kind}
                      onChange={(event) => {
                        const nextKind = event.target.value as Kind;
                        setKind(nextKind);
                        if (event.target.value === "EXPENSE") {
                          setProductId("");
                          setQuantity("");
                          setUnitPrice("");
                          setAmount("");
                        } else {
                          const selectedProduct = products.find(
                            (product) => String(product.id) === productId,
                          );
                          const defaultUnitPrice =
                            nextKind === "SALE"
                              ? selectedProduct?.salePrice
                              : selectedProduct?.unitCost;
                          setUnitPrice(
                            defaultUnitPrice === null ||
                              defaultUnitPrice === undefined
                              ? ""
                              : String(defaultUnitPrice),
                          );
                          if (selectedProduct && quantity) {
                            const nextTotal =
                              Number(quantity) * Number(defaultUnitPrice || 0);
                            setAmount(
                              nextTotal > 0 ? nextTotal.toFixed(2) : "",
                            );
                          }
                        }
                      }}
                      className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                    >
                      <option value="SALE">Sale</option>
                      <option value="PURCHASE">Purchase</option>
                      <option value="EXPENSE">Expense</option>
                    </select>
                  </label>
                  <label className="text-base font-semibold">
                    Total amount (₹)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      readOnly={Boolean(productId && kind !== "EXPENSE")}
                      className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                    />
                  </label>
                  <label className="text-base font-semibold sm:col-span-2">
                    Note or party
                    <input
                      maxLength={255}
                      required
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                    />
                  </label>
                  <label className="text-base font-semibold">
                    Date
                    <input
                      type="date"
                      required
                      value={transactionDate}
                      onChange={(event) =>
                        setTransactionDate(event.target.value)
                      }
                      className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                    />
                  </label>
                  <label className="text-base font-semibold">
                    Product to update stock
                    <select
                      disabled={kind === "EXPENSE"}
                      value={productId}
                      onChange={(event) => {
                        const nextProductId = event.target.value;
                        setProductId(nextProductId);
                        if (!nextProductId) {
                          setQuantity("");
                          setUnitPrice("");
                          setAmount("");
                          return;
                        }
                        const selectedProduct = products.find(
                          (product) => String(product.id) === nextProductId,
                        );
                        const defaultUnitPrice =
                          kind === "SALE"
                            ? selectedProduct?.salePrice
                            : selectedProduct?.unitCost;
                        setUnitPrice(
                          defaultUnitPrice === null ||
                            defaultUnitPrice === undefined
                            ? ""
                            : String(defaultUnitPrice),
                        );
                        if (selectedProduct && quantity) {
                          const nextTotal =
                            Number(quantity) * Number(defaultUnitPrice || 0);
                          setAmount(nextTotal > 0 ? nextTotal.toFixed(2) : "");
                        } else if (!nextProductId) {
                          setAmount("");
                        }
                      }}
                      className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10 disabled:bg-slate-100"
                    >
                      <option value="">No linked product</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} ({stockFor(product, transactions)}{" "}
                          {product.unit})
                        </option>
                      ))}
                    </select>
                  </label>
                  {productId && (
                    <label className="text-base font-semibold">
                      {kind === "SALE"
                        ? "Actual selling price per unit (₹)"
                        : "Purchase cost per unit (₹)"}
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        value={unitPrice}
                        onChange={(event) => {
                          const nextUnitPrice = event.target.value;
                          setUnitPrice(nextUnitPrice);
                          const parsedQuantity = Number(quantity);
                          const parsedPrice = Number(nextUnitPrice);
                          setAmount(
                            parsedQuantity > 0 && parsedPrice > 0
                              ? (parsedQuantity * parsedPrice).toFixed(2)
                              : "",
                          );
                        }}
                        className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                      />
                    </label>
                  )}
                  <label className="text-base font-semibold">
                    Quantity
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      disabled={!productId || kind === "EXPENSE"}
                      value={quantity}
                      onChange={(event) => {
                        const nextQuantity = event.target.value;
                        setQuantity(nextQuantity);
                        const parsedQuantity = Number(nextQuantity);
                        const parsedPrice = Number(unitPrice);
                        setAmount(
                          parsedQuantity > 0 && parsedPrice > 0
                            ? (parsedQuantity * parsedPrice).toFixed(2)
                            : "",
                        );
                      }}
                      className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none transition focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10 disabled:bg-slate-100"
                    />
                  </label>
                  <button
                    disabled={busy}
                    className="min-h-12 rounded-xl bg-[#123b35] px-4 py-3 font-bold text-white shadow-sm transition hover:bg-[#19584e] focus:outline-none focus:ring-4 focus:ring-[#16866f]/20 disabled:cursor-wait disabled:opacity-50 sm:col-span-2"
                  >
                    {busy ? "Saving…" : "Save transaction"}
                  </button>
                </form>
              </section>

              <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.03] sm:p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                    <PackagePlus aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-lg font-black tracking-tight sm:text-xl">
                      Inventory
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Keep stock visible and catch low items early.
                    </p>
                  </div>
                </div>
                <form
                  onSubmit={addProduct}
                  className="mt-5 grid gap-3 sm:grid-cols-2"
                >
                  <input
                    aria-label="Product name"
                    placeholder="Product name"
                    required
                    maxLength={120}
                    value={productName}
                    onChange={(event) => setProductName(event.target.value)}
                    className="min-h-11 rounded-xl border border-slate-200 px-3 py-2.5 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                  <input
                    aria-label="Unit"
                    placeholder="Unit (pcs, kg)"
                    required
                    maxLength={30}
                    value={unit}
                    onChange={(event) => setUnit(event.target.value)}
                    className="min-h-11 rounded-xl border border-slate-200 px-3 py-2.5 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                  <input
                    aria-label="Opening stock"
                    type="number"
                    min="0"
                    step="0.001"
                    placeholder="Opening stock"
                    required
                    value={openingStock}
                    onChange={(event) => setOpeningStock(event.target.value)}
                    className="min-h-11 rounded-xl border border-slate-200 px-3 py-2.5 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                  <input
                    aria-label="Low stock alert"
                    type="number"
                    min="0"
                    step="0.001"
                    placeholder="Low-stock alert at"
                    required
                    value={lowStockAt}
                    onChange={(event) => setLowStockAt(event.target.value)}
                    className="min-h-11 rounded-xl border border-slate-200 px-3 py-2.5 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                  <input
                    aria-label="Purchase cost per unit"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Buy cost / unit (₹)"
                    value={productUnitCost}
                    onChange={(event) => setProductUnitCost(event.target.value)}
                    className="min-h-11 rounded-xl border border-slate-200 px-3 py-2.5 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                  <input
                    aria-label="Default selling price per unit"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Default sell price / unit (₹)"
                    value={productSalePrice}
                    onChange={(event) =>
                      setProductSalePrice(event.target.value)
                    }
                    className="min-h-11 rounded-xl border border-slate-200 px-3 py-2.5 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                  <button
                    disabled={busy}
                    className="min-h-12 rounded-xl border border-[#123b35] px-4 py-3 font-bold text-[#123b35] transition hover:bg-[#f2f8f4] focus:outline-none focus:ring-4 focus:ring-[#16866f]/15 disabled:cursor-wait disabled:opacity-50 sm:col-span-2"
                  >
                    Add product
                  </button>
                </form>
                <ul className="mt-5 divide-y divide-slate-100">
                  {products.map((product) => {
                    const stock = stockFor(product, transactions);
                    const edits = priceEdits[product.id];
                    return (
                      <li key={product.id} className="space-y-3 py-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="font-semibold">{product.name}</span>
                          <span
                            className={
                              stock <= product.lowStockAt
                                ? "rounded-full bg-amber-50 px-3 py-1 font-bold text-amber-800"
                                : "rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800"
                            }
                          >
                            {stock} {product.unit}
                            {stock <= product.lowStockAt ? " · Low stock" : ""}
                          </span>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                          <label className="text-xs font-semibold text-slate-600">
                            Buy cost / {product.unit} (₹)
                            <input
                              aria-label={`Buy cost per ${product.unit} for ${product.name}`}
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={
                                edits?.unitCost ??
                                (product.unitCost === null
                                  ? ""
                                  : String(product.unitCost))
                              }
                              onChange={(event) =>
                                setPriceEdits((current) => ({
                                  ...current,
                                  [product.id]: {
                                    unitCost: event.target.value,
                                    salePrice:
                                      current[product.id]?.salePrice ??
                                      (product.salePrice === null
                                        ? ""
                                        : String(product.salePrice)),
                                  },
                                }))
                              }
                              className="mt-1 block min-h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal text-slate-900"
                            />
                          </label>
                          <label className="text-xs font-semibold text-slate-600">
                            Default sell / {product.unit} (₹)
                            <input
                              aria-label={`Default sale price per ${product.unit} for ${product.name}`}
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={
                                edits?.salePrice ??
                                (product.salePrice === null
                                  ? ""
                                  : String(product.salePrice))
                              }
                              onChange={(event) =>
                                setPriceEdits((current) => ({
                                  ...current,
                                  [product.id]: {
                                    unitCost:
                                      current[product.id]?.unitCost ??
                                      (product.unitCost === null
                                        ? ""
                                        : String(product.unitCost)),
                                    salePrice: event.target.value,
                                  },
                                }))
                              }
                              className="mt-1 block min-h-10 w-full rounded-lg border border-slate-200 px-2.5 text-sm font-normal text-slate-900"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={isDemo || priceSavingId === product.id}
                            onClick={() => void saveProductPrices(product)}
                            className="min-h-10 rounded-lg border border-[#123b35] px-3 text-xs font-bold text-[#123b35] hover:bg-[#f2f8f4] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {priceSavingId === product.id
                              ? "Saving…"
                              : "Save prices"}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                  {products.length === 0 && (
                    <li className="py-4 text-sm text-slate-500">
                      No products yet. Add one to start tracking stock.
                    </li>
                  )}
                </ul>
              </section>
            </div>

            <section className="mt-5 grid items-stretch gap-5 lg:grid-cols-2">
              <article className="rounded-3xl border border-[#cfe7d8] bg-gradient-to-br from-white to-[#f3faf5] p-5 shadow-sm shadow-emerald-950/[0.03] sm:p-6">
                <h2 className="flex items-center gap-2 text-xl font-bold">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#123b35] text-white">
                    <Mic aria-hidden="true" className="h-5 w-5" />
                  </span>
                  Voice Munim
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Record or type a sale, purchase, or expense in Gujarati,
                  Hindi, or English. Check the draft before saving.
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Your browser may use its own speech service. The transcript is
                  processed by our local backend to prepare a draft. Review
                  every field before saving; nothing is saved automatically.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={startSpeech}
                    className="min-h-11 rounded-xl bg-[#123b35] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#19584e] focus:outline-none focus:ring-4 focus:ring-[#16866f]/20"
                  >
                    Speak
                  </button>
                  <button
                    type="button"
                    disabled={voiceBusy || !transcript.trim()}
                    onClick={() => void prepareVoiceDraft()}
                    className="min-h-11 rounded-xl border border-[#123b35]/20 bg-white px-4 py-2 text-sm font-bold text-[#123b35] transition hover:bg-[#e8f4ed] focus:outline-none focus:ring-4 focus:ring-[#16866f]/15 disabled:cursor-wait disabled:opacity-50"
                  >
                    {voiceBusy ? "Preparing…" : "Prepare draft"}
                  </button>
                </div>
                <textarea
                  aria-label="Voice transcript"
                  maxLength={2000}
                  value={transcript}
                  onChange={(event) => {
                    setTranscript(event.target.value);
                    setDraft(null);
                  }}
                  rows={3}
                  placeholder="Say or type a transaction…"
                  className="mt-3 min-h-28 w-full rounded-2xl border border-slate-200 bg-white p-4 leading-6 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                />
                {draft && (
                  <div className="mt-3 rounded-2xl border border-[#cfe7d8] bg-white p-4 shadow-sm">
                    <p className="font-bold">Draft · review before saving</p>
                    <p className="mt-1 text-sm">
                      {[
                        draft.kind && activityLabel(draft.kind),
                        draft.amount !== null && money(draft.amount),
                        draft.description,
                        draft.productName,
                        draft.quantity,
                      ]
                        .filter(Boolean)
                        .join(" · ") || draft.clarification}
                    </p>
                    {draft.clarification && (
                      <p className="mt-2 text-sm text-amber-800">
                        {draft.clarification}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={applyDraft}
                      className="mt-3 min-h-11 rounded-xl bg-[#123b35] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#19584e] focus:outline-none focus:ring-4 focus:ring-[#16866f]/20"
                    >
                      Fill transaction form
                    </button>
                  </div>
                )}
                {voiceError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800"
                  >
                    {voiceError}
                  </p>
                )}
              </article>
              <article className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-white to-[#f1f8f7] p-5 shadow-sm shadow-emerald-950/[0.03] sm:p-6">
                <h2 className="flex items-center gap-2 text-xl font-bold">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e6f4f1] text-[#16866f]">
                    <Sparkles aria-hidden="true" className="h-5 w-5" />
                  </span>
                  Business Health Copilot
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Ask about your sales, purchases, expenses, profit trends, or
                  stock.
                </p>
                <form
                  onSubmit={(event) => void askCopilot(event)}
                  className="mt-3"
                >
                  <textarea
                    required
                    maxLength={800}
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    rows={3}
                    placeholder="For example: Which products need restocking?"
                    className="min-h-28 w-full rounded-2xl border border-slate-200 bg-white p-4 leading-6 outline-none transition placeholder:text-slate-400 focus:border-[#16866f] focus:ring-4 focus:ring-[#16866f]/10"
                  />
                  <button
                    disabled={copilotBusy || !question.trim()}
                    className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#16866f] px-4 py-2.5 font-bold text-white shadow-sm transition hover:bg-[#126e5b] focus:outline-none focus:ring-4 focus:ring-[#16866f]/20 disabled:cursor-wait disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {copilotBusy ? "Thinking…" : "Ask"}
                  </button>
                </form>
                {copilotError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800"
                  >
                    {copilotError}
                  </p>
                )}
                {answer && (
                  <p className="mt-3 whitespace-pre-wrap rounded-xl bg-emerald-50 p-4 text-sm leading-6">
                    {answer}
                  </p>
                )}
                <p className="mt-4 border-t border-slate-200/70 pt-3 text-xs leading-5 text-slate-500">
                  Your question and business summary are processed locally.
                  Transaction notes are excluded.
                </p>
              </article>
            </section>

            <section className="mt-5 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.03]">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16866f]">
                    Your ledger
                  </p>
                  <h2 className="mt-1 text-xl font-black tracking-tight">
                    Recent activity
                  </h2>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                  {periodActivities.length} entries · {periodLabel}
                </span>
              </div>
              <div className="divide-y divide-slate-100 px-5 sm:px-6">
                {periodActivities.slice(0, 12).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm transition hover:bg-slate-50/80"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.kind === "SALE" || item.kind === "BANK_IN" ? "bg-emerald-50 text-emerald-700" : item.kind === "PURCHASE" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}
                      >
                        {item.kind === "SALE" || item.kind === "BANK_IN" ? (
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-5 w-5"
                          />
                        ) : (
                          <ArrowDownRight
                            aria-hidden="true"
                            className="h-5 w-5"
                          />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-slate-800">
                          {item.description}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {activityLabel(item.kind)} · {item.date}
                        </span>
                      </span>
                    </div>
                    <strong
                      className={`shrink-0 text-base ${item.kind === "SALE" || item.kind === "BANK_IN" ? "text-emerald-700" : "text-slate-800"}`}
                    >
                      {item.kind === "SALE" || item.kind === "BANK_IN"
                        ? "+"
                        : "−"}
                      {money(item.amount)}
                    </strong>
                  </div>
                ))}
                {periodActivities.length === 0 && (
                  <div className="py-12 text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                      <ReceiptText aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <p className="mt-3 font-semibold text-slate-700">
                      No activity yet
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Your {periodLabel.toLowerCase()} entries will appear here.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Summary({
  label,
  value,
  dark = false,
}: {
  label: string;
  value: string;
  dark?: boolean;
}) {
  return (
    <div
      className={`min-w-0 cursor-default rounded-2xl border p-4 ${dark ? "border-white/10 bg-white/[0.08] text-white" : "border-slate-200/80 bg-white text-slate-900 shadow-sm shadow-slate-900/[0.025]"}`}
    >
      <div>
        <p
          className={`truncate text-xs font-bold uppercase tracking-wide ${dark ? "text-emerald-100/75" : "text-slate-500"}`}
        >
          {label}
        </p>
      </div>
      <p
        className={`mt-3 wrap-break-word text-xl font-black tracking-tight sm:text-2xl ${dark ? "text-white" : "text-[#123b35]"}`}
      >
        {value}
      </p>
    </div>
  );
}
