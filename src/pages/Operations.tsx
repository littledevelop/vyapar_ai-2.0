import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { hasRecordedCosts, summarizeFinancialActivities } from "../lib/finance";
import { apiUrl } from "../lib/api";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Mic,
  PackagePlus,
  ReceiptText,
  Send,
  Sparkles,
} from "lucide-react";

type Kind = "SALE" | "PURCHASE" | "EXPENSE";
type Language = "EN" | "HI" | "GU";
type Period = "day" | "week" | "month";

type Product = {
  id: number;
  name: string;
  unit: string;
  openingStock: number;
  lowStockAt: number;
};

type Transaction = {
  id: number;
  kind: Kind;
  amount: number;
  description: string;
  date: string;
  productId: number | null;
  quantity: number | null;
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
  kind: Kind;
  amount: number;
  description: string;
  date: string;
};

type Snapshot = {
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
  }>;
  productPerformance: Array<{
    name: string;
    quantitySold: number;
    salesRevenue: number;
  }>;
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
        typeof product.lowStockAt === "number",
    ) &&
    value.transactions.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "number" &&
        (item.kind === "SALE" ||
          item.kind === "PURCHASE" ||
          item.kind === "EXPENSE") &&
        typeof item.amount === "number" &&
        typeof item.description === "string" &&
        typeof item.date === "string" &&
        (typeof item.productId === "number" || item.productId === null) &&
        (typeof item.quantity === "number" || item.quantity === null),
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
    .filter((item) => item.kind === "SALE")
    .reduce((sum, item) => sum + item.amount, 0);
  const paid = periodActivities
    .filter((item) => item.kind !== "SALE")
    .reduce((sum, item) => sum + item.amount, 0);
  const periodStartDate = startOfPeriod(period);
  const movementBetween = (from: string, to: string): number =>
    activities
      .filter((item) => item.date >= from && item.date < to)
      .reduce(
        (sum, item) =>
          sum + (item.kind === "SALE" ? item.amount : -item.amount),
        0,
      );
  const openingCash =
    periodStartDate >= cashBalance.effectiveDate
      ? cashBalance.openingBalance +
        movementBetween(cashBalance.effectiveDate, periodStartDate)
      : cashBalance.openingBalance -
        movementBetween(periodStartDate, cashBalance.effectiveDate);
  const closingCash = openingCash + received - paid;

  const snapshot = useMemo<Snapshot>(() => {
    const financialSummary = summarizeFinancialActivities(activities);
    const productSales = new Map<
      number,
      { name: string; quantitySold: number; salesRevenue: number }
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
      };
      performance.quantitySold += transaction.quantity ?? 0;
      performance.salesRevenue += transaction.amount;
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
      })),
      productPerformance: [...productSales.values()]
        .sort((a, b) => b.salesRevenue - a.salesRevenue)
        .slice(0, 50),
    };
  }, [activities, products, transactions]);
  const hasFinancialCostData = hasRecordedCosts(snapshot);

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
    if (
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0 ||
      !description.trim() ||
      !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate) ||
      (parsedProductId === null) !== (parsedQuantity === null) ||
      (parsedQuantity !== null &&
        (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0)) ||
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
    if (
      !productName.trim() ||
      !unit.trim() ||
      !Number.isFinite(stock) ||
      stock < 0 ||
      !Number.isFinite(lowAt) ||
      lowAt < 0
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
  const kindLabel = (value: Kind): string =>
    value === "SALE" ? "Sale" : value === "PURCHASE" ? "Purchase" : "Expense";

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
                    Based on sales linked to inventory products
                  </p>
                </div>
              </div>
              <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100 px-4">
                {snapshot.productPerformance.slice(0, 5).map((product) => (
                  <div
                    key={product.name}
                    className="flex flex-wrap justify-between gap-2 py-2 text-sm"
                  >
                    <span className="font-semibold">
                      {product.name} · {product.quantitySold} sold
                    </span>
                    <span>{money(product.salesRevenue)}</span>
                  </div>
                ))}
                {snapshot.productPerformance.length === 0 && (
                  <p className="py-2 text-sm text-slate-500">
                    Link sales to products to see top sellers.
                  </p>
                )}
              </div>
            </section>

            <div className="grid items-start gap-5 lg:grid-cols-2">
              <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.03] sm:p-6">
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
                        setKind(event.target.value as Kind);
                        if (event.target.value === "EXPENSE") {
                          setProductId("");
                          setQuantity("");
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
                    Amount (₹)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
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
                      onChange={(event) => setProductId(event.target.value)}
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
                  <label className="text-base font-semibold">
                    Quantity
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      disabled={!productId || kind === "EXPENSE"}
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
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
                    return (
                      <li
                        key={product.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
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
                        draft.kind && kindLabel(draft.kind),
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
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.kind === "SALE" ? "bg-emerald-50 text-emerald-700" : item.kind === "PURCHASE" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}
                      >
                        {item.kind === "SALE" ? (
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
                          {kindLabel(item.kind)} · {item.date}
                        </span>
                      </span>
                    </div>
                    <strong
                      className={`shrink-0 text-base ${item.kind === "SALE" ? "text-emerald-700" : "text-slate-800"}`}
                    >
                      {item.kind === "SALE" ? "+" : "−"}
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
        className={`mt-3 break-words text-xl font-black tracking-tight sm:text-2xl ${dark ? "text-white" : "text-[#123b35]"}`}
      >
        {value}
      </p>
    </div>
  );
}
