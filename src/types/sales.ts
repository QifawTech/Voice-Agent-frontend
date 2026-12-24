/** Shapes returned by the Sales Assistant routes (backend app/schemas/sales.py). */

export interface SalesFieldDef {
  key: string;
  label: string;
  type: string;
  options?: string[];
  description_for_ai?: string | null;
  required_to_qualify?: boolean;
}

export interface SalesStageDef {
  key: string;
  label: string;
  kind: "open" | "won" | "lost";
  ai_may_set: boolean;
}

export interface SalesConfig {
  business: { name: string; description?: string | null; [k: string]: unknown };
  languages: string[];
  tone: string;
  instructions: string;
  welcome_message: string;
  stop_reply: string;
  extra_stop_words: string[];
  ai_enabled: boolean;
  new_conversation_gap_hours: number;
  offering_kinds: string[];
  offering_attributes: SalesFieldDef[];
  lead_fields: SalesFieldDef[];
  pipeline_stages: SalesStageDef[];
  qualification_rules: unknown[];
  [k: string]: unknown;
}

export interface SalesSettings {
  agent_id: string;
  config: SalesConfig;
  whatsapp_ready: boolean;
  whatsapp_reason: string | null;
}

export interface SalesPreset {
  id: string;
  title: string;
  for: string;
}

export interface SalesConversation {
  id: string;
  contact_id: string;
  customer_number: string;
  customer_name: string | null;
  mode: string;
  is_simulated: boolean;
  opted_out: boolean;
  needs_attention: boolean;
  attention_reason: string | null;
  unread_count: number;
  last_inbound_at: string | null;
  last_outbound_at: string | null;
  window_open: boolean;
  updated_at: string;
}

export interface SalesMessage {
  id: string;
  direction: "in" | "out";
  sender: string;
  kind: string;
  body: string | null;
  status: string;
  error: string | null;
  created_at: string;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  buttons: SavedButton[];
  media: { id: string; kind: string; filename: string; mime_type: string } | null;
  saved_message_name: string | null;
  tapped_button_id: string | null;
  /** The verified items an AI reply was built from (name, price, offer...). */
  facts: Record<string, string | number | null>[];
}

export interface SimulateResult {
  conversation_id: string;
  replies: SalesMessage[];
  needs_attention: boolean;
  attention_reason: string | null;
  opted_out: boolean;
  ai_used: boolean;
  escalated: boolean;
  captured_details: Record<string, unknown> | null;
  open_questions: { question: string; reason?: string; at?: string }[];
  context_source: string | null;
  note: string;
}

// ---------------------------------------------------------------- phase 2

export type ButtonActionType =
  | "send_saved_message"
  | "send_text"
  | "send_media"
  | "send_link"
  | "ask_ai"
  | "request_human"
  | "opt_out";

export interface ButtonAction {
  type: ButtonActionType;
  saved_message_id?: string;
  text?: string;
  media_id?: string;
  url?: string;
  instructions?: string;
}

export interface SavedButton {
  /** Empty for a new button. Made on save, never changes after. */
  id: string;
  title: string;
  action?: ButtonAction;
}

export interface SavedMessage {
  id: string;
  name: string;
  body: string;
  media_id: string | null;
  link_url: string;
  buttons: SavedButton[];
  updated_at: string;
}

export type SavedMessageInput = Omit<SavedMessage, "id" | "updated_at">;

export interface Offering {
  id: string;
  kind: string;
  code: string | null;
  name: string;
  description: string;
  category: string;
  price: string | null;
  currency: string;
  price_unit: string;
  stock_qty: number | null;
  is_available: boolean;
  attributes: Record<string, unknown>;
  link: string;
  is_active: boolean;
  photo_count: number;
  final_price: string | null;
  offer_name: string | null;
  updated_at: string;
}

export type OfferingInput = Partial<Omit<Offering, "id" | "photo_count" | "final_price" | "offer_name" | "updated_at">> & {
  name: string;
};

export interface ImportResult {
  created: number;
  updated: number;
  saved: boolean;
  errors: { row: number; error: string }[];
  unknown_columns: string[];
}

export interface Knowledge {
  id: string;
  kind: string;
  title: string;
  body: string;
  is_active: boolean;
  updated_at: string;
}

export interface Offer {
  id: string;
  name: string;
  discount_type: "percent" | "flat" | "fixed_price";
  value: string;
  applies_to: { all?: boolean; categories?: string[]; offering_ids?: string[]; kinds?: string[] };
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  live_now: boolean;
  updated_at: string;
}

export type OfferInput = Omit<Offer, "id" | "live_now" | "updated_at">;

export interface SalesMedia {
  id: string;
  kind: "image" | "document";
  filename: string;
  mime_type: string;
  size_bytes: number;
  offering_id: string | null;
  created_at: string;
}
