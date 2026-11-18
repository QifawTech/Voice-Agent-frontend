import client from "./client";
import type {
  ChasePolicy,
  Customer,
  CustomerCreate,
  CustomerImportRow,
  CustomerUpdate,
  ImportResult,
  Invoice,
  InvoiceCreate,
  OutstandingSummary,
} from "@/types/vasool";

// ---- Customers ----

export async function listCustomers(
  agentId: string,
  includeArchived = false,
): Promise<Customer[]> {
  const { data } = await client.get<Customer[]>(
    `/api/v1/agents/${agentId}/customers`,
    { params: { include_archived: includeArchived } },
  );
  return data;
}

export async function createCustomer(
  agentId: string,
  payload: CustomerCreate,
): Promise<Customer> {
  const { data } = await client.post<Customer>(
    `/api/v1/agents/${agentId}/customers`,
    payload,
  );
  return data;
}

export async function updateCustomer(
  agentId: string,
  customerId: string,
  payload: CustomerUpdate,
): Promise<Customer> {
  const { data } = await client.patch<Customer>(
    `/api/v1/agents/${agentId}/customers/${customerId}`,
    payload,
  );
  return data;
}

/**
 * Paste-from-Excel.
 *
 * The consent confirmation covers the whole batch, which is why it is a
 * parameter here rather than a field on each row.
 */
export async function importCustomers(
  agentId: string,
  rows: CustomerImportRow[],
  consentConfirmed: boolean,
): Promise<ImportResult> {
  const { data } = await client.post<ImportResult>(
    `/api/v1/agents/${agentId}/customers/import`,
    { rows, consent_confirmed: consentConfirmed },
  );
  return data;
}

/** Never a delete. The invoice history has to survive the customer leaving. */
export async function archiveCustomer(
  agentId: string,
  customerId: string,
): Promise<Customer> {
  const { data } = await client.post<Customer>(
    `/api/v1/agents/${agentId}/customers/${customerId}/archive`,
  );
  return data;
}

// ---- Invoices ----

export async function listInvoices(
  agentId: string,
  status?: string,
): Promise<Invoice[]> {
  const { data } = await client.get<Invoice[]>(
    `/api/v1/agents/${agentId}/invoices`,
    { params: status ? { status } : undefined },
  );
  return data;
}

export async function raiseInvoice(
  agentId: string,
  payload: InvoiceCreate,
): Promise<Invoice> {
  const { data } = await client.post<Invoice>(
    `/api/v1/agents/${agentId}/invoices`,
    payload,
  );
  return data;
}

/**
 * The manual tick.
 *
 * Always available whatever the payment link says: customers pay in cash, by
 * an old UPI habit, or by a bank transfer nobody told the platform about.
 * Sending less than the outstanding amount records a part payment instead,
 * and the chase then asks for the balance.
 */
export async function markPaid(
  invoiceId: string,
  payload: { amount?: string; payment_ref?: string },
): Promise<Invoice> {
  const { data } = await client.post<Invoice>(
    `/api/v1/invoices/${invoiceId}/paid`,
    payload,
  );
  return data;
}

/** Write off or dispute. Both stop the chase. */
export async function changeInvoiceStatus(
  invoiceId: string,
  status: "written_off" | "disputed",
  reason?: string,
): Promise<Invoice> {
  const { data } = await client.post<Invoice>(
    `/api/v1/invoices/${invoiceId}/status`,
    { status, reason },
  );
  return data;
}

// ---- Chase policy ----

export async function getChasePolicy(agentId: string): Promise<ChasePolicy> {
  const { data } = await client.get<ChasePolicy>(
    `/api/v1/agents/${agentId}/chase-policy`,
  );
  return data;
}

export async function setChasePolicy(
  agentId: string,
  payload: Omit<ChasePolicy, "id">,
): Promise<ChasePolicy> {
  const { data } = await client.put<ChasePolicy>(
    `/api/v1/agents/${agentId}/chase-policy`,
    payload,
  );
  return data;
}

// ---- The owner's screen ----

export async function getOutstanding(
  agentId: string,
): Promise<OutstandingSummary> {
  const { data } = await client.get<OutstandingSummary>(
    `/api/v1/agents/${agentId}/outstanding`,
  );
  return data;
}

/** Raise this month's standing invoices now, rather than waiting for tonight. */
export async function runBilling(agentId: string): Promise<Invoice[]> {
  const { data } = await client.post<Invoice[]>(
    `/api/v1/agents/${agentId}/billing-run`,
  );
  return data;
}
