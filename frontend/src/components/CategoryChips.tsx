import React from "react";
import { ScrollView, Pressable, Text } from "react-native";
import { makeStyles, fonts } from "@/src/theme";

type Props = {
  categories: string[];
  selected: string;
  onSelect: (c: string) => void;
};

export default function CategoryChips({ categories, selected, onSelect }: Props) {
  const styles = useStyles();
  const all = ["All", ...categories];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.row}
      contentContainerStyle={styles.content}
    >
      {all.map((c) => {
        const active = selected === c;
        return (
          <Pressable
            key={c}
            testID={`chip-${c.toLowerCase()}`}
            onPress={() => onSelect(c)}
            style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
          >
            <Text style={[styles.text, active ? styles.textActive : styles.textIdle]}>{c}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  row: { height: 56, flexGrow: 0 },
  content: { gap: 8, paddingHorizontal: 20, alignItems: "center" },
  chip: {
    height: 36,
    flexShrink: 0,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  chipActive: { backgroundColor: t.colors.brandSecondary, borderColor: t.colors.brandSecondary },
  chipIdle: { backgroundColor: t.colors.surface },
  text: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  textActive: { color: t.colors.onBrandSecondary },
  textIdle: { color: t.colors.mutedStrong },
}));
