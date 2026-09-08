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

export type TicketItem = {
  ticket_id: string;
  user_id: string;
  event_id: string;
  event_title: string;
  event_venue: string;
  event_city: string;
  event_date: string;
  event_image: string;
  section: string;
  seat: string;
  quantity: number;
  price_paid: number;
  currency: string;
  qr_data: string;
  status: string;
  items?: { name: string; price: number; quantity: number }[];
  attendee_name?: string;
  attendee_mobile?: string;
  fees?: number;
  purchased_at: string;
};

export type Recommendation = { event: EventItem; reason: string };
