
import {
  ArrowDownToLine,
  ArrowRight,
  BarChart3,
  Check,
  FileImage,
  Languages,
  Mic,
  PackageCheck,
  ReceiptText,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";

const features = [
  {
    icon: FileImage,
    title: "Bills, without the busywork",
    description:
      "Bring bill images and PDFs into one simple workflow, then review the details in your workspace.",
  },
  {
    icon: Mic,
    title: "Voice Munim",
    description:
      "Draft sales, purchases and expenses by speaking naturally in English, Hindi or Gujarati; review each entry before saving.",
  },
  {
    icon: BarChart3,
    title: "Cash flow and financial analytics",
    description:
      "Track money received and paid, opening and closing cash, and monthly revenue, expense and profit trends.",
  },
  {
    icon: PackageCheck,
    title: "Inventory and business insights",
    description:
      "Track product stock, catch low-stock items, and ask the Business Health Copilot about sales and performance.",
  },
  {
    icon: Languages,
    title: "Made for Bharat",
    description:
      "Switch the interface between English, Hindi and Gujarati as you work.",
  },
];

const steps = [
  {
    number: "01",
    title: "Add a bill",
    description: "Choose an image or PDF to start a new bill entry.",
  },
  {
    number: "02",
    title: "Review the details",
    description: "Check the bill information and select its business category.",
  },
  {
    number: "03",
    title: "See the bigger picture",
    description: "Keep entries together and follow your business numbers over time.",
  },
];

export default function LandingPage() {
  return (
    <main className="overflow-hidden bg-[#fbfaf7] text-slate-950">
      <header className="relative z-10 border-b border-slate-200/70 bg-[#fbfaf7]/90 backdrop-blur">
        <nav
          aria-label="Main navigation"
          className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8"
        >
          <Link to="/" className="flex items-center gap-2.5" aria-label="VyaparAI PRO home">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#123b35] text-white">
              <ReceiptText aria-hidden="true" className="h-5 w-5" />
            </span>
            <span className="whitespace-nowrap text-lg font-extrabold tracking-tight">
              VyaparAI <span className="text-[#16866f]">PRO</span>
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a className="transition hover:text-[#123b35]" href="#features">Features</a>
            <a className="transition hover:text-[#123b35]" href="#how-it-works">How it works</a>
            <a className="transition hover:text-[#123b35]" href="#about">Built for your business</a>
          </div>

          <Link
            to="/app"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#123b35] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#19584e] sm:px-5"
          >
            Open app <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-24 lg:grid-cols-[1.03fr_0.97fr]">
        <div className="relative z-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#cce5dc] bg-[#eef7f2] px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#176b58]">
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
            AB DUKAAN DIGITAL, MUNIM AI!
          </div>

          <h1 className="max-w-3xl text-5xl font-black leading-[1.06] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
            Your business,
            <br />
            <span className="text-[#16866f]">clearer by the day.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600 sm:text-xl">
            Keep bills and business numbers in one place. VyaparAI PRO helps
            India&apos;s small businesses spend less time sorting and more time
            moving forward.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/app"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#123b35] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#123b35]/15 transition hover:-translate-y-0.5 hover:bg-[#19584e]"
            >
              Explore your workspace
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-7 py-3.5 text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              See how it works
            </a>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
            <span className="inline-flex items-center gap-2">
              <Check aria-hidden="true" className="h-4 w-4 text-[#16866f]" />
              English, Hindi &amp; Gujarati
            </span>
            <span className="hidden h-1 w-1 rounded-full bg-slate-300 sm:block" />
            <span>Built for everyday business</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:ml-auto">
          <div className="absolute -left-12 top-12 h-44 w-44 rounded-full bg-[#d8eee4] blur-3xl" />
          <div className="absolute -right-10 bottom-4 h-48 w-48 rounded-full bg-[#f7e7c7] blur-3xl" />

          <div className="relative rounded-[2rem] border border-white bg-white p-3 shadow-[0_32px_90px_-38px_rgba(18,59,53,0.38)] sm:p-5">
            <div className="flex items-center justify-between border-b border-slate-100 px-2 pb-4">
              <div>
                <p className="text-xs font-medium text-slate-400">SAMPLE WORKSPACE</p>
                <p className="mt-1 text-sm font-bold text-slate-800">Business overview</p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eef7f2] text-[#176b58]">
                <Wallet aria-hidden="true" className="h-4 w-4" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 py-4">
              <div className="rounded-2xl bg-[#f2f8f4] p-4">
                <p className="text-xs font-medium text-slate-500">Sales</p>
                <p className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">₹24,850</p>
                <p className="mt-1 text-xs text-[#16866f]">Sample figures</p>
              </div>
              <div className="rounded-2xl bg-[#f5f4fb] p-4">
                <p className="text-xs font-medium text-slate-500">Purchases</p>
                <p className="mt-2 text-xl font-extrabold tracking-tight text-slate-900">₹12,400</p>
                <p className="mt-1 text-xs text-slate-500">Sample figures</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500">Money in, money out</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">A quick business snapshot</p>
                </div>
                <span className="rounded-full bg-[#eef7f2] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#176b58]">
                  Example
                </span>
              </div>
              <div className="mt-6 flex h-32 items-end gap-3 px-1">
                {[44, 67, 52, 82, 61, 94, 72, 100, 76, 88, 59, 79].map(
                  (height, index) => (
                    <div
                      key={index}
                      className={`flex-1 rounded-t-md ${
                        index === 7 ? "bg-[#16866f]" : "bg-[#d8eee4]"
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  ),
                )}
              </div>
              <div className="mt-3 flex justify-between text-[10px] font-medium text-slate-400">
                <span>WEEK 1</span>
                <span>WEEK 2</span>
                <span>WEEK 3</span>
                <span>WEEK 4</span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#123b35] px-4 py-3.5 text-white">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <ArrowDownToLine aria-hidden="true" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-bold">Bills, organized</p>
                <p className="mt-0.5 text-xs text-white/65">A clearer view of your day-to-day</p>
              </div>
              <Check aria-hidden="true" className="ml-auto h-4 w-4 text-[#8de0c5]" />
            </div>
          </div>
          <p className="relative mt-3 text-center text-xs text-slate-400">
            Illustrative preview · figures shown are examples
          </p>
        </div>
      </section>

      <section id="features" className="scroll-mt-20 bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#16866f]">Made to keep things moving</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Less scattered. More in control.
            </h2>
            <p className="mt-4 leading-7 text-slate-600">
              The everyday tools to bring your business records and numbers a
              little closer together.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <article
                key={title}
                className="rounded-3xl border border-slate-200/80 bg-[#fbfaf7] p-6 sm:p-7"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8f4ed] text-[#176b58]">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#16866f]">A simpler routine</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              From a bill to a better overview
            </h2>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
            {steps.map((step, index) => (
              <article key={step.number} className="relative">
                {index < steps.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-12 top-6 hidden h-px w-[calc(100%-3rem)] bg-[#cce5dc] md:block"
                  />
                )}
                <p className="relative flex h-12 w-12 items-center justify-center rounded-full border border-[#cce5dc] bg-[#eef7f2] text-sm font-extrabold text-[#176b58]">
                  {step.number}
                </p>
                <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-20 px-5 pb-20 sm:px-8 sm:pb-24">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-[2rem] bg-[#123b35] px-7 py-10 text-white sm:px-12 sm:py-14 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#9de0c8]">A workspace for your next step</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Make room for the work that grows your business.
            </h2>
            <p className="mt-4 max-w-xl leading-7 text-white/70">
              Bring your everyday bills and business overview together in
              VyaparAI PRO.
            </p>
          </div>
          <Link
            to="/app"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold text-[#123b35] transition hover:-translate-y-0.5 hover:bg-[#eef7f2]"
          >
            Open VyaparAI PRO <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-7 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link to="/" className="font-extrabold tracking-tight text-slate-800">
            VyaparAI <span className="text-[#16866f]">PRO</span>
          </Link>
          <p>Business clarity, one day at a time.</p>
          <Link to="/app" className="font-semibold text-[#176b58] hover:text-[#123b35]">
            Go to your workspace <span aria-hidden="true">→</span>
          </Link>
        </div>
      </footer>
    </main>
  );
}
