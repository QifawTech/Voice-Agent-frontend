/**
 * Amounts, as an Indian reader expects them.
 *
 * ₹1,24,500 — not ₹124,500. Lakhs group in twos after the first three digits.
 * Getting this wrong is small and costly: a figure grouped the foreign way is
 * the giveaway that a message was not written here, and a message that looks
 * foreign looks like a scam to the person being asked for money.
 *
 * Mirrors `format_rupees` in the backend's message_builder.py, which does the
 * same job for the message itself. The two must agree, or the dashboard and
 * the WhatsApp message disagree about the same invoice.
 */
export function rupees(amount: string | number | null | undefined): string {
  const value = Math.round(Number(amount ?? 0));
  if (!Number.isFinite(value)) return "₹0";

  const text = String(Math.abs(value));
  let grouped = text;

  if (text.length > 3) {
    let head = text.slice(0, -3);
    const tail = text.slice(-3);
    const parts: string[] = [];
    while (head.length > 2) {
      parts.unshift(head.slice(-2));
      head = head.slice(0, -2);
    }
    if (head) parts.unshift(head);
    grouped = `${parts.join(",")},${tail}`;
  }

  return `${value < 0 ? "-" : ""}₹${grouped}`;
}

/**
 * How late an invoice is, in words rather than a signed integer.
 *
 * "-3" is not something anyone reads as "due in three days", and the sign is
 * exactly the thing that gets misread on a screen full of numbers.
 */
export function overdueWords(days: number): string {
  if (days < -1) return `due in ${Math.abs(days)} days`;
  if (days === -1) return "due tomorrow";
  if (days === 0) return "due today";
  if (days === 1) return "1 day overdue";
  return `${days} days overdue`;
}
