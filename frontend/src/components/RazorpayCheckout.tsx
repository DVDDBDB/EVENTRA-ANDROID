import { useEffect, useRef } from "react";
import { colors } from "@/src/theme";
import type { RazorpayCheckoutProps } from "./RazorpayCheckout.types";

// Web implementation — loads Razorpay's hosted checkout.js and opens it.
function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as any).Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load Razorpay"));
    document.body.appendChild(s);
  });
}

export default function RazorpayCheckout({
  order,
  eventName,
  name,
  contact,
  onSuccess,
  onClose,
}: RazorpayCheckoutProps) {
  const openedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!order) {
      openedFor.current = null;
      return;
    }
    if (openedFor.current === order.order_id) return;
    openedFor.current = order.order_id;

    let cancelled = false;
    (async () => {
      try {
        await loadScript();
        if (cancelled) return;
        const rzp = new (window as any).Razorpay({
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          name: "EventVexa",
          description: eventName,
          order_id: order.order_id,
          prefill: { name: name || "", contact: contact || "" },
          theme: { color: colors.brandPrimary },
          handler: (resp: any) => {
            onSuccess({
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            });
          },
          modal: { ondismiss: () => onClose() },
        });
        rzp.on("payment.failed", () => onClose());
        rzp.open();
      } catch {
        onClose();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [order, eventName, name, contact, onSuccess, onClose]);

  return null;
}
