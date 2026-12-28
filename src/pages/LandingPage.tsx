import { Link } from "react-router-dom";
import {
  UtensilsCrossed,
  BellRing,
  IndianRupee,
  ArrowRight,
  Check,
  Smartphone,
  SlidersHorizontal,
  PhoneCall,
  LayoutDashboard,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/shared/Button";

/** Native script first, so a visitor sees their own language before English. */
const LANGUAGES = ["English", "தமிழ் Tamil", "తెలుగు Telugu", "ಕನ್ನಡ Kannada", "മലയാളം Malayalam"];

/** Product and company names. The company name must match the WhatsApp Business account. */
const PRODUCT = "Catice";
const COMPANY = "Qifaw Technologies";

/**
 * The four agents the platform runs today (AgentType: restaurant, nudge,
 * vasool, sales). Each card says what goes wrong without it, then what it does.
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
    icon: SlidersHorizontal,
    title: "Set it up once",
    body: "Pick the agent, the language and the voice. Add your menu, your reminders or your invoices.",
  },
  {
    k: "02",
    icon: PhoneCall,
    title: "It calls or messages",
    body: "A real phone call on any phone, or a WhatsApp message. Nobody has to install anything new.",
  },
  {
    k: "03",
    icon: LayoutDashboard,
    title: "You see what happened",
    body: "An order placed, a tablet taken, a payment promised. Every call has its full transcript.",
  },
];

const FACTS = [
  { value: "4", label: "Agents, one dashboard" },
  { value: "5", label: "Indian languages" },
  { value: "24/7", label: "Calls at any hour" },
  { value: "Any", label: "Phone works, even basic ones" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-bg text-text">
      {/* ── Nav ─────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-border/40 bg-bg/40 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-accent">
              <span className="h-3.5 w-3.5 rounded-full bg-voice" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">{PRODUCT}</span>
            <span className="hidden text-xs font-medium text-text-dim sm:inline">by {COMPANY}</span>
          </div>
          <nav className="hidden items-center gap-8 text-sm font-medium text-text-muted md:flex">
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
      <section className="relative -mt-16 pt-16">
        {/* Saffron-and-peacock sunrise. Landing only; the app uses the
            softer marigold glow so it doesn't tire people out all day. */}
        <div aria-hidden className="glow-sunrise absolute inset-x-0 top-0 -z-0 h-[760px]" />

        <div className="relative mx-auto max-w-4xl px-4 pb-16 pt-16 text-center sm:px-6 lg:pt-24">
          <span
            className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-accent/15 bg-bg-card/70 px-3.5 py-1.5 text-xs font-semibold text-text backdrop-blur"
          >
            <span aria-hidden className="live-dot h-1.5 w-1.5 rounded-full bg-voice" />
            Voice and WhatsApp agents for Indian businesses and families
          </span>

          <h1
            className="animate-fade-up mt-6 text-[2.6rem] font-bold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.2rem]"
            style={{ animationDelay: "60ms" }}
          >
            Calls and WhatsApp messages that answer, remind and follow up.
            <span className="block text-voice-ink">In their own language.</span>
          </h1>

          <p
            className="animate-fade-up mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-text-muted sm:text-xl"
            style={{ animationDelay: "120ms" }}
          >
            Take restaurant orders over the phone. Remind Amma to take her tablet. Follow up on
            unpaid bills. Answer your customers on WhatsApp. One platform, speaking Tamil, Telugu,
            Kannada, Malayalam and English.
          </p>

          <div
            className="animate-fade-up mt-9 flex flex-wrap items-center justify-center gap-3"
            style={{ animationDelay: "180ms" }}
          >
            <Link to="/register">
              <Button variant="primary" className="h-12 rounded-full px-6 text-[15px]" icon={<ArrowRight size={16} />}>
                Get started
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" className="h-12 rounded-full bg-bg-card/80 px-6 text-[15px] backdrop-blur">
                Open the dashboard
              </Button>
            </Link>
          </div>

          <p
            className="animate-fade-up mt-5 flex items-center justify-center gap-2 text-sm text-text-muted"
            style={{ animationDelay: "240ms" }}
          >
            <Smartphone size={15} aria-hidden />
            Works on any phone. Nobody needs to install an app.
          </p>
        </div>

        {/* Signature artifact: Amma's 9pm call, playing out once on load */}
        <div className="relative mx-auto max-w-xl px-4 pb-20 sm:px-6">
          <div
            className="animate-fade-up rounded-2xl border border-border bg-bg-card p-5 shadow-pop"
            style={{ animationDelay: "300ms" }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <div className="flex items-center gap-3">
                <span aria-hidden className="flex h-9 w-9 items-center justify-center gap-[3px] rounded-full bg-voice">
                  {["-0.6s", "-0.2s", "-0.45s", "-0.1s"].map((d, i) => (
                    <span key={i} className="orb-bar h-3.5 w-[3px] rounded-full bg-white" style={{ animationDelay: d }} />
                  ))}
                </span>
                <div className="text-left">
                  <p className="text-sm font-semibold">Calling Amma · Night tablet</p>
                  <p className="text-xs text-text-dim">9:00 pm · Chennai</p>
                </div>
              </div>
              <span className="rounded-full bg-voice-soft px-2.5 py-1 text-xs font-semibold text-voice-ink">
                தமிழ் Tamil
              </span>
            </div>

            <div className="space-y-3 py-4 text-left">
              <Bubble side="agent" delay={600} translation="Amma, it's time for your 9pm tablet. Have you taken it?">
                அம்மா, இரவு 9 மணி மாத்திரை நேரம். சாப்பிட்டீங்களா?
              </Bubble>
              <Bubble side="person" delay={1300} translation="Yes, I've taken it.">
                ஆமா, சாப்பிட்டேன்.
              </Bubble>
            </div>

            <div
              className="animate-fade-up flex items-center gap-3 rounded-xl bg-success/10 px-3.5 py-3 text-left"
              style={{ animationDelay: "2000ms" }}
            >
              <span
                className="tick-pop flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success text-white"
                style={{ animationDelay: "2150ms" }}
              >
                <Check size={16} strokeWidth={3} aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-success">Confirmed at 9:01</p>
                <p className="text-xs text-text-muted">Karthik sees a green tick on his phone</p>
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-text-dim">Example call</p>
        </div>
      </section>

      {/* ── Facts ───────────────────────────────────────────────────── */}
      <section className="relative border-y border-border bg-bg-card/60">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 px-4 sm:px-6 md:grid-cols-4">
          {FACTS.map((s) => (
            <div key={s.label} className="px-4 py-8 text-center">
              <dt className="sr-only">{s.label}</dt>
              <dd className="tabular font-display text-3xl font-bold tracking-tight">{s.value}</dd>
              <dd className="mt-1 text-sm text-text-muted">{s.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Agents ──────────────────────────────────────────────────── */}
      <section id="agents" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Four agents, one job each.</h2>
          <p className="mt-4 text-lg text-text-muted">
            Each agent is built for one job. Run one, or all four from the same dashboard.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AGENTS.map(({ icon: Icon, name, problem, points, note }) => (
            <article
              key={name}
              className="flex flex-col rounded-2xl border border-border bg-bg-card p-6 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-border-light"
            >
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-band-text">
                <Icon size={20} aria-hidden />
              </div>
              <h3 className="mt-5 text-xl font-bold">{name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">{problem}</p>
              <ul className="mt-5 space-y-2.5 border-t border-border pt-5">
                {points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5 text-sm">
                    <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
              {note && <p className="mt-4 text-xs leading-relaxed text-text-dim">{note}</p>}
            </article>
          ))}
        </div>

        {/* Who gets WhatsApp messages, in the same words as the privacy policy */}
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-border bg-bg-card p-5">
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
      <section id="how" className="scroll-mt-20 border-y border-border bg-bg-card/60">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <p className="mt-4 max-w-xl text-lg text-text-muted">
            No new hardware for you. No app for the person on the other end.
          </p>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ k, icon: Icon, title, body }) => (
              <div key={k}>
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-voice-soft text-voice-ink">
                    <Icon size={18} aria-hidden />
                  </span>
                  <span className="tabular font-display text-sm font-semibold text-text-dim">{k}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Languages ───────────────────────────────────────────────── */}
      <section id="languages" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 text-center sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          People don't switch to English. Neither should your agent.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-text-muted">
          The agent listens and replies in the language the person speaks. Amma hears Tamil, not a
          translation of English.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          {LANGUAGES.map((l) => (
            <span key={l} className="rounded-full border border-border bg-bg-card px-4 py-2 text-sm font-medium">
              {l}
            </span>
          ))}
        </div>
      </section>

      {/* ── CTA band ────────────────────────────────────────────────── */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-accent px-6 py-14 text-center text-band-text sm:py-20">
          {/* A small sunrise inside the ink band ties the page's end to its start */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(55% 90% at 50% 125%, rgba(249,115,22,0.7) 0%, rgba(251,146,60,0.25) 45%, rgba(251,146,60,0) 75%), radial-gradient(30% 70% at 5% 120%, rgba(45,180,165,0.35) 0%, rgba(45,180,165,0) 70%), radial-gradient(30% 70% at 95% 120%, rgba(45,180,165,0.35) 0%, rgba(45,180,165,0) 70%)",
            }}
          />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight text-band-text sm:text-4xl">Give your phone a voice.</h2>
            <p className="mx-auto mt-4 max-w-md text-base text-band-muted">
              Set up your first agent and listen to its first call today.
            </p>
            <div className="mt-8 flex justify-center">
              <Link
                to="/register"
                className="inline-flex h-12 items-center gap-2 rounded-full bg-bg px-6 text-[15px] font-semibold text-text transition-transform active:scale-[0.98]"
              >
                Get started <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-sm font-medium text-text-muted">
            <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-accent">
              <span className="h-2 w-2 rounded-full bg-voice" />
            </span>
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

function Bubble({
  side,
  delay,
  translation,
  children,
}: {
  side: "agent" | "person";
  delay: number;
  translation: string;
  children: React.ReactNode;
}) {
  const isAgent = side === "agent";
  return (
    <div
      className={`animate-fade-up flex ${isAgent ? "justify-start" : "justify-end"}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div
        className={
          isAgent
            ? "max-w-[85%] rounded-2xl rounded-bl-md border border-border bg-bg-subtle px-3.5 py-2.5"
            : "max-w-[85%] rounded-2xl rounded-br-md bg-voice-soft px-3.5 py-2.5"
        }
      >
        <p className="mb-0.5 text-[11px] font-semibold text-text-dim">{isAgent ? "Agent" : "Amma"}</p>
        <p lang="ta" className="text-[15px] leading-relaxed text-text">
          {children}
        </p>
        <p className="mt-1 text-xs text-text-muted">{translation}</p>
      </div>
    </div>
  );
}
