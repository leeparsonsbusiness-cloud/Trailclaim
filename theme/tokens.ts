import { Platform } from "react-native";
export const pine = "#1A3326",
  cream = "#F5F0E6",
  gold = "#D4A024",
  sienna = "#C85A2B";
export const serif = "Fraunces",
  ui = Platform.OS === "ios" ? "System" : "Jakarta",
  mono = Platform.select({
    ios: "Menlo",
    android: "monospace",
    default: "monospace",
  });
