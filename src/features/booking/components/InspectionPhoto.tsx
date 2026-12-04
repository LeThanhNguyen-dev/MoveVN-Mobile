import { useState } from "react";
import { Image } from "react-native";
import { inspectionImageUrl } from "../inspectionImageUrl";

// Thumbnails can use a consistent frame while full-size photos keep their own ratio.
export default function InspectionPhoto({ uri, label, aspectRatio }: { uri: string; label: string; aspectRatio?: number }) {
  const [ratio, setRatio] = useState(3 / 4);
  const [fallback, setFallback] = useState(false);
  return <Image
    accessibilityLabel={label}
    source={{ uri: fallback ? uri : inspectionImageUrl(uri) }}
    resizeMode="contain"
    onLoad={({ nativeEvent }) => {
      const { width, height } = nativeEvent.source;
      if (aspectRatio == null && width > 0 && height > 0) setRatio(width / height);
    }}
    onError={() => setFallback(true)}
    style={{ width: "100%", aspectRatio: aspectRatio ?? ratio, borderRadius: 8 }}
  />;
}
