import { useState } from "react";
import {
  View,
  Image,
  Pressable,
  Text,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import ArrowRight from "lucide-react-native/icons/arrow-right";
import Check from "lucide-react-native/icons/check";
import X from "lucide-react-native/icons/x";
import { LinearGradient } from "expo-linear-gradient";
import { Brand } from "../components/Brand";
import { pine, gold, cream, serif, ui } from "../theme/tokens";
import { biomes, Biome } from "../data/biomes";

export function OnboardingScreen({
  current,
  choose,
  close,
}: {
  current?: Biome;
  choose: (b: Biome) => void;
  close: () => void;
}) {
  const [selected, set] = useState(current ?? biomes[0]);
  const { width, height } = useWindowDimensions();
  const compact = height < 750;
  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        paddingHorizontal: width < 380 ? 16 : 22,
        paddingVertical: compact ? 14 : 24,
        alignItems: "center",
        justifyContent: "center",
      }}
      showsVerticalScrollIndicator={false}
    >
      <Brand />
      {current && (
        <Pressable
          accessibilityLabel="Close"
          hitSlop={12}
          onPress={close}
          style={{ position: "absolute", right: 24, top: 24 }}
        >
          <X color={pine} />
        </Pressable>
      )}
      <Text
        style={{
          fontFamily: serif,
          fontSize: width < 380 ? 29 : 34,
          color: pine,
          letterSpacing: -1.3,
          marginTop: compact ? 14 : 24,
        }}
      >
        Choose your biome
      </Text>
      <Text
        style={{
          fontFamily: ui,
          fontSize: 14,
          color: "#626C60",
          marginTop: 5,
          marginBottom: compact ? 16 : 24,
        }}
      >
        Set the landscape for your home screen.
      </Text>
      <View
        style={{
          width: "100%",
          flexDirection: "row",
          flexWrap: "wrap",
          alignContent: "stretch",
          gap: 12,
          flexGrow: 1,
          maxHeight: 615,
        }}
      >
        {biomes.map((b) => {
          const active = b === selected;
          return (
            <Pressable
              key={b.id}
              accessibilityRole="radio"
              accessibilityLabel={b.name}
              accessibilityState={{ checked: active }}
              onPress={() => set(b)}
              style={({ pressed }) => ({
                flexBasis: "46%",
                flexGrow: 1,
                minHeight: 112,
                borderRadius: 18,
                overflow: "hidden",
                opacity: pressed ? 0.85 : 1,
                backgroundColor: pine,
              })}
            >
              <Image
                source={b.image}
                style={[
                  StyleSheet.absoluteFill,
                  { width: "100%", height: "100%" },
                ]}
              />
              <LinearGradient
                colors={["#00100955", "transparent", "#05140cce"]}
                locations={[0, 0.37, 1]}
                style={StyleSheet.absoluteFill}
              />
              <View
                style={{
                  flex: 1,
                  justifyContent: "space-between",
                  padding: 13,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <b.Icon color="white" size={23} strokeWidth={1.6} />
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 12,
                      borderWidth: active ? 0 : 1.5,
                      borderColor: "#ffffffd9",
                      backgroundColor: active ? gold : "#0002",
                    }}
                  >
                    {active && <Check color={pine} size={15} strokeWidth={3} />}
                  </View>
                </View>
                <Text
                  style={{
                    fontFamily: serif,
                    color: "white",
                    fontSize: width < 380 ? 18 : 20,
                    letterSpacing: -0.6,
                  }}
                >
                  {b.name}
                </Text>
              </View>
              {active && (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { borderWidth: 3, borderColor: gold, borderRadius: 18 },
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => choose(selected)}
        style={({ pressed }) => ({
          marginTop: compact ? 16 : 24,
          width: "100%",
          backgroundColor: pine,
          borderRadius: 28,
          alignItems: "center",
          justifyContent: "center",
          height: 54,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: cream, fontFamily: ui, fontSize: 16 }}>
          {current ? "Save biome" : "Continue"}
        </Text>
        <ArrowRight
          size={21}
          color={cream}
          style={{ position: "absolute", right: 22 }}
        />
      </Pressable>
      {!current && (
        <Text
          style={{
            fontFamily: ui,
            fontSize: 12,
            color: "#666F62",
            marginTop: 12,
          }}
        >
          You can change this anytime.
        </Text>
      )}
    </ScrollView>
  );
}
