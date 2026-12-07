// Server only. Turns validated checkout input into an order, taking every price from
// the catalogue — never from the browser.

import { randomBytes } from "node:crypto";
import { getProductById } from "./mock-data";
import { DELIVERY_FEE } from "./pricing";
import type { Order, SupportMessage } from "./types";
import type { OrderInput, SupportInput } from "./validate";

const suffix = () => randomBytes(4).toString("hex").toUpperCase();

export function buildOrder(input: OrderInput, now = new Date()): Order {
  const items = input.items.map(({ productId, qty }) => {
    const p = getProductById(productId)!; // existence was checked by parseOrderInput
    return { productId: p.id, name: p.name, price: p.price, qty, image: p.image };
  });
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return {
    id: `GH-${now.getTime().toString(36).toUpperCase()}-${suffix()}`,
    createdAt: now.toISOString(),
    customer: input.customer,
    items,
    subtotal,
    deliveryFee: DELIVERY_FEE,
    total: subtotal + DELIVERY_FEE,
    paymentMethod: input.paymentMethod,
    paymentStatus: "unpaid",
    status: "pending",
  };
}

export function buildSupportMessage(input: SupportInput, now = new Date()): SupportMessage {
  return {
    ...input,
    id: `sm-${now.getTime().toString(36)}-${suffix().toLowerCase()}`,
    createdAt: now.toISOString(),
    status: "new",
  };
}
