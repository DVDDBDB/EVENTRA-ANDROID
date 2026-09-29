export type EventItem = {
  event_id: string;
  title: string;
  category: string;
  description: string;
  venue: string;
  city: string;
  date: string;
  image_url: string;
  price: number;
  currency: string;
  organizer: string;
  tags: string[];
  popularity: number;
  featured: boolean;
  rating: number;
  rating_count: number;
};

// A single EventVexa ticket (issued inside a booking).
export type TicketItem = {
  id: string;
  booking_id: string;
  event_id: string;
  event_title: string;
  occurrence_label: string;
  venue: string;
  city: string;
  show_date: string;
  show_time: string;
  category: string;
  code: string;
  qr: string; // data:image/png;base64 QR
  status: string;
  checked_in: boolean;
  holder_name: string;
};

export type BookingLineItem = {
  category_id: string;
  name: string;
  type: string;
  unit_price: number;
  qty: number;
  line_total: number;
};

// An EventVexa booking (one purchase, may hold multiple tickets).
export type Booking = {
  id: string;
  event_id: string;
  event_title: string;
  event_banner: string;
  occurrence_label: string;
  city: string;
  venue: string;
  show_date: string;
  show_time: string;
  line_items: BookingLineItem[];
  subtotal: number;
  discount: number;
  convenience_fee: number;
  gst: number;
  credits_amount: number;
  total: number;
  status: string;
  payment_status: string;
  razorpay_payment_id?: string | null;
  ticket_count: number;
  earned_points: number;
  created_at: string;
  tickets: TicketItem[];
};

// Price quote returned by /bookings/quote.
export type BookingQuote = {
  paid: boolean;
  line_items: (BookingLineItem & { checkpoint_ids?: string[] })[];
  total_qty: number;
  currency_symbol: string;
  subtotal: number;
  discount: number;
  convenience_fee: number;
  gst: number;
  credits_amount: number;
  credits_points: number;
  total: number;
  earn_points: number;
};

export type Recommendation = { event: EventItem; reason: string };
