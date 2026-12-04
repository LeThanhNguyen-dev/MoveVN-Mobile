import { useTranslation } from "react-i18next";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useDetailTheme } from "@/features/vehicles/components/detail/detailTheme";
import type { BookingResponse } from "../../types";

export default function BookedVehicleDetails({ booking, onOpenListing }: {
  booking: BookingResponse;
  onOpenListing?: () => void;
}) {
  const { t } = useTranslation("booking");
  const { p } = useDetailTheme();
  const details = booking.vehicleDetails;
  const photos = details?.imageUrls.length ? details.imageUrls : booking.vehicleImage ? [booking.vehicleImage] : [];

  return (
    <View style={styles.details}>
      {details && details.year > 0 ? (
        <Text style={{ color: p.ink }}>{t("bookedVehicle.year")} · {details.year}</Text>
      ) : null}
      {details?.variantName ? (
        <Text style={{ color: p.ink }}>{t("bookedVehicle.variant")} · {details.variantName}</Text>
      ) : null}
      {details?.licensePlate ? (
        <Text style={{ color: p.ink }}>{t("bookedVehicle.plate")} · {details.licensePlate}</Text>
      ) : null}
      {photos.length > 0 ? (
        <ScrollView horizontal contentContainerStyle={styles.photos} showsHorizontalScrollIndicator={false}>
          {photos.map((url, index) => (
            <Image key={`${url}-${index}`} source={{ uri: url }} resizeMode="contain"
              accessibilityLabel={t("bookedVehicle.photo", { number: index + 1 })}
              style={[styles.photo, { backgroundColor: p.surfaceAlt }]} />
          ))}
        </ScrollView>
      ) : <Text style={{ color: p.muted }}>{t("bookedVehicle.photosUnavailable")}</Text>}
      {details?.isPublicListing && onOpenListing ? (
        <Pressable accessibilityRole="link" onPress={onOpenListing}>
          <Text style={{ color: p.brand, textDecorationLine: "underline" }}>{t("bookedVehicle.listing")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  details: { gap: 6, paddingTop: 8 },
  photos: { gap: 8 },
  photo: { width: 160, height: 112, borderRadius: 12 },
});
