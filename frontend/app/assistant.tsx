import React, { useState, useRef, useCallback } from "react";
import { View, Text, TextInput, Pressable, FlatList, ActivityIndicator, Platform } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { PaperPlaneRight, Sparkle, ArrowLeft } from "phosphor-react-native";
import { api } from "@/src/api/client";
import { vexaEventToItem } from "@/src/api/adapters";
import { EventItem } from "@/src/types";
import { formatShortDate, formatPriceOnwards } from "@/src/format";
import { makeStyles, fonts, colors } from "@/src/theme";

type Msg = { id: string; role: "user" | "assistant"; content: string; events?: EventItem[] };

const QUICK = ["Live music this month", "Free tech events", "Something fun this weekend"];

export default function Assistant() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const listRef = useRef<FlatList<Msg>>(null);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const send = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || sending) return;
      const userMsg: Msg = { id: `u${Date.now()}`, role: "user", content: clean };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setSending(true);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
      try {
        const res = await api.post<{ reply: string; events: any[] }>("/ai/customer/find", {
          query: clean,
          city: null,
        });
        const events = (res.events ?? []).map(vexaEventToItem);
        setMessages((prev) => [
          ...prev,
          {
            id: `a${Date.now()}`,
            role: "assistant",
            content: res.reply || (events.length ? "Here are some events you might love:" : "I couldn't find a match — try another vibe or city."),
            events,
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          { id: `a${Date.now()}`, role: "assistant", content: "Something went wrong. Please try again." },
        ]);
      } finally {
        setSending(false);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
      }
    },
    [messages, sending]
  );

  const renderItem = ({ item }: { item: Msg }) => {
    const isUser = item.role === "user";
    return (
      <View style={styles.msgRow}>
        <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
          {!isUser && (
            <View style={styles.aiTag}>
              <Sparkle size={13} color={colors.brand} weight="fill" />
              <Text style={styles.aiTagText}>EventVexa AI</Text>
            </View>
          )}
          <Text style={[styles.msgText, isUser && styles.userText]}>{item.content}</Text>
        </View>
        {item.events && item.events.length > 0 ? (
          <View style={styles.eventList}>
            {item.events.map((e) => (
              <Pressable
                key={e.event_id}
                testID={`ai-event-${e.event_id}`}
                style={styles.eventRow}
                onPress={() => router.push(`/event/${e.event_id}`)}
              >
                <Image source={{ uri: e.image_url }} style={styles.eventThumb} contentFit="cover" />
                <View style={styles.eventInfo}>
                  <Text style={styles.eventName} numberOfLines={1}>
                    {e.title}
                  </Text>
                  <Text style={styles.eventMeta} numberOfLines={1}>
                    {formatShortDate(e.date)} · {e.city}
                  </Text>
                  <Text style={styles.eventPrice}>{formatPriceOnwards(e.price, e.currency)}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable testID="ai-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <ArrowLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        <View>
          <Text style={styles.headerTitle}>Ask EventVexa AI</Text>
          <Text style={styles.headerSub}>Your personal event concierge</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={insets.top + 60}
      >
        {messages.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Sparkle size={28} color={colors.brand} weight="fill" />
            </View>
            <Text style={styles.emptyTitle}>What are you in the mood for?</Text>
            <Text style={styles.emptySub}>Ask me anything and I&apos;ll find the perfect event for you.</Text>
            <View style={styles.quickWrap}>
              {QUICK.map((q) => (
                <Pressable key={q} testID={`quick-${q}`} style={styles.quickChip} onPress={() => send(q)}>
                  <Sparkle size={15} color={colors.brand} weight="fill" />
                  <Text style={styles.quickText}>{q}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={renderItem}
            contentContainerStyle={{ padding: 20, gap: 16 }}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="interactive"
            ListFooterComponent={
              sending ? (
                <View style={[styles.bubble, styles.aiBubble, styles.typing]}>
                  <ActivityIndicator size="small" color={colors.brand} />
                  <Text style={styles.typingText}>Thinking…</Text>
                </View>
              ) : null
            }
          />
        )}

        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 12 }]}>
          <TextInput
            testID="ai-input"
            value={input}
            onChangeText={setInput}
            placeholder="Ask EventVexa AI…"
            placeholderTextColor={colors.muted}
            style={styles.input}
            multiline
            onSubmitEditing={() => send(input)}
          />
          <Pressable
            testID="ai-send"
            style={[styles.sendBtn, (!input.trim() || sending) && styles.sendDisabled]}
            onPress={() => send(input)}
            disabled={!input.trim() || sending}
          >
            <PaperPlaneRight size={20} color={colors.onBrand} weight="fill" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.surfaceSecondary },
  headerTitle: { fontFamily: fonts.headingBold, fontSize: 20, color: t.colors.onSurface },
  headerSub: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted, marginTop: 1 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: t.colors.brandSoft, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  emptyTitle: { fontFamily: fonts.headingBold, fontSize: 24, textAlign: "center", color: t.colors.onSurface, marginBottom: 8 },
  emptySub: { fontFamily: fonts.bodyRegular, fontSize: 14, textAlign: "center", color: t.colors.muted, marginBottom: 24 },
  quickWrap: { alignSelf: "stretch", gap: 10 },
  quickChip: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.md, paddingVertical: 15, paddingHorizontal: 16, backgroundColor: t.colors.surface },
  quickText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: t.colors.onSurface },
  msgRow: { gap: 10 },
  bubble: { padding: 14, borderRadius: t.radius.lg, maxWidth: "88%" },
  userBubble: { alignSelf: "flex-end", backgroundColor: t.colors.brandPrimary, borderBottomRightRadius: 4 },
  aiBubble: { alignSelf: "flex-start", backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border, borderBottomLeftRadius: 4 },
  aiTag: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 6 },
  aiTagText: { fontFamily: fonts.bodyBold, fontSize: 12, color: t.colors.brand },
  msgText: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 22, color: t.colors.onSurface },
  userText: { color: t.colors.onBrand },
  eventList: { gap: 10 },
  eventRow: { flexDirection: "row", borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, overflow: "hidden" },
  eventThumb: { width: 76, height: 76, backgroundColor: t.colors.surfaceTertiary },
  eventInfo: { flex: 1, padding: 10, justifyContent: "center", gap: 3 },
  eventName: { fontFamily: fonts.headingSemibold, fontSize: 15, color: t.colors.onSurface },
  eventMeta: { fontFamily: fonts.bodyMedium, fontSize: 12, color: t.colors.muted },
  eventPrice: { fontFamily: fonts.bodyBold, fontSize: 13, color: t.colors.brand },
  typing: { flexDirection: "row", alignItems: "center", gap: 8 },
  typingText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: t.colors.muted },
  inputBar: { flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: t.colors.border, backgroundColor: t.colors.surface },
  input: { flex: 1, minHeight: 48, maxHeight: 120, borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.xl, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 13, fontFamily: fonts.bodyMedium, fontSize: 15, color: t.colors.onSurface, backgroundColor: t.colors.surface },
  sendBtn: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: t.colors.brandPrimary },
  sendDisabled: { opacity: 0.4 },
}));
