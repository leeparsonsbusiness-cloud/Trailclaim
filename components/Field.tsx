import {
  Text,
  View,
  Pressable,
  Image,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import { pine, cream, gold, serif, ui, mono, sienna } from "../theme/tokens";
import { rockNames } from "../data/hikes";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
export const s = StyleSheet.create({
  body: { flex: 1, backgroundColor: cream },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  title: { fontFamily: serif, color: pine, fontSize: 27, letterSpacing: -0.8 },
  sub: { fontFamily: serif, color: pine, fontSize: 20, letterSpacing: -0.4 },
  label: { fontFamily: ui, color: pine, fontSize: 14 },
  small: { fontFamily: ui, color: "#515e50", fontSize: 12, lineHeight: 18 },
  kicker: { fontFamily: ui, color: sienna, fontSize: 10, letterSpacing: 1.5 },
  stat: {
    fontFamily: mono,
    fontSize: 15,
    color: pine,
    fontVariant: ["tabular-nums"],
  },
  sheet: {
    padding: 20,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: cream,
    gap: 14,
  },
  box: {
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#fffcf5",
    borderWidth: 1,
    borderColor: "#20351a15",
  },
  line: { height: 1, backgroundColor: "#1a332620" },
  photo: {
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    position: "absolute",
  },
  pill: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 30,
    backgroundColor: cream,
    alignSelf: "flex-start",
  },
});
export function Button({
  name,
  on,
  color = pine,
  style,
  icon,
  disabled = false,
}: {
  name: string;
  on: () => void;
  color?: string;
  style?: ViewStyle;
  icon?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [
        s.row,
        {
          minHeight: 46,
          paddingHorizontal: 12,
          borderRadius: 25,
          justifyContent: "center",
          backgroundColor: color,
          opacity: disabled ? 0.45 : pressed ? 0.74 : 1,
        },
        style,
      ]}
    >
      {icon}
      <Text
        style={[
          s.label,
          {
            color:
              color === cream || color === gold || color === "#e8e4d8"
                ? pine
                : cream,
          },
        ]}
      >
        {name}
      </Text>
    </Pressable>
  );
}
export function Back({ on }: { on: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={on}
      style={{ backgroundColor: pine, padding: 11, borderRadius: 25 }}
    >
      <ArrowLeft size={20} color={cream} />
    </Pressable>
  );
}
export function Stats({ items }: { items: [string, string][] }) {
  return (
    <View style={s.between}>
      {items.map(([key, value]) => (
        <View key={key} style={{ gap: 4 }}>
          <Text style={s.small}>{key}</Text>
          <Text style={s.stat}>{value}</Text>
        </View>
      ))}
    </View>
  );
}
export function formatGain(ft: number): string {
  return `+${Math.round(ft).toLocaleString()} ft`;
}

export function formatDifficulty(d?: string | null): string {
  const clean = (d ?? "moderate").trim();
  if (!clean) return "Moderate";
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

export function shortParkName(name?: string | null): string {
  if (!name) return "";
  const lower = name.toLowerCase();
  if (lower.includes("angeles")) return "Angeles NF";
  if (lower.includes("santa monica")) return "Santa Monica";
  if (lower.includes("san bernardino")) return "San Bernardino";
  if (lower.includes("cuyahoga")) return "Cuyahoga Valley";
  if (lower.includes("hocking")) return "Hocking Hills";
  if (lower.includes("mohican")) return "Mohican & Ohio";
  if (lower.includes("marin") || lower.includes("tam")) return "Marin & Mt. Tam";
  if (lower.includes("yosemite")) return "Yosemite";
  if (lower.includes("tahoe")) return "Lake Tahoe";
  if (lower.includes("big basin") || lower.includes("santa cruz")) return "Santa Cruz";
  if (lower.includes("joshua")) return "Joshua Tree";
  if (lower.includes("cleveland")) return "Cleveland";
  return name.split(" &")[0].replace(" National Forest", " NF").replace(" National Park", " NP");
}

// Semantic rock/mineral sprite mapper across all 9 photorealistic cells in assets/rocks.png:
// 0: Banded Gneiss | 1: Granite | 2: Mica Schist
// 3: Conglomerate  | 4: Sandstone | 5: Dark Shale/Gabbro/Basalt
// 6: White Quartz/Anorthosite/Feldspar | 7: Red Jasper/Ironstone | 8: Greenstone/Diorite/Limestone
function rockSpriteIndex(name: string): number {
  const exact = rockNames.indexOf(name);
  if (exact >= 0) return exact;
  const n = name.toLowerCase();
  if (/(gneiss|migmatite|banded)/.test(n)) return 0;
  if (/(granite|granodiorite|monzogranite|pegmatite|syenite)/.test(n)) return 1;
  if (/(schist|mica|phyllite|muscovite|pyrite|talc)/.test(n)) return 2;
  if (/(conglomerate|breccia|pebble|moraine|gravel|alluvium|cobble)/.test(n)) return 3;
  if (/(sandstone|arkose|siltstone|calcite|dolomite|travertine|tuff)/.test(n)) return 4;
  if (/(shale|slate|gabbro|basalt|obsidian|coal|mudstone|hornblende|biotite)/.test(n)) return 5;
  if (/(quartz|crystal|gypsum|marble|alabaster)/.test(n)) return 6;
  if (/(jasper|iron|hematite|red|ochre|garnet|ferruginous|siderite|rhyolite)/.test(n)) return 7;
  if (/(anorthosite|feldspar|greenstone|serpentine|diorite|tonalite|andesite|limestone|chert|epidote|jade|dolostone)/.test(n)) return 8;
  // Deterministic spread fallback so distinct uncommon minerals don't collide on cell 0
  let hash = 0;
  for (let i = 0; i < n.length; i++) hash = (hash * 31 + n.charCodeAt(i)) | 0;
  return Math.abs(hash) % 9;
}

export function Mineral({
  name,
  size = 44,
  photoUri,
}: {
  name: string;
  size?: number;
  photoUri?: string;
}) {
  const i = rockSpriteIndex(name);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: "#e8e3d6",
      }}
    >
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          resizeMode="cover"
          style={{ width: size, height: size }}
        />
      ) : (
        <Image
          source={require("../assets/rocks.png")}
          style={{
            width: size * 3,
            height: size * 3,
            left: -(i % 3) * size,
            top: -Math.floor(i / 3) * size,
          }}
        />
      )}
    </View>
  );
}
export function Rocks({
  names,
  photos,
}: {
  names: string[];
  photos?: Record<string, string>;
}) {
  return (
    <View style={[s.row, { flexWrap: "wrap" }]}>
      {names.map((n) => (
        <View key={n} style={{ alignItems: "center", gap: 3, width: 78 }}>
          <Mineral name={n} size={54} photoUri={photos?.[n]} />
          <Text style={[s.small, { textAlign: "center" }]}>{n}</Text>
        </View>
      ))}
    </View>
  );
}
