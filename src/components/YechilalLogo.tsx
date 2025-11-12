import React from "react";
import Svg, {
  Path,
  Circle,
  G,
  Defs,
  LinearGradient,
  Stop,
} from "react-native-svg";

interface YechilalLogoProps {
  size?: number;
  color?: string;
}

export default function YechilalLogo({ size = 100, color }: YechilalLogoProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Defs>
        <LinearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#4CAF50" stopOpacity="1" />
          <Stop offset="100%" stopColor="#2E7D32" stopOpacity="1" />
        </LinearGradient>
      </Defs>

      {/* Main circle background */}
      <Circle cx="50" cy="50" r="45" fill="url(#grad1)" />

      {/* Ethiopian Birr symbol (stylized) */}
      <G transform="translate(50, 50)">
        {/* Vertical line */}
        <Path
          d="M -2 -25 L -2 25"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Horizontal lines (representing sharing/splitting) */}
        <Path
          d="M -15 -12 L 15 -12"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Path
          d="M -15 0 L 15 0"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Path
          d="M -15 12 L 15 12"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Sharing arrows (left and right) */}
        <Path
          d="M -18 -8 L -22 -12 L -18 -16"
          stroke="#fff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Path
          d="M 18 -8 L 22 -12 L 18 -16"
          stroke="#fff"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </G>

      {/* Decorative dots representing people/community */}
      <Circle cx="20" cy="25" r="3" fill="#fff" opacity="0.7" />
      <Circle cx="80" cy="25" r="3" fill="#fff" opacity="0.7" />
      <Circle cx="20" cy="75" r="3" fill="#fff" opacity="0.7" />
      <Circle cx="80" cy="75" r="3" fill="#fff" opacity="0.7" />
    </Svg>
  );
}
