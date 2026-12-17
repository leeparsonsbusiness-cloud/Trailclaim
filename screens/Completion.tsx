import { useContext, useRef, useEffect, useState } from "react";
import {
  ScrollView,
  View,
  Text,
  Image,
  Animated,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { cream, pine, gold, serif } from "../theme/tokens";
import {
  Outing,
  progress,
  parkFor,
  scene,
  title,
  elapsed,
} from "../data/hikes";
import { Journal } from "../data/Journal";
import { s, Rocks, Stats, Button } from "../components/Field";
import { Topo } from "../components/Topo";
import { exportCard } from "../components/exportCard";

export function Completion({
  entry: e,
  back,
}: {
  entry: Outing;
  back: () => void;
}) {
  const { history } = useContext(Journal);
  const { trail: t } = e;
  const card = useRef<React.ComponentRef<typeof View>>(null);
  const [sharing, share] = useState(false);
  const [message, set] = useState("");
  const before = progress(history.slice(1), t),
    after = progress(history, t);
  const fill = useRef(new Animated.Value(before)).current;
  useEffect(() => {
    Animated.timing(fill, {
      toValue: after,
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [fill, after]);
  const badge = e.recorded
    ? "RECORDING SAVED"
    : t.is_summit
      ? "SUMMIT CLAIMED"
      : "TRAIL COMPLETE";
  const tag = e.simulation ? "SIMULATION" : "UNVERIFIED GPS";
  const items: [string, string][] = [
    ["Distance", e.miles.toFixed(2) + " mi"],
    ["Elevation", "+" + e.gain + " ft"],
    ["Time", elapsed(e.seconds)],
  ];
  const park = parkFor(t).name;
  async function send() {
    if (!card.current) return;
    set("");
    try {
      await exportCard(card.current, {
        image: scene(t).image,
        name: title(t),
        park,
        stats:
          e.miles.toFixed(2) +
          " mi · +" +
          e.gain +
          " ft · " +
          elapsed(e.seconds),
        badge: badge + " · " + tag,
      });
      set(Platform.OS === "web" ? "PNG downloaded." : "Share sheet opened.");
    } catch {
      set("Sharing unavailable. Take a screenshot of your card.");
    }
  }
  if (sharing)
    return (
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 18,
          gap: 16,
        }}
      >
        <View
          ref={card}
          collapsable={false}
          style={{
            aspectRatio: 4 / 5,
            width: "100%",
            backgroundColor: pine,
            overflow: "hidden",
            justifyContent: "space-between",
            padding: 18,
          }}
        >
          <Image
            source={scene(t).image}
            style={[s.photo, { left: 0, top: 0 }]}
          />
          <LinearGradient
            colors={["#091810ad", "transparent", "#081c15fa"]}
            style={s.photo}
          />
          <Text style={{ fontFamily: serif, fontSize: 24, color: cream }}>
            Trailclaim
          </Text>
          <View style={{ gap: 8 }}>
            <Text style={[s.kicker, { color: "#ffda73" }]}>
              {badge} · {tag}
            </Text>
            <Text numberOfLines={2} style={[s.title, { color: cream }]}>
              {title(t)}
            </Text>
            <Text style={[s.small, { color: cream }]}>{park}</Text>
            <Text style={[s.label, { color: cream }]}>
              {e.miles.toFixed(2)} mi · +{e.gain} ft · {elapsed(e.seconds)}
            </Text>
          </View>
        </View>
        <Button
          name={Platform.OS === "web" ? "Download PNG" : "Share image"}
          on={send}
        />
        {!!message && <Text style={s.small}>{message}</Text>}
        <Button name="Back to results" color={cream} on={() => share(false)} />
      </ScrollView>
    );
  return (
    <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 16 }}>
      <View style={{ height: 267 }}>
        <Topo
          full
          trail={t}
          fraction={e.simulation ? Math.min(1, e.seconds / 60) : 1}
          normalized
          track={e.track}
          native={!e.simulation}
        />
        <View style={[s.pill, { margin: 18 }]}>
          <Text style={s.label}>✓ {tag}</Text>
        </View>
      </View>
      <View style={[s.sheet, { marginTop: -22 }]}>
        <Text style={s.kicker}>{badge}</Text>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>{title(t)}</Text>
            <Text style={s.small}>{park}</Text>
          </View>
          <Image
            source={scene(t).image}
            style={{ width: 68, height: 68, borderRadius: 14 }}
          />
        </View>
        {!e.recorded && (
          <View style={{ gap: 8 }}>
            <View style={s.between}>
              <Text style={s.label}>Local park progress</Text>
              <Text style={s.stat}>
                {before}% → {after}%
              </Text>
            </View>
            <View
              style={{
                height: 7,
                borderRadius: 6,
                overflow: "hidden",
                backgroundColor: "#ddd6c5",
              }}
            >
              <Animated.View
                style={{
                  height: 7,
                  width: fill.interpolate({
                    inputRange: [0, 100],
                    outputRange: ["0%", "100%"],
                  }),
                  backgroundColor: gold,
                }}
              />
            </View>
          </View>
        )}
        <Stats items={items} />
        <View style={s.line} />
        <Text style={s.sub}>
          {e.rocks.length ? "Rock observations" : "Rocks along this trail"}
        </Text>
        <Rocks
          names={e.rocks.length ? e.rocks : t.expected_rocks.slice(0, 3)}
        />
        <Text style={s.small}>
          {!e.rocks.length
            ? "No rocks logged. Showing field guide samples. "
            : ""}
          Local journal only · No verified trail credit.
        </Text>
        <Button name="Share card · 4:5" on={() => share(true)} color={gold} />
        <Button name="Return to Territory" on={back} />
      </View>
    </ScrollView>
  );
}
