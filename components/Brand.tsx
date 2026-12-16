import { View, Text } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import { pine, gold, cream, serif } from "../theme/tokens";
export function Brand({ small = false }) {
  const ink = small ? cream : pine,
    size = small ? 27 : 36;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Circle
          cx={20}
          cy={20}
          r={16}
          stroke={ink}
          strokeWidth={1.5}
          fill="none"
        />
        <Path d="M20 0L23 17L40 20L23 23L20 40L17 23L0 20L17 17Z" fill={ink} />
        <Path
          d="M30 8L23 23L10 32L17 17Z"
          fill={gold}
          stroke={small ? pine : cream}
          strokeWidth={1.4}
        />
        <Path d="M10 32L17 17L23 23Z" fill={ink} />
      </Svg>
      <Text
        style={{
          fontFamily: serif,
          fontSize: small ? 19 : 26,
          color: ink,
          letterSpacing: -1,
        }}
      >
        Trailclaim
      </Text>
    </View>
  );
}
