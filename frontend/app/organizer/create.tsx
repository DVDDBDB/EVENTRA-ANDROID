import React, { useState } from "react";
import { View, Text, Pressable, TextInput, ActivityIndicator, Modal, FlatList } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CaretDown, Check, X, Coins } from "phosphor-react-native";
import { api, ApiError } from "@/src/api/client";
import { genresToCategories, citiesToNames } from "@/src/api/adapters";
import { useToast } from "@/src/components/Toast";
import { makeStyles, fonts, colors } from "@/src/theme";

export default function CreateEvent() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [genre, setGenre] = useState("");
  const [city, setCity] = useState("");
  const [venue, setVenue] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:00");
  const [banner, setBanner] = useState("");
  const [free, setFree] = useState(false);
  const [price, setPrice] = useState("");
  const [capacity, setCapacity] = useState("");
  const [picker, setPicker] = useState<null | "genre" | "city">(null);

  // eventvexa requires a banner before publishing — fall back to a stock image.
  const DEFAULT_BANNER =
    "https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=1200&q=80&auto=format&fit=crop";

  const { data: genres } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => genresToCategories(await api.get<any[]>("/genres")),
  });
  const { data: cities } = useQuery({
    queryKey: ["cities"],
    queryFn: async () => citiesToNames(await api.get<any[]>("/cities")),
  });

  const create = useMutation({
    mutationFn: async () => {
      const draft = await api.post<{ id: string }>("/organizer/events", { title: title.trim() });
      const id = draft.id;
      await api.put(`/organizer/events/${id}`, {
        title: title.trim(),
        description: description.trim(),
        genre,
        category: genre,
        banner: banner.trim() || DEFAULT_BANNER,
        occurrences: [
          {
            label: "",
            date,
            time,
            venue: venue.trim(),
            address: `${venue.trim()}, ${city}`,
            city,
            status: "scheduled",
            mode: "public",
            requires_payment: !free,
            is_free: free,
            on_sale: true,
            ticket_categories: [
              {
                name: free ? "Free RSVP" : "General",
                type: "Regular",
                price: free ? 0 : Number(price) || 0,
                quantity: Number(capacity) || 100,
              },
            ],
          },
        ],
      });
      await api.post(`/organizer/events/${id}/submit-review`).catch(() => {});
      await api.post(`/organizer/events/${id}/publish`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizer-events"] });
      queryClient.invalidateQueries({ queryKey: ["organizer-dashboard"] });
      toast.show("Event published and live!", "success");
      router.back();
    },
    onError: (e) => toast.show(e instanceof ApiError ? e.message : "Could not create event", "error"),
  });

  const valid =
    title.trim().length > 2 && genre && city && venue.trim().length > 1 && /^\d{4}-\d{2}-\d{2}$/.test(date) && (free || Number(price) > 0);

  const onSubmit = () => {
    if (!valid) {
      toast.show("Fill all required fields (date as YYYY-MM-DD)", "error");
      return;
    }
    create.mutate();
  };

  const options = picker === "genre" ? genres ?? [] : picker === "city" ? cities ?? [] : [];
  const selected = picker === "genre" ? genre : city;
  const setSelected = (v: string) => {
    if (picker === "genre") setGenre(v);
    else setCity(v);
    setPicker(null);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable testID="back-button" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <Text style={styles.headerTitle}>Create event</Text>
      </View>

      <KeyboardAwareScrollView
        bottomOffset={80}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <Field label="Event title">
          <TextInput testID="in-title" value={title} onChangeText={setTitle} placeholder="e.g. Sufi Nights Live" placeholderTextColor={colors.muted} style={styles.input} />
        </Field>

        <Field label="Description">
          <TextInput
            testID="in-desc"
            value={description}
            onChangeText={setDescription}
            placeholder="Tell people what to expect"
            placeholderTextColor={colors.muted}
            style={[styles.input, styles.textarea]}
            multiline
          />
        </Field>

        <Field label="Category">
          <Pressable testID="pick-genre" style={styles.select} onPress={() => setPicker("genre")}>
            <Text style={[styles.selectText, !genre && styles.placeholder]}>{genre || "Select a category"}</Text>
            <CaretDown size={16} color={colors.muted} weight="bold" />
          </Pressable>
        </Field>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="City">
              <Pressable testID="pick-city" style={styles.select} onPress={() => setPicker("city")}>
                <Text style={[styles.selectText, !city && styles.placeholder]} numberOfLines={1}>{city || "City"}</Text>
                <CaretDown size={16} color={colors.muted} weight="bold" />
              </Pressable>
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Venue">
              <TextInput testID="in-venue" value={venue} onChangeText={setVenue} placeholder="Venue name" placeholderTextColor={colors.muted} style={styles.input} />
            </Field>
          </View>
        </View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Date (YYYY-MM-DD)">
              <TextInput testID="in-date" value={date} onChangeText={setDate} placeholder="2026-12-20" placeholderTextColor={colors.muted} style={styles.input} keyboardType="numbers-and-punctuation" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Time">
              <TextInput testID="in-time" value={time} onChangeText={setTime} placeholder="19:00" placeholderTextColor={colors.muted} style={styles.input} />
            </Field>
          </View>
        </View>

        <Field label="Banner image URL (optional — a default is used if empty)">
          <TextInput testID="in-banner" value={banner} onChangeText={setBanner} placeholder="https://..." placeholderTextColor={colors.muted} style={styles.input} autoCapitalize="none" />
        </Field>

        <Pressable testID="toggle-free" style={styles.freeRow} onPress={() => setFree((v) => !v)}>
          <Coins size={18} color={colors.accent} weight="fill" />
          <Text style={styles.freeText}>Free event</Text>
          <View style={[styles.check, free && styles.checkOn]}>{free ? <Check size={14} color={colors.onBrand} weight="bold" /> : null}</View>
        </Pressable>

        <View style={styles.row}>
          {!free ? (
            <View style={{ flex: 1 }}>
              <Field label="Ticket price (₹)">
                <TextInput testID="in-price" value={price} onChangeText={setPrice} placeholder="299" placeholderTextColor={colors.muted} style={styles.input} keyboardType="number-pad" />
              </Field>
            </View>
          ) : null}
          <View style={{ flex: 1 }}>
            <Field label="Capacity">
              <TextInput testID="in-capacity" value={capacity} onChangeText={setCapacity} placeholder="100" placeholderTextColor={colors.muted} style={styles.input} keyboardType="number-pad" />
            </Field>
          </View>
        </View>

        <Pressable
          testID="submit-event"
          style={[styles.submit, !valid && styles.submitDisabled]}
          onPress={onSubmit}
          disabled={create.isPending}
        >
          {create.isPending ? <ActivityIndicator color={colors.onBrand} /> : <Text style={styles.submitText}>Publish event</Text>}
        </Pressable>
      </KeyboardAwareScrollView>

      <Modal visible={picker !== null} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setPicker(null)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Select {picker}</Text>
            <Pressable onPress={() => setPicker(null)} hitSlop={8}>
              <X size={22} color={colors.onSurface} weight="bold" />
            </Pressable>
          </View>
          <FlatList
            data={options}
            keyExtractor={(o) => o}
            renderItem={({ item }) => {
              const active = item === selected;
              return (
                <Pressable style={styles.optRow} onPress={() => setSelected(item)}>
                  <Text style={[styles.optText, active && styles.optTextActive]}>{item}</Text>
                  {active && <Check size={18} color={colors.brand} weight="bold" />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border, backgroundColor: t.colors.surface },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  label: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.mutedStrong, marginBottom: 7 },
  input: { minHeight: 50, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface, backgroundColor: t.colors.surface },
  textarea: { minHeight: 90, textAlignVertical: "top" },
  select: { flexDirection: "row", alignItems: "center", height: 50, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, backgroundColor: t.colors.surface },
  selectText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface },
  placeholder: { color: t.colors.muted },
  row: { flexDirection: "row", gap: 12 },
  freeRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingHorizontal: 14, height: 54, backgroundColor: t.colors.surface, marginBottom: 14 },
  freeText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: t.colors.onSurface },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: t.colors.border, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: t.colors.brandPrimary, borderColor: t.colors.brandPrimary },
  submit: { height: 54, backgroundColor: t.colors.brandPrimary, borderRadius: t.radius.pill, alignItems: "center", justifyContent: "center", marginTop: 12 },
  submitDisabled: { opacity: 0.5 },
  submitText: { fontFamily: fonts.bodyBold, fontSize: 16, color: t.colors.onBrand },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(23,19,52,0.4)" },
  sheet: { backgroundColor: t.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 16, maxHeight: "70%" },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sheetTitle: { fontFamily: fonts.headingBold, fontSize: 18, color: t.colors.onSurface, textTransform: "capitalize" },
  optRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: t.colors.divider },
  optText: { fontFamily: fonts.bodyMedium, fontSize: 16, color: t.colors.onSurface },
  optTextActive: { fontFamily: fonts.bodyBold, color: t.colors.brand },
}));
