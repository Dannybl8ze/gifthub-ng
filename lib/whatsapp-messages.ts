// Pre-written WhatsApp messages, used when something couldn't be (or wasn't) sent
// to the shop automatically, so the customer can still reach a person with the details.

import { formatNaira } from "./format";
import { whatsappLink } from "./support-data";
import type { Order, SupportMessage } from "./types";

export function orderWhatsAppLink(o: Order): string {
  const method =
    o.paymentMethod === "cod" ? "Cash on delivery" : o.paymentMethod === "transfer" ? "Bank transfer" : "Card";
  return whatsappLink(
    [
      `Hello GiftHub NG, I'd like to place order ${o.id}.`,
      "",
      ...o.items.map((i) => `${i.qty} x ${i.name} (${formatNaira(i.price * i.qty)})`),
      `Delivery: ${formatNaira(o.deliveryFee)}`,
      `Total: ${formatNaira(o.total)}`,
      "",
      `Name: ${o.customer.name}`,
      `Phone: ${o.customer.phone}`,
      `Email: ${o.customer.email}`,
      `Address: ${o.customer.address}, ${o.customer.city}, ${o.customer.state}`,
      ...(o.customer.notes ? [`Notes: ${o.customer.notes}`] : []),
      `Preferred payment: ${method}`,
    ].join("\n")
  );
}

export function supportWhatsAppLink(m: Pick<SupportMessage, "name" | "email" | "topic" | "orderId" | "message">): string {
  return whatsappLink(
    [
      `Hello GiftHub NG, this is ${m.name} (${m.email}).`,
      `Topic: ${m.topic}${m.orderId ? `, order ${m.orderId}` : ""}`,
      "",
      m.message,
    ].join("\n")
  );
}
