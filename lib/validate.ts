// Server-side checks for everything the public can send us. The browser's own
// form validation is a convenience; these are the rules that actually apply.

import { getProductById } from "./mock-data";
import { COD_STATES, NIGERIAN_STATES } from "./states";
import { SUPPORT_TOPICS } from "./support-data";
import type { Order, SupportMessage } from "./types";

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export interface OrderInput {
  customer: Order["customer"];
  items: Array<{ productId: string; qty: number }>;
  paymentMethod: Order["paymentMethod"];
}

export type SupportInput = Pick<SupportMessage, "name" | "email" | "topic" | "orderId" | "message">;

const PAYMENT_METHODS: Order["paymentMethod"][] = ["card-placeholder", "transfer", "cod"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9+()\-\s]+$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Trims, drops control characters (keeping line breaks where wanted) and returns "" for non-strings. */
function clean(v: unknown, multiline = false): string {
  if (typeof v !== "string") return "";
  const stripped = multiline
    ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "")
    : v.replace(/[\u0000-\u001F\u007F]/g, " ");
  return stripped.trim();
}

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

function lengthOk(value: string, min: number, max: number): boolean {
  return value.length >= min && value.length <= max;
}

export function parseOrderInput(body: unknown): Parsed<OrderInput> {
  if (!isRecord(body) || !isRecord(body.customer) || !Array.isArray(body.items)) return fail("Invalid order.");
  const c = body.customer;

  const customer: Order["customer"] = {
    name: clean(c.name),
    email: clean(c.email),
    phone: clean(c.phone),
    address: clean(c.address),
    city: clean(c.city),
    state: clean(c.state),
    notes: clean(c.notes, true) || undefined,
  };
  if (!lengthOk(customer.name, 2, 80)) return fail("Please enter your full name.");
  if (!EMAIL.test(customer.email) || customer.email.length > 120) return fail("Please enter a valid email address.");
  const digits = customer.phone.replace(/\D/g, "").length;
  if (!PHONE.test(customer.phone) || digits < 7 || digits > 15) return fail("Please enter a valid phone number.");
  if (!lengthOk(customer.address, 5, 200)) return fail("Please enter your street address.");
  if (!lengthOk(customer.city, 2, 60)) return fail("Please enter your city.");
  if (!NIGERIAN_STATES.includes(customer.state)) return fail("Please choose a state.");
  if (customer.notes && customer.notes.length > 500) return fail("Delivery notes are limited to 500 characters.");

  const paymentMethod = body.paymentMethod as Order["paymentMethod"];
  if (!PAYMENT_METHODS.includes(paymentMethod)) return fail("Please choose a payment method.");
  if (paymentMethod === "cod" && !COD_STATES.includes(customer.state)) {
    return fail("Cash on delivery is only available in Lagos and Abuja. Please choose another payment method.");
  }

  if (body.items.length < 1 || body.items.length > 30) return fail("Your cart is empty or too large.");
  const quantities = new Map<string, number>();
  for (const item of body.items) {
    if (!isRecord(item) || typeof item.productId !== "string") return fail("Invalid cart item.");
    const qty = item.qty;
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1) return fail("Invalid quantity.");
    const product = getProductById(item.productId);
    if (!product) return fail("One of the items in your cart is no longer available.");
    if (!product.inStock) return fail(`${product.name} is out of stock.`);
    quantities.set(product.id, (quantities.get(product.id) ?? 0) + qty);
  }
  const items = [...quantities].map(([productId, qty]) => ({ productId, qty }));
  if (items.some((i) => i.qty > 50)) return fail("For more than 50 of one item, please contact us about bulk orders.");

  return { ok: true, value: { customer, items, paymentMethod } };
}

export function parseSupportInput(body: unknown): Parsed<SupportInput> {
  if (!isRecord(body)) return fail("Invalid message.");
  const value: SupportInput = {
    name: clean(body.name),
    email: clean(body.email),
    topic: clean(body.topic),
    orderId: clean(body.orderId) || undefined,
    message: clean(body.message, true),
  };
  if (!lengthOk(value.name, 2, 80)) return fail("Please enter your name.");
  if (!EMAIL.test(value.email) || value.email.length > 120) return fail("Please enter a valid email address.");
  if (!(SUPPORT_TOPICS as readonly string[]).includes(value.topic)) return fail("Please choose a topic.");
  if (value.orderId && value.orderId.length > 40) return fail("That order number is too long.");
  if (!lengthOk(value.message, 2, 2000)) return fail("Please write a message (up to 2,000 characters).");
  return { ok: true, value };
}
