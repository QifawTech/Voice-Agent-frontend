import { Link } from "react-router-dom";

/*
 * Public privacy policy, served at /privacy.
 *
 * The problem: Meta will not approve a WhatsApp Business app, and an
 * Indian business owner will not trust us with their customers' numbers,
 * unless there is a public page that says plainly what we collect, why, who
 * else sees it, and how to make us delete it. It must open without a login.
 *
 * The three values below were checked with the owner on 25 Dec 2026. The
 * email is temporary: swap it for a company address (with forwarding) when
 * one exists, and update LAST_UPDATED.
 */
const PRODUCT_NAME = "Catice";
const CONTACT_EMAIL = "arsathpersonal44@gmail.com";
const LAST_UPDATED = "25 December 2026";

type Section = { id: string; title: string; body: React.ReactNode };

const SECTIONS: Section[] = [
  {
    id: "who",
    title: "1. Who we are",
    body: (
      <>
        <p>
          {PRODUCT_NAME} ("we", "us") is a service that businesses and families
          use to answer phone calls, send reminders, follow up on payments and reply to
          customers on WhatsApp, in Indian languages and English.
        </p>
        <p>
          There are two kinds of people whose data we handle. <strong>Account holders</strong> sign
          up and set up an agent: for example a restaurant, a shop, or a son setting up his
          mother's medicine reminders. <strong>End users</strong> are the people those agents talk
          to: the restaurant's callers, the shop's WhatsApp customers, or the mother who gets the
          reminder.
        </p>
        <p>
          For end users, the account holder decides who is contacted and why. We process that data
          on their behalf and only to provide the service to them.
        </p>
      </>
    ),
  },
  {
    id: "collect",
    title: "2. What we collect",
    body: (
      <>
        <p>
          <strong>From account holders:</strong> name, email address, phone number, business name,
          a password (stored only as a one-way hash), and the setup you give us: menus, product
          catalogues, reminder schedules, invoices, customer lists and agent settings. If you
          connect your own WhatsApp Business number, we store its access details in encrypted form.
        </p>
        <p>
          <strong>From end users:</strong>
        </p>
        <ul>
          <li>Phone number and name, as given by the account holder or shown by WhatsApp.</li>
          <li>
            The messages you send to and receive from a business on WhatsApp, including text,
            button replies and any media you choose to send.
          </li>
          <li>
            On voice calls, the audio of the call while it is happening, and a written transcript
            of what was said.
          </li>
          <li>
            What happened as a result: an order placed, a reminder confirmed or missed, a payment
            promised, a question asked.
          </li>
          <li>
            Your messaging choices: whether you agreed to receive offers, and whether you replied
            STOP.
          </li>
          <li>Delivery and read status of messages, and the time of each call or message.</li>
        </ul>
        <p>
          <strong>Technical data:</strong> IP address, browser type and basic logs when someone
          uses our website or dashboard, used to keep the service secure and working.
        </p>
        <p>We do not collect payment card numbers, bank account numbers or government IDs.</p>
      </>
    ),
  },
  {
    id: "use",
    title: "3. How we use it",
    body: (
      <>
        <ul>
          <li>To run the service: answer calls, take orders, place reminder calls, reply on WhatsApp.</li>
          <li>To show the account holder what happened, for example a green tick when a reminder was confirmed.</li>
          <li>To send messages a person asked for or agreed to, and to stop when they say STOP.</li>
          <li>To keep the service secure, fix problems and prevent misuse.</li>
          <li>To meet legal obligations.</li>
        </ul>
        <p>
          We do not sell personal data. We do not use end users' messages or calls to advertise to
          them, and we do not use them to train general AI models.
        </p>
      </>
    ),
  },
  {
    id: "whatsapp",
    title: "4. WhatsApp messages",
    body: (
      <>
        <p>
          Our WhatsApp features use the WhatsApp Business Platform provided by Meta. When you
          message a business that uses {PRODUCT_NAME}, your message passes through Meta's servers
          to ours, and the reply goes back the same way. Meta's handling of that data is described
          in WhatsApp's own privacy policy.
        </p>
        <ul>
          <li>
            Writing to a business to ask a question does <strong>not</strong> count as agreeing to
            receive offers. Promotional messages go only to people who have clearly said yes.
          </li>
          <li>
            Reply <strong>STOP</strong> at any time and that business will send you no more
            automated messages. You can still write to them, and a person can still answer you.
          </li>
          <li>
            Each business is separate. Saying STOP to one business does not affect another business
            that also uses {PRODUCT_NAME}.
          </li>
          <li>We keep a record of every yes and every STOP, so your choice is always respected.</li>
        </ul>
      </>
    ),
  },
  {
    id: "share",
    title: "5. Who else sees it",
    body: (
      <>
        <p>We share data only with the companies we need to run the service, and only what they need:</p>
        <ul>
          <li><strong>Meta (WhatsApp Business Platform)</strong>: to send and receive WhatsApp messages.</li>
          <li>
            <strong>Speech providers</strong> (such as Sarvam AI, Deepgram and ElevenLabs): to turn
            speech into text and text into a natural voice during calls.
          </li>
          <li>
            <strong>AI language model providers</strong> (such as models accessed through
            OpenRouter, and DeepSeek): to understand what a person said and write a reply.
          </li>
          <li><strong>Call infrastructure</strong> (LiveKit and telephone carriers): to connect voice calls.</li>
          <li><strong>Email delivery</strong>: to send account and notification emails.</li>
          <li><strong>Hosting providers</strong>: the servers and databases where the service runs.</li>
        </ul>
        <p>
          These providers may process data outside India. We choose providers that protect data and
          use it only to provide their service to us. We may also disclose data if the law requires
          it, or to protect people from harm.
        </p>
        <p>The account holder that you deal with can also see your conversations with them.</p>
      </>
    ),
  },
  {
    id: "keep",
    title: "6. How long we keep it",
    body: (
      <>
        <p>
          We keep account data for as long as the account is open. Conversations, transcripts and
          call results are kept so the account holder can see their history, and are deleted when
          the account holder deletes them or closes their account, or when you ask us to delete
          yours (see below).
        </p>
        <p>
          Records of marketing consent and STOP requests are kept for longer, because they are the
          proof that we respected your choice. Call audio is used live to understand the speaker
          and is not stored as a recording.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "7. How we protect it",
    body: (
      <p>
        Data travels over encrypted connections (HTTPS/TLS). Passwords are stored only as one-way
        hashes, and access keys for connected WhatsApp numbers are encrypted. Each business can see
        only its own data. Only staff who need access to run the service have it. No system is
        perfectly secure, but we work to protect your data and will tell affected people if a
        serious breach happens.
      </p>
    ),
  },
  {
    id: "rights",
    title: "8. Your choices and rights",
    body: (
      <>
        <p>You can ask us to:</p>
        <ul>
          <li>tell you what data we hold about you,</li>
          <li>correct data that is wrong,</li>
          <li>delete your data,</li>
          <li>stop messaging you (or simply reply STOP on WhatsApp).</li>
        </ul>
        <p>
          <strong>To delete your data</strong>, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the phone number or email
          address it is linked to, and, if you know it, the name of the business you were in touch
          with. We will confirm it is you and delete it within 30 days, except records the law
          requires us to keep. Account holders can also delete conversations and contacts
          themselves from the dashboard.
        </p>
        <p>
          These rights apply under India's Digital Personal Data Protection Act, 2023, and similar
          laws where you live.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "9. Children",
    body: (
      <p>
        {PRODUCT_NAME} is not meant for children under 18. Account holders must be adults. If you
        believe a child's data has reached us, contact us and we will delete it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "10. Changes to this policy",
    body: (
      <p>
        If we change this policy, we will update the date at the top of this page. For important
        changes, we will also tell account holders by email.
      </p>
    ),
  },
  {
    id: "contact",
    title: "11. Contact us",
    body: (
      <p>
        Questions, requests or complaints about privacy: email{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. {PRODUCT_NAME}, India.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-accent">
              <span className="h-2.5 w-2.5 rounded-full bg-voice" />
            </span>
            {PRODUCT_NAME}
          </Link>
          <Link to="/" className="text-sm text-text-muted hover:text-text">
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
        <p className="mt-2 text-sm text-text-dim">Last updated: {LAST_UPDATED}</p>
        <p className="mt-6 text-base leading-relaxed text-text-muted">
          This page explains what personal data {PRODUCT_NAME} collects, why, who else sees it, and
          how you can have it deleted.
        </p>

        <nav aria-label="Contents" className="mt-8 rounded-xl border border-border p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-text-dim">Contents</p>
          <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-text-muted hover:text-text">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="policy mt-10 space-y-10">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-6">
              <h2 className="text-xl font-semibold">{s.title}</h2>
              <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-text-muted [&_a]:text-voice-ink [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-text [&_ul]:space-y-1.5">
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-border">
        <p className="mx-auto max-w-3xl px-4 py-8 text-xs text-text-dim sm:px-6">
          © {new Date().getFullYear()} {PRODUCT_NAME}
        </p>
      </footer>
    </div>
  );
}
