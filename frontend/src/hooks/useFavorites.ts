import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/src/api/client";
import { EventItem } from "@/src/types";
import { vexaEventToItem } from "@/src/api/adapters";

// EventVexa "liked" events power the mobile favorites / saved feature.
export function useFavorites() {
  return useQuery({
    queryKey: ["favorites"],
    queryFn: async () => {
      const res = await api.get<{ events: any[] }>("/me/likes");
      const events: EventItem[] = (res.events ?? []).map(vexaEventToItem);
      return { event_ids: events.map((e) => e.event_id), events };
    },
  });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => api.post<{ liked: boolean }>(`/events/${eventId}/like`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["favorites"] });
    },
  });
}
