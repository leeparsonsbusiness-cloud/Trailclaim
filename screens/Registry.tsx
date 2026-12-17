import { useState } from "react";
import { Text, View } from "react-native";
import Crown from "lucide-react-native/icons/crown";
import { pine, cream, gold } from "../theme/tokens";
import { title, parkFor } from "../data/hikes";
import { useTrailclaimStore } from "../data/Journal";
import { s } from "../components/Field";
import { SearchBox, Avatar, Seal, stamp } from "../components/Hub";
export function Registry() {
  const [q, search] = useState("");
  const { history, registry, leaders, trail, park, percent } =
    useTrailclaimStore();
  const match = (id: string) =>
    [trail(id).name, parkFor(trail(id)).name]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  const rows = registry.filter((e) => match(e.trailId));
  const local = history.filter((h) => !h.recorded && match(h.trail.id));
  return (
    <>
      <Text style={s.title}>Verified Trail Registry</Text>
      <SearchBox
        hint="Search park or trail to verify..."
        value={q}
        on={search}
      />
      <Text style={s.sub}>90-Day Range Leaders</Text>
      <View style={s.row}>
        {leaders.slice(0, 3).map(([name, count], i) => (
          <View
            key={name}
            style={[
              s.box,
              {
                flex: 1,
                alignItems: "center",
                padding: 8,
                backgroundColor: i === 0 ? pine : "#fffaf1",
              },
            ]}
          >
            <View
              style={[
                s.row,
                { backgroundColor: gold, borderRadius: 20, padding: 6 },
              ]}
            >
              <Crown size={16} color={pine} />
              <Text style={s.label}>#{i + 1}</Text>
            </View>
            <Text style={[s.label, { color: i === 0 ? cream : pine }]}>
              {name}
            </Text>
            <Text style={[s.small, { color: i === 0 ? cream : pine }]}>
              {count} hikes
            </Text>
          </View>
        ))}
      </View>
      <Text style={s.small}>
        Sample registry · Verified records only. Your simulations stay in the
        local journal.
      </Text>
      <View style={s.box}>
        <Text style={s.kicker}>YOUR LOCAL JOURNAL · {percent(park.id)}%</Text>
        <Text style={s.label}>{park.name}</Text>
        {local.map((h) => (
          <Text key={h.date} style={s.small}>
            {title(h.trail)} · {h.simulation ? "Simulation" : "Unverified GPS"}{" "}
            · {stamp(h.date)}
          </Text>
        ))}
        {!local.length && <Text style={s.small}>No matching local hikes.</Text>}
      </View>
      <Text style={s.sub}>Verified Completions</Text>
      {!rows.length && (
        <Text style={s.small}>No verified records match your search.</Text>
      )}
      {rows.map((r) => {
        const t = trail(r.trailId);
        const pace = Math.round(r.seconds / t.distance_mi);
        return (
          <View style={s.box} key={r.date}>
            <View style={s.row}>
              <Avatar name={r.hiker} />
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{r.hiker}</Text>
                <Text style={s.small}>{stamp(r.date)}</Text>
              </View>
              <Seal />
            </View>
            <Text style={s.sub}>{title(t)}</Text>
            <Text style={s.small}>{parkFor(t).name}</Text>
            <Text style={[s.stat, { fontSize: 13 }]}>
              {t.distance_mi} mi · +{t.elevation_gain_ft} ft ·{" "}
              {Math.floor(pace / 60)}:{String(pace % 60).padStart(2, "0")}/mi
            </Text>
          </View>
        );
      })}
    </>
  );
}
