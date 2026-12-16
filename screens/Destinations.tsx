import { View, Text, Pressable, Image } from "react-native";
import Signpost from "lucide-react-native/icons/signpost";
import Flame from "lucide-react-native/icons/flame";
import Gem from "lucide-react-native/icons/gem";
import Mountain from "lucide-react-native/icons/mountain";
import Castle from "lucide-react-native/icons/castle";
import UserRound from "lucide-react-native/icons/user-round";
import ArrowLeft from "lucide-react-native/icons/arrow-left";
import { pine, cream, sienna, serif, ui } from "../theme/tokens";
import type { Biome } from "../data/biomes";
type Props = { back: () => void; biome: Biome };
function Preview({
  back,
  biome,
  title,
  detail,
}: Props & { title: string; detail: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Image source={biome.image} style={{ width: "100%", height: "43%" }} />
      <Pressable
        accessibilityLabel="Back"
        onPress={back}
        style={{
          position: "absolute",
          top: 20,
          left: 20,
          padding: 12,
          borderRadius: 30,
          backgroundColor: pine,
        }}
      >
        <ArrowLeft color={cream} />
      </Pressable>
      <View
        style={{
          marginTop: -28,
          padding: 30,
          backgroundColor: cream,
          borderRadius: 28,
        }}
      >
        <Text
          style={{
            fontFamily: ui,
            color: sienna,
            letterSpacing: 2,
            fontSize: 12,
          }}
        >
          TRAILCLAIM
        </Text>
        <Text
          style={{
            fontFamily: serif,
            fontSize: 34,
            color: pine,
            marginVertical: 12,
          }}
        >
          {title}
        </Text>
        <Text
          style={{ fontFamily: ui, color: pine, fontSize: 16, lineHeight: 25 }}
        >
          {detail}
        </Text>
      </View>
    </View>
  );
}
export function TrailheadKioskScreen(p: Props) {
  return (
    <Preview
      {...p}
      title="Trailhead"
      detail="Trail guides and live GPS claims are coming soon."
    />
  );
}
export function CampfireHubScreen(p: Props) {
  return (
    <Preview
      {...p}
      title="Campfire"
      detail="Community stories and hiking events are coming soon."
    />
  );
}
export function RocksScreen(p: Props) {
  return (
    <Preview
      {...p}
      title="Real Rock Collection"
      detail="Your permanent trophy case. Rock identification is coming soon."
    />
  );
}
export function SummitsScreen(p: Props) {
  return (
    <Preview
      {...p}
      title="Summits"
      detail="Peak guides and summit milestones are coming soon."
    />
  );
}
export function ProfileScreen(p: Props) {
  return (
    <Preview
      {...p}
      title="Profile"
      detail={
        "Home biome · " + p.biome.name + "\nClaim history is coming soon."
      }
    />
  );
}
export function CastlePreviewScreen(p: Props) {
  return (
    <Preview
      {...p}
      title="Castle"
      detail="Phase 3 • In Development — Separate from your Real Rock Collection"
    />
  );
}
export const destinations = [
  {
    name: "Trailhead",
    Icon: Signpost,
    Screen: TrailheadKioskScreen,
    x: 28,
    y: 86,
  },
  { name: "Campfire", Icon: Flame, Screen: CampfireHubScreen, x: 68, y: 70 },
  { name: "Rocks", Icon: Gem, Screen: RocksScreen, x: 34, y: 53 },
  { name: "Summit", Icon: Mountain, Screen: SummitsScreen, x: 30, y: 19 },
  { name: "Castle", Icon: Castle, Screen: CastlePreviewScreen, x: 71, y: 35 },
  { name: "Profile", Icon: UserRound, Screen: ProfileScreen, x: 0, y: 0 },
] as const;
export type Route =
  (typeof destinations)[number]["name"] | "Biome Switcher" | "Home";
