export type CheckoutPaymentMethod = "Wallet" | "External";

export interface BookingVehicleDetails {
  year: number;
  variantName?: string | null;
  licensePlate?: string | null;
  isPublicListing: boolean;
  imageUrls: string[];
}

export interface BookingResponse {
  vehicleDetails?: BookingVehicleDetails | null;
  restrictionReason?: string | null;
  restrictionCode?: "Vehicle" | "Owner" | "Customer" | "ReviewRequired" | null;
  canCancelForRestriction?: boolean;
  externalPendingSurchargeAmount?: number;
  externalPaidSurchargeAmount?: number;
  latePickupAcceptedAt?: string | null;
  latePickupCompensatedAt?: string | null;
  latePickupCompensationHours: number;
  latePickupCompensationAmount: number;
  id: number;
  bookingCode: string;
  customerId: number;
  customerName?: string;
  vehicleId: number;
  vehicleName?: string;
  vehicleType?: string | null;
  vehicleImage?: string;
  vehicleLicensePlate?: string | null;
  ownerId: number;
  ownerName?: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  basePrice: number;
  discountPercent: number;
  discountAmount: number;
  platformFee: number;
  platformFeeType?: string;
  platformFeeValue?: number;
  depositAmount: number;
  totalAmount: number;
  paidAmount?: number;
  remainingAmount?: number;
  outstandingSurchargeAmount?: number;
  escrowAmount: number;
  escrowStatus: string;
  escrowHeldAt?: string;
  escrowSettledAt?: string;
  completedAt?: string | null;
  returnedAt?: string | null;
  pickupConfirmedAt?: string | null;
  pickupAutomaticallyConfirmed?: boolean;
  actualReturnAt?: string | null;
  paymentDueAt?: string;
  pickupAddress: string;
  returnAddress?: string;
  customerNote?: string;
  status: string;
  canCheckInNow?: boolean;
  checkInOpensAt?: string;
  checkInUnavailableReason?: string;
  riskScore?: number;
  riskLevel?: string;
  riskFactors?: string[];
  cancelReason?: string;
  cancellationPolicyTier?: string;
  cancellationRefundAmount: number;
  cancellationForfeitedAmount: number;
  cancellationOwnerCompensation: number;
  cancellationPlatformFee: number;
  securityDepositAmount: number;
  promotionId?: number;
  promotionCode?: string;
  promotionDiscount: number;
  deliveryDistanceKm?: number | null;
  deliveryFee: number;
  createdAt: string;
  updatedAt: string;
  statusHistory: BookingStatusHistoryDto[];
  surchargeTerms?: BookingSurchargeTermResponse[];
  pricingDetails?: BookingPricingDetailResponse[];
}

export interface BookingStatusHistoryDto {
  fromStatus?: string;
  toStatus: string;
  changedBy?: number;
  note?: string;
  createdAt: string;
}

export interface BookingCancellationQuote {
  bookingId: number;
  canCancel: boolean;
  hasPaidDeposit: boolean;
  paidDepositAmount: number;
  refundPercent: number;
  refundAmount: number;
  forfeitedAmount: number;
  hoursBeforePickup: number;
  policyMessage: string;
}

export interface CreateBookingRequest {
  quoteId?: string;
  vehicleId: number;
  startDate: string;
  endDate: string;
  pickupAddress: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  returnAddress?: string;
  returnLatitude?: number;
  returnLongitude?: number;
  customerNote?: string;
  promotionCode?: string;
  voucherClaimId?: number;
}

export interface ApproveBookingRequest {
  approve: boolean;
  reason?: string;
}

export interface RejectBookingRequest {
  reason: string;
}

export interface BookingListRequest {
  status?: string;
  keyword?: string;
  fromDate?: string;
  toDate?: string;
  fromAt?: string;
  toAt?: string;
  dateBasis?: "RentalPeriod" | "ScheduledPickup" | "ScheduledReturn" | "RecordedRental" | "PickupConfirmed" | "ActualReturn" | "Created";
  vehicleType?: string;
  depositStatus?: string;
  page?: number;
  pageSize?: number;
}

export interface CheckInOutImageResponse {
  id: number;
  bookingId: number;
  inspectionId?: number;
  imageUrl: string;
  imageType: string;
  photoCategory?: string | null;
  uploadedBy: number;
  createdAt: string;
}

export interface InspectionReportRevision {
  id: number;
  inspectionReportId: number;
  version: number;
  changedBy: number;
  reason: string;
  snapshotJson?: string | null;
  createdAt: string;
}

export interface InspectionReportResponse {
  activeDispute?: { id: number; updatedAt: string; canWithdraw: boolean } | null;
  previousCheckIns?: InspectionReportResponse[];
  displayVersion?: number;
  requiresRevision?: boolean;
  revisionReason?: string;
  externalPendingSurchargeAmount?: number;
  externalPaidSurchargeAmount?: number;
  initialOdometerKm?: number;
  additionalSurcharges?: CheckoutSurchargeItem[];
  id: number;
  bookingId: number;
  type: string;
  createdByUserId: number;
  version?: number;
  actualReturnAt?: string | null;
  lateReturnFee?: number | null;
  lateReturnHours?: number;
  lateReturnFeeStatus?: string;
  lateReturnFeeNote?: string;
  proposedLateReturnFee?: number;
  excessMileageFee?: number;
  travelledKm?: number;
  includedKm?: number;
  excessKm?: number;
  pendingSurchargeAmount?: number;
  paidSurchargeAmount?: number;
  outstandingSurchargeAmount?: number;
  revisions?: InspectionReportRevision[];
  odometerKm?: number;
  fuelLevel?: string;
  damageNoted: boolean;
  damageDescription?: string;
  reportPdfUrl?: string;
  customerSignatureUrl?: string;
  isCustomerConfirmed: boolean;
  createdAt: string;
  images: CheckInOutImageResponse[];
}

export interface BookingSurchargeTermResponse {
  id: number;
  feeType: string;
  name: string;
  description?: string;
  calculationMethod: string;
  unitPrice: number;
  includedKm?: number | null;
  allowanceScope?: string;
  lateGraceHours?: number;
  lateDayThresholdHours?: number;
  lateDailyRate?: number;
  maxAmount?: number;
  createdAt: string;
  vehicleSurchargePolicyId?: number;
}

export interface BookingPricingDetailResponse {
  rentalDate: string;
  basePrice: number;
  dateAdjustment: number;
  demandRate: number;
  demandAdjustment: number;
  idleDays: number;
  idleAdjustment: number;
  totalAdjustment: number;
  finalMultiplier: number;
  finalDailyPrice: number;
  appliedRuleNames: string[];
}

export interface CheckoutSurchargeSelection { termId: number; quantity: number; note: string }
export interface CheckoutSurchargeItem extends CheckoutSurchargeSelection { name: string; unitPrice: number; amount: number }
