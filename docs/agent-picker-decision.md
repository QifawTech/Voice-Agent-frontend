# Decision: agents as a first-class choice, picked on a switchboard

**Date:** 2026-11-09
**Status:** Decided, not started
**Applies to:** `Voice-Agent-frontend`, `Voice-Agent-backend`

---

## The decision

The platform stops being a restaurant product that might do other things, and becomes
a platform where you **pick what your agent does**. The picker is direction **B, the
switchboard**: a dark panel in the same style as the dashboard call band, where each
agent type is a channel on a board marked **Incoming** or **Outgoing**.

Mockups of all three options considered: [`design-system/agent-picker.html`](../design-system/agent-picker.html)

### Why B

- It teaches the distinction the rest of the product depends on: a restaurant agent
  **waits** for a call, a reminder agent **makes** one. Every generic card-grid picker
  hides that. This one leads with it.
- Setup and daily use end up looking like one machine, because the picker reuses the
  dashboard's dark band rather than inventing a second visual language for onboarding.
- Each row carries a real line the agent would say, so the choice is made by
  recognising a conversation, not by reading a feature list.

### Why not the others

- **A, "Hear it first"** — each option is a transcript with a play button, so the
  product demonstrates itself at the moment of choice. Strongest sales moment, but it
  needs real audio per language, and two options is already the comfortable maximum.
  *Worth revisiting for the marketing site.*
- **C, "In your own words"** — plain sentences, no cards, no icons. Scales best to six
  verticals and reads fastest. Rejected for now as too quiet: it spends nothing on
  showing that this product speaks. *Revisit if the list grows past four agent types.*

---

## What makes this cheap: the platform is already generic

Worth recording, because it is not obvious from the outside.

`tenant_tools` is **not** a restaurant table. It is a generic "call any HTTP API by
voice" recipe:

| Column group | Purpose |
|---|---|
| `name`, `description`, `parameters` | the LLM-facing contract |
| `http_method`, `path_template`, `query/body/headers_template` | the HTTP call |
| `success_template` | how to speak the result aloud |

Restaurant behaviour comes entirely from `app/services/tool_presets.py`, which is a
flat `PRESETS` list of 8 tools (`get_greeting`, `check_menu`, `get_item_details`,
`get_item_price`, `create_order`, `get_order`, `cancel_order`, `get_payment_info`)
seeded into each new tenant via `DEFAULT_PRESET_NAMES`.

**So a new vertical is a second preset pack, not a second platform.**

What is genuinely restaurant-specific today:

1. the `PRESETS` list
2. the `order_events` table and the Orders page
3. three dashboard metrics — Revenue, Call to order, Most ordered
4. `upi_id` on `tenants`
5. wording throughout

---

## The hard part is not the UI

Restaurants are **inbound**. Reminders are **outbound** — at 21:00 something must wake
up and reach the user. Nothing in the backend can do that today. (Confirmed while
fixing the blank dashboard charts: there is no scheduler anywhere in the service,
which is also why `daily_analytics` had zero rows.)

Required before any reminder UI is worth building:

- a scheduler — APScheduler is sufficient at current volume
- repeat rules — "monthly on the 5th", "daily at 21:00", "yearly on 12 March"
- an outbound channel — push, SMS or WhatsApp; outbound voice is most on-brand but
  costs money per reminder
- a state machine per occurrence — scheduled → sent → acknowledged / snoozed / missed

**Do not ship the switchboard card before the engine behind it works.** A card that
leads to a reminders page which cannot remind anyone is worse than no card.

---

## Open question, must be settled before any code

**Can one account run more than one agent?**

Example: the owner of Spice Garden also wants reminders for their own electricity bill,
on the same login.

| | Effort | Consequence |
|---|---|---|
| **One agent per account** | a `vertical` column on `tenants` | picker shows once at signup, never again; the switchboard is a one-time wizard |
| **Many agents per account** | `Agent` becomes a real entity; today's `Tenant` is really an *Account* that owns agents | the switchboard becomes permanent navigation; users discover the platform is more than one thing |

**Recommendation: many.** `tenant_tools`, `voice_config` and the conversation logs are
already per-tenant, so they become per-agent with little change.

Note the strain either way: the current model assumes a tenant is *a business with
customers*. Sub-tenants, `api_base_url`, `upi_id` and the embeddable widget mean
nothing to one person tracking their own bills. If the personal assistant becomes a
real second product rather than a demonstration of flexibility, the honest answer may
be to share the voice engine but give it its own app and its own user model.

---

## Frontend changes, when the time comes

Three seams, in this order:

**1. Navigation.** `src/components/layout/nav.ts` is already the single source for both
the sidebar and the header breadcrumb. Turn the constant into a function of the agent's
vertical:

```
shared       Dashboard · Conversations · Voice test · Widget · Settings
restaurant   + Orders
assistant    + Reminders
```

**2. The dashboard shell stays; the middle swaps.** The "Live line" layout is already
vertical-neutral.

| Slot | Restaurant | Assistant |
|---|---|---|
| Dark call band | unchanged | unchanged |
| Five metrics | Calls, Orders, Revenue, Call to order, Average call | Active, Due today, Sent this week, Acknowledged, Missed |
| Side panel | Most ordered | Next 7 days |
| Charts | Calls vs orders | Sent vs acknowledged |

**3. A Reminders page — an agenda, not a table.** Reminders are time-shaped, so group
them by Overdue / Today / This week / Later, write repeat rules in plain words
("Every month on the 5th"), and give each row one primary action. Generalise the
existing `OrderTicket` component rather than writing a second record card.

**4. The switcher.** The sidebar brand block becomes the agent list plus "New agent".
This is the only permanent new navigation the whole idea requires.

---

## Tokens: add almost nothing

The palette is already vertical-neutral — zinc neutrals, one teal accent. Resist adding
category colours for bills / health / subscriptions. Map reminder lifecycle onto the
semantic status colours that already exist:

```css
--color-overdue:   var(--color-danger);
--color-due-soon:  var(--color-warning);
--color-done:      var(--color-success);
--color-scheduled: var(--color-text-dim);
```

That restraint is what will make both verticals feel like one company's work.

---

## Sequencing

1. Settle the open question above — one agent per account, or many.
2. Backend: scheduler, repeat rules, one outbound channel, one working reminder. No UI.
3. The Reminders page.
4. Vertical-aware navigation and dashboard.
5. The switchboard picker and the sidebar switcher, wired so that picking actually
   seeds the tool preset pack, the starting prompt and the setup checklist — not just a
   saved label.

Show only agent types that are built. An option greyed out as "coming soon" costs more
trust than it buys.

---

## Related

- Picker mockups: [`design-system/agent-picker.html`](../design-system/agent-picker.html)
- Console direction mockups: [`design-system/directions.html`](../design-system/directions.html)
- Design system: `design-system/voice-agent-console/MASTER.md`
