import { Link } from "react-router-dom";
import {
  AudioLines,
  Globe,
  ArrowRight,
  Check,
  Clock,
  Headphones,
  UtensilsCrossed,
  BellRing,
  IndianRupee,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/shared/Button";

/** Product and company names. The company name must match the WhatsApp Business account. */
const PRODUCT = "Catice";
const COMPANY = "Qifaw Technologies";

const LANGUAGES = ["English", "தமிழ் Tamil", "తెలుగు Telugu", "ಕನ್ನಡ Kannada", "മലയാളം Malayalam"];

/**
 * The four agents the platform runs (AgentType: restaurant, nudge, vasool,
 * sales). Each card says what goes wrong without it, then what it does.
 */
const AGENTS = [
  {
    icon: UtensilsCrossed,
    name: "Restaurant orders",
    problem: "The phone rings during the dinner rush and nobody can pick up.",
    points: [
      "Answers every call and knows your menu",
      "Confirms each item and reads back the total",
      "Sends the order straight to your system",
    ],
  },
  {
    icon: BellRing,
    name: "Care reminders",
    problem: "Amma lives alone, has a basic phone, and forgets her 9pm tablet.",
    points: [
      "Calls her in Tamil at the right time, every day",
      "Calls again if she doesn't answer, or sends a WhatsApp reminder",
      "Her son sees a green tick when she confirms",
    ],
    note: "Reminds people about medicine they already take. We don't sell or deliver medicine.",
  },
  {
    icon: IndianRupee,
    name: "Payment reminders",
    problem: "Customers owe you money, and chasing them takes your whole afternoon.",
    points: [
      "Reminds your customers about bills they owe, by call or WhatsApp",
      "Speaks politely, in their own language",
      "Shows you who has paid and who still owes",
    ],
  },
  {
    icon: MessageSquareText,
    name: "WhatsApp sales assistant",
    problem: "Customers message your shop on WhatsApp, and nobody replies for hours.",
    points: [
      "Answers questions from your own catalogue and prices",
      "Hands the chat to you when a person is needed",
      "Replies from your business's own WhatsApp number",
    ],
  },
];

const STEPS = [
  {
    k: "01",
    title: "Set it up once",
    body: "Pick the agent, the language and the voice. Add your menu, your reminders, your invoices or your catalogue.",
  },
  {
    k: "02",
    title: "It calls or messages",
    body: "A real phone call on any phone, or a WhatsApp message. Nobody has to install anything new.",
  },
  {
    k: "03",
    title: "You see what happened",
    body: "An order placed, a tablet taken, a payment promised, a question answered. All in your dashboard.",
  },
];

const STATS = [
  { value: "4", label: "Agents, one dashboard" },
  { value: "5", label: "Indian languages" },
  { value: "24/7", label: "Always answering" },
  { value: "100%", label: "Calls transcribed" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-bg text-text">
      {/* ── Nav ─────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl border border-accent/25 bg-accent/10">
              <AudioLines size={18} strokeWidth={2} className="text-accent-light" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight">{PRODUCT}</span>
            <span className="hidden text-xs text-text-dim sm:inline">by {COMPANY}</span>
          </div>
          <nav className="hidden items-center gap-8 text-sm text-text-muted md:flex">
            <a href="#agents" className="transition-colors hover:text-text">Agents</a>
            <a href="#how" className="transition-colors hover:text-text">How it works</a>
            <a href="#languages" className="transition-colors hover:text-text">Languages</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link to="/register" className="hidden sm:block">
              <Button variant="primary" size="sm" icon={<ArrowRight size={14} />}>
                Get started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-gradient-to-b from-accent/[0.08] to-transparent" />
        <div aria-hidden className="grid-bg pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-60" />

        <div className="animate-fade-up relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          {/* Copy */}
          <div>
            <span className="inline-flex items-center gap-2 rounded-chip border border-accent/25 bg-accent/10 px-3 py-1 text-xs font-medium text-accent-light">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent/60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              Voice and WhatsApp agents for Indian businesses and families
            </span>

            <h1 className="mt-5 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Calls and WhatsApp messages that answer, remind and follow up.
              <span className="block text-accent-light">In their own language.</span>
            </h1>

            <p className="mt-5 max-w-md text-lg leading-relaxed text-text-muted">
              Take restaurant orders over the phone. Remind Amma to take her tablet. Follow up on
              unpaid bills. Answer your customers on WhatsApp. One platform, speaking Tamil, Telugu,
              Kannada, Malayalam and English.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/register">
                <Button variant="primary" className="h-11 px-5" icon={<ArrowRight size={16} />}>
                  Get started
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" className="h-11 px-5" icon={<Headphones size={16} />}>
                  See the dashboard
                </Button>
              </Link>
            </div>

            <p className="mt-4 flex items-center gap-2 text-sm text-text-dim">
              <Check size={15} className="text-accent-light" />
              Works on any phone. Nobody needs to install an app.
            </p>
          </div>

          {/* Signature artifact: a restaurant call in progress */}
          <div className="relative">
            <div className="sheen rounded-card border border-border bg-bg-card p-5 shadow-pop">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                  </span>
                  Live call · Restaurant orders
                </span>
                <span className="flex items-center gap-2">
                  <span className="rounded-chip border border-accent/25 bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent-light">
                    தமிழ் Tamil
                  </span>
                  <span className="tabular flex items-center gap-1 text-xs text-text-dim">
                    <Clock size={12} /> 00:42
                  </span>
                </span>
              </div>

              <div className="space-y-3 py-4">
                <Bubble side="agent">Welcome to Spice Garden! What can I get started for you?</Bubble>
                <Bubble side="customer">Two butter naan and one paneer tikka masala.</Bubble>
                <Bubble side="agent">
                  Added — 2 butter naan and 1 paneer tikka masala. That's ₹340. Anything else?
                </Bubble>
              </div>

              <div className="flex items-center justify-between rounded-ctl border border-border bg-bg-subtle px-3.5 py-3">
                <div>
                  <p className="text-xs text-text-dim">Order total</p>
                  <p className="tabular font-display text-lg font-semibold leading-none">₹340.00</p>
                </div>
                <span className="flex items-center gap-2 text-xs text-text-muted">
                  <span aria-hidden className="flex h-4 items-end gap-[2px]">
                    {["-0.6s", "-0.2s", "-0.45s", "-0.1s", "-0.5s"].map((d, i) => (
                      <span key={i} className="eq-bar h-full" style={{ animationDelay: d }} />
                    ))}
                  </span>
                  Agent speaking
                </span>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-text-dim">Example call</p>
          </div>
        </div>
      </section>

      {/* ── Capability stats ────────────────────────────────────────── */}
      <section className="border-y border-border bg-bg-card/50">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden px-4 sm:px-6 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="px-4 py-8 text-center">
              <p className="tabular font-display text-3xl font-semibold tracking-tight">{s.value}</p>
              <p className="mt-1 text-sm text-text-muted">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Agents ──────────────────────────────────────────────────── */}
      <section id="agents" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Four agents, one job each.</h2>
          <p className="mt-4 text-lg text-text-muted">
            Each agent is built for one job. Run one, or all four from the same dashboard.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AGENTS.map(({ icon: Icon, name, problem, points, note }) => (
            <article
              key={name}
              className="sheen flex flex-col rounded-card border border-border bg-bg-card p-6 transition-colors hover:border-border-light"
            >
              <div className="grid h-10 w-10 place-items-center rounded-ctl border border-accent/25 bg-accent/10 text-accent-light">
                <Icon size={18} />
              </div>
              <h3 className="mt-4 text-base font-semibold">{name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">{problem}</p>
              <ul className="mt-4 space-y-2 border-t border-border pt-4">
                {points.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm">
                    <Check size={15} className="mt-0.5 shrink-0 text-success" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
              {note && <p className="mt-4 text-xs leading-relaxed text-text-dim">{note}</p>}
            </article>
          ))}
        </div>

        {/* Who gets WhatsApp messages, in the same words as the privacy policy */}
        <div className="mt-8 flex items-start gap-3 rounded-card border border-border bg-bg-card p-5">
          <ShieldCheck size={20} className="mt-0.5 shrink-0 text-success" aria-hidden />
          <p className="text-sm leading-relaxed text-text-muted">
            <span className="font-semibold text-text">Messages people asked for.</span> Our WhatsApp
            messages go only to people who agreed to get them, from the business they agreed with.
            Anyone can reply <strong>STOP</strong> to stop them. Read our{" "}
            <Link to="/privacy" className="font-medium text-text underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </section>

      {/* ── How it works ────────────────────────────────────────────── */}
      <section id="how" className="border-y border-border bg-bg-card/50">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
          <p className="mt-4 max-w-xl text-lg text-text-muted">
            No new hardware for you. No new app for the person on the other end.
          </p>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.k} className="relative">
                <span className="tabular font-display text-sm font-semibold text-accent-light">{s.k}</span>
                <div className="mt-2 h-px w-full bg-border" />
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Languages ───────────────────────────────────────────────── */}
      <section id="languages" className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
        <Globe size={28} className="mx-auto text-accent-light" />
        <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          People don't switch to English. Neither should your agent.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-text-muted">
          The agent listens and replies in the language the person speaks — natively, not translated.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          {LANGUAGES.map((l) => (
            <span
              key={l}
              className="rounded-chip border border-border bg-bg-card px-4 py-2 text-sm font-medium"
            >
              {l}
            </span>
          ))}
        </div>
      </section>

      {/* ── CTA band ────────────────────────────────────────────────── */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-lg bg-accent px-6 py-14 text-center text-on-accent sm:py-20">
          <h2 className="text-3xl font-semibold tracking-tight text-on-accent sm:text-4xl">
            Give your phone a voice.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-base text-on-accent/80">
            Set up your first agent and see its first call or message today.
          </p>
          <div className="mt-8 flex justify-center">
            <Link to="/register">
              <button className="inline-flex h-11 items-center gap-2 rounded-ctl bg-bg px-6 text-sm font-semibold text-text transition-transform active:scale-[0.98]">
                Get started <ArrowRight size={16} />
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <AudioLines size={16} className="text-accent-light" />
            {PRODUCT} by {COMPANY}
          </div>
          <div className="flex items-center gap-4 text-xs text-text-dim">
            <Link to="/privacy" className="hover:text-text">Privacy Policy</Link>
            <p>© {new Date().getFullYear()} {COMPANY}, India · Orders, reminders and sales, by voice and WhatsApp</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Bubble({ side, children }: { side: "agent" | "customer"; children: React.ReactNode }) {
  const isAgent = side === "agent";
  return (
    <div className={isAgent ? "flex justify-start" : "flex justify-end"}>
      <div
        className={
          isAgent
            ? "max-w-[85%] rounded-card rounded-bl-md border border-border bg-bg-subtle px-3.5 py-2.5 text-sm"
            : "max-w-[85%] rounded-card rounded-br-md bg-accent/10 px-3.5 py-2.5 text-sm text-text"
        }
      >
        <p className="mb-0.5 text-[11px] font-semibold text-text-dim">{isAgent ? "Agent" : "Customer"}</p>
        {children}
      </div>
    </div>
  );
}
