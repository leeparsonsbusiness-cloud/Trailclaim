import * as Picker from "expo-image-picker";
import { useState } from "react";
import { Image, Text, Platform, View } from "react-native";
import { Button, s } from "./Field";
export function ComparePhoto({ onPick }: { onPick?: (uri: string) => void } = {}) {
  const [uri, set] = useState("");
  const [error, warn] = useState(false);
  async function choose(camera: boolean) {
    warn(false);
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        warn(true);
        return;
      }
      const launch = camera
        ? Picker.launchCameraAsync
        : Picker.launchImageLibraryAsync;
      const res = await launch({ mediaTypes: ["images"], quality: 0.7 });
      if (!res.canceled) {
        set(res.assets[0].uri);
        onPick?.(res.assets[0].uri);
      }
    } catch {
      warn(true);
    }
  }
  return (
    <>
      {uri && (
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={{ height: 160, backgroundColor: "#e4e1d5", borderRadius: 14 }}
        />
      )}
      <View style={s.row}>
        {Platform.OS !== "web" && (
          <Button name="Camera" style={{ flex: 1 }} on={() => choose(true)} />
        )}
        <Button
          name="Compare photo"
          style={{ flex: 1 }}
          on={() => choose(false)}
        />
      </View>
      <Text style={s.small}>
        {error
          ? "Photo access unavailable. You can still match by sight."
          : "Photo stays on this device. Only the rock name is logged."}
      </Text>
    </>
  );
}
