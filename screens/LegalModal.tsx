import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import X from "lucide-react-native/icons/x";
import { cream, gold, pine, serif, ui } from "../theme/tokens";
import { Button, s } from "../components/Field";

export function LegalModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#08171099",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            backgroundColor: cream,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            maxHeight: "86%",
            width: "100%",
            maxWidth: 460,
            alignSelf: "center",
            overflow: "hidden",
          }}
        >
          <View
            style={[
              s.between,
              {
                paddingHorizontal: 18,
                paddingVertical: 14,
                backgroundColor: pine,
              },
            ]}
          >
            <View style={[s.row, { gap: 8 }]}>
              <ShieldCheck size={18} color={gold} />
              <Text style={{ fontFamily: serif, fontSize: 19, color: cream }}>
                Privacy & Trail Safety
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close privacy and terms"
              onPress={onClose}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: "#ffffff20",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={18} color={cream} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: 32 }}
          >
            <View style={s.box}>
              <Text style={s.kicker}>PRIVACY POLICY SUMMARY</Text>
              <Text style={s.label}>Your GPS & Rock Spots Stay Private</Text>
              <Text style={s.small}>
                • Location data is used solely to record your live hikes, verify
                curated trail claims, show local weather, and ground AI rock
                identification in USGS geology.{"\n"}
                • Personal custom walks and exact rock discovery coordinates are
                strictly private to your account and are never shared publicly
                or with friends.{"\n"}
                • Public share cards display only non-personal trail stats,
                fuzzed park regions, and rock photos you explicitly choose to
                share.{"\n"}
                • You can permanently delete your account, hikes, messages, and
                photos at any time in Profile → Settings → Delete Account & All
                Data.
              </Text>
            </View>

            <View style={s.box}>
              <Text style={s.kicker}>TERMS & OUTDOOR SAFETY</Text>
              <Text style={s.label}>Leave No Trace & Trail Responsibility</Text>
              <Text style={s.small}>
                • Trailclaim maps, weather forecasts, and rock identifications
                are informational field companions and do not replace official
                park signage, Ranger closures, or emergency navigation gear.{"\n"}
                • Always carry water, layers, and a headlamp, and obey Leave No
                Trace rules—observe rocks in place on protected National Park
                and National Forest lands.{"\n"}
                • Trailclaim is 100% free during our founding community release.
              </Text>
            </View>

            <View style={s.box}>
              <Text style={s.kicker}>OPEN DATA & ATTRIBUTIONS</Text>
              <Text style={s.small}>
                Map tiles & data: USGS National Map Topo, Esri World Imagery,
                OpenStreetMap contributors, USFS. Geology: USGS / Macrostrat
                API. Weather & AQI: Open-Meteo. Recreation pictograms: U.S.
                National Park Service (Public Domain).
              </Text>
            </View>

            <Text
              style={{
                fontFamily: ui,
                fontSize: 11.5,
                color: "#616d64",
                textAlign: "center",
              }}
            >
              Trailclaim v1.0 · Contact: support@trailclaim.app
            </Text>

            <Button name="Done" color={gold} on={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
