import type { ContractSummary } from "@/features/contracts/types";

export type AuthStackParamList = {
  Guest: undefined;
  Support: undefined;
  Login: { notice?: string } | undefined;
  Register: undefined;
  OwnerRegister: undefined;
  ForgotPassword: undefined;
  ResetPassword: { email: string };
  VerifyEmail: { email: string; purpose: "Register" | "VerifyEmail" };
  Policies: { slug?: string } | undefined;
};

export type ExploreStackParamList = {
  ExploreMain: undefined;
  FavoriteVehicles: undefined;
  VehicleList: {
    type: "Car" | "Motorbike" | "";
    province: string;
    district: string;
    areaId?: number;
    startDate: string;
    endDate: string;
  };
  VehicleDetail: {
    vehicleId: number;
    startDate?: string;
    endDate?: string;
  };
  CreateBooking: {
    vehicleId: number;
    startDate?: string;
    endDate?: string;
    promoCode?: string;
    pickupAddress?: string;
    returnAddress?: string;
    customerNote?: string;
  };
};

export type DealsStackParamList = {
  VoucherHunt: { promotionId?: number } | undefined;
  VoucherWallet: undefined;
  VoucherHistory: undefined;
};

export type TripsStackParamList = {
  TripList: undefined;
  TripDetail: {
    bookingId: number;
  };
  TripHandover: { bookingId: number; inspectionType: "CheckIn" | "CheckOut" };
  TripPlayback: { bookingId: number; vehicleName?: string; live?: boolean };
  BookingWallet: undefined;
  // A shared route name would keep the previous vehicle screen when switching stacks after checkout.
  TripVehicleDetail: ExploreStackParamList["VehicleDetail"];
  BookingUserProfile: { userId: number };
  BookingChat: { bookingId: number };
  ContractDetail: { contract: ContractSummary };
};
