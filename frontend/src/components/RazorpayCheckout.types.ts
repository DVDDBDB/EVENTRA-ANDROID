export type RazorpayOrder = {
  order_id: string;
  amount: number;
  currency: string;
  key_id: string;
  total?: number;
};

export type RazorpayResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

export type RazorpayCheckoutProps = {
  order: RazorpayOrder | null;
  eventName: string;
  name?: string;
  contact?: string;
  onSuccess: (r: RazorpayResult) => void;
  onClose: () => void;
};
