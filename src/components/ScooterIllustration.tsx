import Svg, { G, Rect, Ellipse, Path, Circle } from "react-native-svg";

/** Static vector artwork; motion is handled by native View transforms in ScooterLoading. */
export default function ScooterIllustration() {
  return (
    <Svg width={300} height={220} viewBox="0 0 300 220">
      <G fill="#c4b5fd">
        <Rect x="48" y="92" width="24" height="2" rx="1" />
        <Rect x="33" y="120" width="34" height="2" rx="1" />
        <Rect x="40" y="146" width="19" height="2" rx="1" />
      </G>
      <Ellipse cx="150" cy="198" rx="90" ry="3" fill="#e9e1f3" />
      <G>
        <G transform="translate(35 24)">
          <Path d="M31 136Q31 110 59 110H95Q108 110 108 124V130Q108 148 88 148H42Q31 148 31 136Z" fill="#8b5cf6" />
          <Rect x="45" y="117" width="31" height="3" rx="1.5" fill="#ffffff60" />
          <Rect x="29" y="119" width="6" height="10" rx="3" fill="#ffa8b4" />
          <Rect x="42" y="102" width="68" height="11" rx="5.5" fill="#40364f" />
          <Rect x="89" y="140" width="78" height="10" rx="5" fill="#8b5cf6" />
          <Rect x="100" y="139" width="55" height="4" rx="2" fill="#40364f" />
          <G>
            <Path d="M66 46L110 48V56L79 58L81 52Z" fill="#d1a6ff" />
            <Rect x="111" y="41" width="13" height="15" rx="5" fill="#edb08d" transform="rotate(8 117 48)" />
            <Rect x="86" y="49" width="39" height="53" rx="15" fill="#bd9dfa" transform="rotate(14 105 75)" />
            <Path d="M94 65L87 94" fill="none" stroke="#ffffff46" strokeWidth="2" strokeLinecap="round" />
            <Rect x="91" y="94" width="44" height="17" rx="8.5" fill="#40364f" transform="rotate(18 113 102)" />
            <Rect x="121" y="103" width="15" height="35" rx="7" fill="#40364f" transform="rotate(-7 128 120)" />
            <Path d="M128 132H137Q149 132 151 139V142H123V137Q123 132 128 132Z" fill="#ede7f7" />
            <Path d="M123 140H151" stroke="#b5a4ce" strokeWidth="3" />
            <G>
              <Rect x="111" y="15" width="32" height="33" rx="15" fill="#ffc8a6" transform="rotate(-5 127 31)" />
              <Ellipse cx="134" cy="27" rx="2" ry="2.5" fill="#4a3544" />
              <Ellipse cx="135" cy="35" rx="4.5" ry="2.5" fill="#f2949b" opacity=".7" />
              <Path d="M126 38Q130 42 135 37" fill="none" stroke="#aa5e62" strokeWidth="2" strokeLinecap="round" />
              <Path d="M100 27Q100 2 124 2Q147 2 147 24H130L122 34H110Q100 34 100 27Z" fill="#8b5cf6" />
              <Path d="M110 13Q117 7 128 9" fill="none" stroke="#ffffff40" strokeWidth="6" strokeLinecap="round" />
              <Rect x="127" y="21" width="23" height="5" rx="2.5" fill="#6d28d9" />
              <Circle cx="115" cy="32" r="6" fill="#bd9dfa" stroke="#8b5cf6" strokeWidth="3" />
            </G>
            <Rect x="104" y="46" width="23" height="9" rx="4.5" fill="#d1a6ff" transform="rotate(-9 115 50)" />
            <Rect x="108" y="57" width="35" height="16" rx="8" fill="#a680ed" transform="rotate(31 125 65)" />
            <Rect x="132" y="73" width="29" height="11" rx="5.5" fill="#bd9dfa" transform="rotate(-7 146 78)" />
            <Rect x="153" y="72" width="6" height="11" rx="2" fill="#e4ceff" transform="rotate(-7 156 77)" />
            <Rect x="158" y="73" width="11" height="10" rx="5" fill="#ffc8a6" />
          </G>
          <Rect x="170" y="77" width="7" height="34" rx="3.5" fill="#8b5cf6" transform="rotate(-17 173 94)" />
          <Rect x="162" y="98" width="24" height="47" rx="9" fill="#8b5cf6" transform="rotate(-15 174 121)" />
          <Path d="M172 106L178 129" stroke="#ffffff5c" strokeWidth="3" strokeLinecap="round" />
          <Path d="M164 140Q173 123 193 133Q204 135 208 143" fill="none" stroke="#8b5cf6" strokeWidth="7" />
          <Rect x="157" y="78" width="24" height="6" rx="3" fill="#40364f" />
          <Rect x="174" y="80" width="12" height="12" rx="5" fill="#fff4cf" stroke="#a680ed" strokeWidth="3" />
          <Path d="M171 79L176 61" stroke="#40364f" strokeWidth="3" strokeLinecap="round" />
          <Rect x="167" y="53" width="14" height="9" rx="4.5" fill="#bd9dfa" stroke="#40364f" strokeWidth="2" />
        </G>
      </G>
    </Svg>
  );
}
