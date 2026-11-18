/**
 * Vasool, as the dashboard sees it.
 *
 * Two shapes are easy to confuse and are named apart here the way they are in
 * the database:
 *
 *   Customer  someone who owes money, and the standing arrangement with them
 *   Invoice   one amount, owed once, with its own chase
 *
 * A customer is not a person who pays monthly. The arrangement is on the
 * customer; each month's actual money is an invoice of its own, because that
 * is the thing that gets paid, chased, disputed or written off.
 */

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  language: string;
  timezone: string;
  /** The standing arrangement. Both set, or both null. */
  billing_amount: string | null;
  billing_day: number | null;
  billing_label: string | null;
  notes: string | null;
  archived_at: string | null;
  /** Set means STOP. Read-only everywhere, by design. */
  opted_out_at: string | null;
  opt_out_reason: string | null;
  outstanding: string;
  open_invoices: number;
}

export interface CustomerCreate {
  name: string;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  language?: string;
  timezone?: string;
  billing_amount?: string | null;
  billing_day?: number | null;
  billing_label?: string | null;
  notes?: string | null;
  /** The server refuses without this. It is the compliance gate, not a tick. */
  consent_confirmed: boolean;
}

export interface CustomerUpdate {
  name?: string;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  language?: string;
  billing_amount?: string | null;
  billing_day?: number | null;
  billing_label?: string | null;
  notes?: string | null;
}

export interface CustomerImportRow {
  name: string;
  phone?: string | null;
  email?: string | null;
  language?: string;
  billing_amount?: string | null;
  billing_day?: number | null;
}

/**
 * What an import did, including what it refused.
 *
 * Duplicates are reported rather than silently merged or silently added: two
 * rows for Kumar means two invoices and two chases every month.
 */
export interface ImportResult {
  added: number;
  duplicates: string[];
  rejected: { row: number; name: string; why: string }[];
}

export type InvoiceStatus =
  | "open"
  | "partly_paid"
  | "paid"
  | "written_off"
  | "disputed";

export interface Invoice {
  id: string;
  number: string;
  description: string | null;
  customer_id: string;
  customer_name: string;
  amount: string;
  paid_amount: string | null;
  outstanding: string;
  issued_on: string;
  due_on: string;
  status: InvoiceStatus;
  /** Negative means it is not due yet. */
  days_overdue: number;
  paid_at: string | null;
  payment_ref: string | null;
  payment_link_url: string | null;
  /** The customer's claim, which is not the same as being paid. */
  customer_says_paid_at: string | null;
  chase_steps_left: number;
}

export interface InvoiceCreate {
  customer_id: string;
  amount: string;
  due_on: string;
  issued_on?: string;
  number?: string;
  description?: string;
  notes?: string;
}

export type Tone = "friendly" | "neutral" | "firm";

export interface ChaseStep {
  /** Negative is before the due date. */
  offset_days: number;
  tone: Tone;
  channels: string[];
}

export interface ChasePolicy {
  id: string;
  name: string;
  steps: ChaseStep[];
  stop_after_days: number;
}

export interface AgeingBucket {
  key: string;
  label: string;
  amount: string;
  customers: number;
  invoices: number;
}

/**
 * The owner's screen. This is the product: the pile of money he had written
 * off, with a number next to it.
 */
export interface OutstandingSummary {
  total_outstanding: string;
  /** Customers who owe something right now. */
  total_customers: number;
  /**
   * Everyone on the roster, owing or not.
   *
   * The two differ on the best day this product has — everything collected,
   * nobody owing. Without this the screen cannot tell "nothing owed because
   * they all paid" from "nothing owed because you have not added anyone".
   */
  roster_customers: number;
  buckets: AgeingBucket[];
  collected_this_month: string;
  opted_out_customers: number;
  /** Invoices where the customer tapped "Already paid" and nobody has checked. */
  says_paid_unconfirmed: number;
}
