import Svg, { Path, Circle, Rect, Ellipse } from "react-native-svg";
import type { PhotoCategory } from "../inspectionGuide";

/** A capture guide, never presented as an inspection photograph. */
export default function InspectionAngleIllustration({ category, vehicleType }: { category: PhotoCategory; vehicleType?: string | null }) {
  let drawing;
  if (category === "Dashboard") drawing = <><Path d="M18 77a63 63 0 0 1 124 0H18Z" /><Path d="M33 65a47 47 0 0 1 94 0M80 53l24-18M44 42l5 5M80 22v7M115 42l-5 5" /><Circle cx="80" cy="55" r="6" /><Rect x="62" y="67" width="36" height="9" rx="2" /></>;
  else if (category === "Interior") drawing = <><Path d="M21 21c0-8 38-8 38 0v28H21ZM16 52h48v22H16ZM101 21c0-8 38-8 38 0v28h-38ZM96 52h48v22H96ZM24 76v7M55 76v7M104 76v7M135 76v7M76 38h10v35H76Z" /></>;
  else if (vehicleType === "Motorbike" && (category === "Front" || category === "Rear")) drawing = <><Path d="M51 19h58M58 20l7 9h30l7-9M66 31h28l8 29-12 13H70L58 60ZM69 35h22v12H69ZM72 72v15h16V72M61 25l-14-7M99 25l14-7" /><Rect x="45" y="12" width="14" height="6" rx="3" /><Rect x="101" y="12" width="14" height="6" rx="3" /><Path d="M67 55h26M70 60h20" /></>;
  else if (vehicleType === "Motorbike") drawing = <><Circle cx="37" cy="73" r="14" /><Circle cx="124" cy="73" r="14" /><Circle cx="37" cy="73" r="6" /><Circle cx="124" cy="73" r="6" /><Path d="M20 58c4-12 14-17 32-17h19l-9 19h32l9-26-8-13h16l9 39M24 55h27l-5 12H25M47 67h55M99 41l12 7 13 25M94 21h-7M51 36h23v6H45v-6ZM29 44l-6-6M66 63l-4 10h22M18 67h9" /><Path d="M107 26h10v11h-10M30 48h15" /></>;
  else if (category === "Left" || category === "Right") drawing = <><Path d="m22 65 4-24 21-5 17-18h40l24 22 13 4 2 21H22ZM51 36l16-13h34l18 15H51M86 24v38M25 48h12M132 48h10M96 43h8" /><Circle cx="47" cy="65" r="12" /><Circle cx="119" cy="65" r="12" /></>;
  else if (["FrontLeft", "FrontRight", "RearLeft", "RearRight"].includes(category)) drawing = <><Path d="m24 70 6-28 34-23 47 6 26 22v27l-41 11-72-6ZM31 42l60 8 38-7M63 23l24 24M92 49l5 27M109 30l15 13M32 55l15 2M72 61l13 2M105 59l20-6M92 48l15-19M31 69l54 8" /><Ellipse cx="37" cy="78" rx="8" ry="10" /><Ellipse cx="125" cy="70" rx="8" ry="12" /></>;
  else drawing = <><Path d="m38 35 8-19h68l8 19 8 10v34H30V45ZM42 35h76M50 21h60l6 14H44M30 58h100M36 79v7h14v-7M110 79v7h14v-7" /><Rect x="38" y="43" width="19" height="8" rx="2" /><Rect x="103" y="43" width="19" height="8" rx="2" /><Path d="M65 47h30M53 65h54M66 71h28" /></>;
  return <Svg width={90} height={64} color="#b1b5c5" viewBox="0 0 160 100" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{drawing}</Svg>;
}
