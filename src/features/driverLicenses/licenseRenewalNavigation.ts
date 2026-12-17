import { create } from "zustand";
import type { DriverLicenseVehicleType } from "./types";

export const useLicenseRenewalNavigation = create<{
  pending: { userId: number; generation: number; vehicleType?: DriverLicenseVehicleType } | null;
  clear: () => void;
}>(set => ({ pending: null, clear: () => set({ pending: null }) }));
