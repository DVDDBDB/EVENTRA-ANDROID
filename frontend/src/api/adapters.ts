import { EventItem } from "@/src/types";

// Maps an EventVexa API event object to the mobile EventItem shape.
export function vexaEventToItem(v: any): EventItem {
  return {
    event_id: v.id ?? v.event_id ?? "",
    title: v.title ?? "",
    category: v.category ?? v.genre ?? "",
    description: v.description ?? v.promo_copy ?? "",
    venue: v.venue ?? "",
    city: v.city ?? (Array.isArray(v.cities) ? v.cities[0] : "") ?? "",
    date: (Array.isArray(v.dates) ? v.dates[0] : v.date) ?? "",
    image_url: v.banner ?? v.cover ?? (Array.isArray(v.images) ? v.images[0] : "") ?? "",
    price: typeof v.min_price === "number" ? v.min_price : 0,
    currency: v.currency ?? "INR",
    organizer: v.organizer_name ?? "",
    tags: Array.isArray(v.tags) ? v.tags : [],
    popularity: v.sold ?? 0,
    featured: !!v.is_featured,
    rating: v.rating ?? v.rating_avg ?? 0,
    rating_count: v.rating_count ?? 0,
  };
}
