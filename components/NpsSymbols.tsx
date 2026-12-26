import Svg, { Path, Circle, Rect } from "react-native-svg";
import { pine } from "../theme/tokens";

interface IconProps {
  size?: number;
  color?: string;
}

/**
 * Official U.S. National Park Service (NPS) Public Domain recreation pictograms
 * adapted as crisp, dpi-independent React Native SVGs.
 */
export function NpsTrailheadIcon({ size = 16, color = pine }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="13.5" cy="4.2" r="2.1" fill={color} />
      <Path
        d="M9.8 21.5L11.7 14.5L9.4 12.6L10.7 8.4C11.4 9.5 12.8 10.6 15.1 10.8V9C13.6 8.8 12.6 8 12.1 7.1L11.2 5.9C10.8 5.4 10.2 5.1 9.5 5.2L6.2 5.9L4.7 10.4L6.5 11L7.6 7.7L8.9 7.4L7.2 13.5L9.6 15.6L7.7 21.5H9.8Z"
        fill={color}
      />
      <Path d="M12.9 15.4L15.7 21.5H17.9L14.5 14.2L12.9 15.4Z" fill={color} />
      <Path d="M16.9 9.2L18.6 21.5H19.9L18.2 9.2H16.9Z" fill={color} />
    </Svg>
  );
}

export function NpsCampfireIcon({ size = 16, color = pine }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12.3 2.5C12.3 2.5 16.5 6.4 16.5 10.2C16.5 12.7 14.6 14.7 12.1 14.7C9.6 14.7 7.6 12.7 7.6 10.2C7.6 8.4 8.7 6.7 9.9 5.5C9.8 6.9 10.4 7.7 11.2 8.2C10.9 6.3 11.4 4.2 12.3 2.5Z"
        fill={color}
      />
      <Path
        d="M4.2 18.8L19.8 15.2L20.3 17.2L4.7 20.8L4.2 18.8Z"
        fill={color}
      />
      <Path
        d="M4.7 15.2L20.3 18.8L19.8 20.8L4.2 17.2L4.7 15.2Z"
        fill={color}
      />
    </Svg>
  );
}

export function NpsSummitIcon({ size = 16, color = pine }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2.5 20L10.3 6.2L14.4 13.4L16.6 10.2L21.5 20H2.5Z"
        fill={color}
      />
      <Path
        d="M10.3 6.2L12.5 10.2L10.9 11.3L9.6 10.1L8.1 11.1L10.3 6.2Z"
        fill="#F5F0E6"
      />
    </Svg>
  );
}

export function NpsGeologyIcon({ size = 16, color = pine }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.8 4.2L14.2 4.2L19.2 9.6L16.8 19.2L7.2 19.2L4.4 12.2L6.8 4.2Z"
        stroke={color}
        strokeWidth="1.9"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M6.8 4.2L11.2 11.4L19.2 9.6M11.2 11.4L7.2 19.2M11.2 11.4L16.8 19.2"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function NpsKioskBadge({ size = 16, color = pine }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 7.5L12 3L21 7.5H3Z" fill={color} />
      <Rect x="5.5" y="9" width="13" height="8" rx="1.2" stroke={color} strokeWidth="1.8" />
      <Path d="M6.5 17V21M17.5 17V21" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}
