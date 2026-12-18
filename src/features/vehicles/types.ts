export type VehicleListItemResponse = {
  id: number;
  brandName: string;
  modelName: string;
  variantName: string | null;
  vehicleType: string;
  year: number;
  licensePlate: string;
  pricePerDay: number;
  depositPercent: number;
  deliveryFreeRadiusKm?: number | null;
  deliveryFeePerKm?: number | null;
  deliveryMaxRadiusKm?: number | null;

  securityRequiresDeposit: boolean;
  securityDepositAmount: number;
  areaName: string | null;
  pricingMode: "Fixed" | "Auto" | null;
  fixedPricePerDay: number | null;
  autoMinPrice: number | null;
  autoMaxPrice: number | null;
  currentPricePerDay: number | null;
  status: string;
  featuredImage: string | null;
  averageRating: number;
  reviewCount: number;
  distanceKm: number | null;
  latitude: number | null;
  longitude: number | null;
  totalDynamicPrice: number | null;
  rentalDays: number | null;
  averageDailyPrice: number | null;
  nextAvailableDate: string | null;
  createdAt: string;
};

export type PublicVehicleAiSearchFilters = {
  type?: "" | "Car" | "Motorbike" | null;
  brandId?: number | null;
  modelId?: number | null;
  fuelType?: string | null;
  seatCount?: string | null;
  transmission?: string | null;
  bodyType?: string | null;
  bikeType?: string | null;
  priceFrom?: number | null;
  priceTo?: number | null;
  featureIds?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  brandIds?: string | null;
  transmissions?: string | null;
  fuelTypes?: string | null;
  bodyTypes?: string | null;
  bikeTypes?: string | null;
  areaId?: number | null;
  province?: string | null;
  district?: string | null;
  customerLat?: number | null;
  customerLng?: number | null;
  radiusKm?: number | null;
};

export type PublicVehicleAiSearchRequest = {
  query: string;
  currentFilters: PublicVehicleAiSearchFilters;
  sortBy?: string | null;
  page?: number;
  pageSize?: number;
};

export type PublicVehicleAiSearchResponse = {
  appliedFilters: PublicVehicleAiSearchFilters;
  semanticQuery: string;
  parsedFilters: Record<string, unknown>;
  aiMatched: boolean;
  aiCandidateCount: number;
  fallbackReason?: string | null;
  result: {
    items: VehicleListItemResponse[];
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
};

export type VehicleImageResponse = {
  id: number;
  imageUrl: string;
  isPrimary: boolean;
  sortOrder: number;
};

export type VehicleFeatureResponse = {
  id: number;
  name: string;
};

export type VehicleSurchargePolicy = {
  id?: number | null;
  vehicleId?: number;
  feeType: "ExcessMileage" | "LateReturn" | "Cleaning" | "Deodorization" | "Custom";
  name: string;
  description?: string | null;
  calculationMethod: "PerKm" | "PerHour" | "PerDay" | "Fixed";
  unitPrice: number;
  includedKm?: number | null;
  allowanceScope?: "PerBooking" | "PerDay" | null;
  lateGraceHours?: number | null;
  lateDayThresholdHours?: number | null;
  /** @deprecated Chỉ giữ để đọc dữ liệu cũ (phút). Luôn dùng giờ khi ghi mới. */
  lateGraceMinutes?: number | null;
  /** @deprecated Chỉ giữ để đọc dữ liệu cũ (phút). Luôn dùng giờ khi ghi mới. */
  lateDayThresholdMinutes?: number | null;
  lateDailyRate?: number | null;
  maxAmount?: number | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type VehicleDocumentResponse = {
  id: number;
  docType: string;
  fileUrl: string;
  expiryDate: string | null;
  verified: boolean;
  isCurrent: boolean;
  verificationStatus: string;
  verificationProvider: string | null;
  processedAt: string | null;
  decisionReason: string | null;
  ocrLicensePlate: string | null;
  ocrBrand: string | null;
  ocrModel: string | null;
  ocrEngineNumber: string | null;
  ocrChassisNumber: string | null;
  ocrConfidence: number | null;
  createdAt: string | null;
};

export type PricingQuoteResponse = {
  quoteId: string;
  vehicleId: number;
  startDateTime: string;
  endDateTime: string;
  dailyPrices: { rentalDate: string; finalDailyPrice: number }[];
  totalDynamicPrice: number;
  rentalDays: number;
  averageDailyPrice: number;
  expiresAt: string;
};

export type VehicleResponse = {
  id: number;
  ownerId: number;
  ownerName: string;
  brandId: number;
  brandName: string;
  modelId: number;
  modelName: string;
  variantId: number | null;
  variantName: string | null;
  transmission?: string | null;
  fuelType?: string | null;
  seatCount?: number | null;
  bodyType?: string | null;
  bikeType?: string | null;
  engineCapacity?: string | null;
  vehicleType: string;
  year: number;
  licensePlate: string;
  odometerKm: number | null;
  description: string | null;
  descriptionEn?: string | null;
  address: string;
  areaId: number | null;
  latitude: number | null;
  longitude: number | null;
  deliveryFreeRadiusKm?: number | null;
  deliveryFeePerKm?: number | null;
  deliveryMaxRadiusKm?: number | null;
  areaName: string | null;
  pricingRegionId: number | null;
  pricingRegionCode: string | null;
  pricePerDay: number;
  depositPercent: number;

  securityRequiresDeposit: boolean;
  securityDepositAmount: number;
  pricingMode: "Fixed" | "Auto" | null;
  fixedPricePerDay: number | null;
  autoMinPrice: number | null;
  autoMaxPrice: number | null;
  currentPricePerDay: number | null;
  suggestedBasePrice: number | null;
  suggestedMinPrice: number | null;
  suggestedMaxPrice: number | null;
  status: string;
  rejectionReason: string | null;
  isModerationHeld?: boolean;
  platformFeeType?: string;
  platformFeeValue?: number;
  platformFeeMinFee?: number;
  platformFeeMaxFee?: number;
  featuredImage: string | null;
  images: VehicleImageResponse[];
  features: VehicleFeatureResponse[];
  surchargePolicies: VehicleSurchargePolicy[];
  documents: VehicleDocumentResponse[];
  busyPeriods: BusyPeriod[];
  createdAt: string;
};

export type CreateVehicleRequest = {
  brandId: number;
  modelId: number;
  variantId?: number | null;
  vehicleType: string;
  year: number;
  licensePlate: string;
  odometerKm?: number | null;
  description?: string | null;
  descriptionEn?: string | null;
  address: string;
  areaId?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  pricePerDay: number;
  depositPercent: number;
  deliveryFreeRadiusKm?: number | null;
  deliveryFeePerKm?: number | null;
  deliveryMaxRadiusKm?: number | null;

  securityRequiresDeposit: boolean;
  securityDepositAmount: number;
  pricingMode?: "Fixed" | "Auto" | null;
  fixedPricePerDay?: number | null;
  autoMinPrice?: number | null;
  autoMaxPrice?: number | null;
  featureIds: number[];
  imageUrls: string[];
  featuredImageIndex: number;
  documentFileUrl?: string | null;
  surchargePolicies?: VehicleSurchargePolicy[];
};

export type UpdateVehicleRequest = {
  year: number;
  licensePlate: string;
  odometerKm?: number | null;
  description?: string | null;
  descriptionEn?: string | null;
  address: string;
  areaId?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  pricePerDay: number;
  depositPercent: number;
  deliveryFreeRadiusKm?: number | null;
  deliveryFeePerKm?: number | null;
  deliveryMaxRadiusKm?: number | null;

  securityRequiresDeposit: boolean;
  securityDepositAmount: number;
  featureIds: number[];
  imageUrls?: string[] | null;
  featuredImageIndex?: number | null;
  surchargePolicies?: VehicleSurchargePolicy[];
};

export type VehicleDescriptionSuggestionRequest = {
  brandId: number;
  modelId: number;
  variantId?: number | null;
  vehicleType: string;
  year: number;
  featureIds: number[];
  existingDescription?: string | null;
};

export type VehicleDescriptionSuggestionResponse = {
  description: string;
};

export type VehicleDescriptionTranslationResponse = {
  text: string;
};

export type CatalogBrand = {
  id: number;
  name: string;
  vehicleType: string;
};

export type CatalogModel = {
  id: number;
  brandId: number;
  name: string;
};

export type CatalogVariant = {
  id: number;
  modelId: number;
  name: string;
  vehicleType: string;
  seatCount: number | null;
  transmission: string | null;
  fuelType: string | null;
  bodyType: string | null;
  bikeType: string | null;
  engineCapacity: string | null;
};

export type CatalogFeature = {
  id: number;
  name: string;
  vehicleType: string;
};

export type CatalogArea = {
  id: number;
  province: string;
  district: string;
  pricingRegionId: number;
  pricingRegionCode: string;
};

export type CatalogPricingRegion = {
  id: number;
  code: string;
  description: string | null;
};

export type PricingSuggestionResponse = {
  hasSuggestion: boolean;
  modelId: number;
  areaId: number | null;
  pricingRegionId: number | null;
  pricingRegionCode: string | null;
  basePrice: number | null;
  suggestedMinPrice: number | null;
  suggestedMaxPrice: number | null;
  dynamicSuggestedPrice: number | null;
  dynamicFormattedSuggestedPrice: string | null;
  dynamicPricingMultiplier: number | null;
  dynamicPricingAppliedRules: string[];
  dynamicIsWeekend: boolean | null;
  dynamicIsHoliday: boolean | null;
  dynamicIsLowVacancy: boolean | null;
};

export type VehiclePricingResponse = {
  vehicleId: number;
  pricingMode: "Fixed" | "Auto";
  fixedPricePerDay: number | null;
  autoMinPrice: number | null;
  autoMaxPrice: number | null;
  currentPricePerDay: number;
  lastCalculatedAt: string | null;
  lastUpdatedAt: string;
  suggestion: PricingSuggestionResponse | null;
};

export type UpdateVehiclePricingRequest = {
  pricingMode: "Fixed" | "Auto";
  fixedPricePerDay?: number | null;
  autoMinPrice?: number | null;
  autoMaxPrice?: number | null;
};

export type VehicleModerationListItem = {
  id: number;
  ownerId: number;
  ownerName: string;
  brandName: string;
  modelName: string;
  vehicleType: string;
  year: number;
  licensePlate: string;
  pricePerDay: number;
  status: string;
  documentStatus: string | null;
  documentVerified: boolean;
  createdAt: string;
};

export type VehicleModerationChartPoint = {
  label: string;
  value: number;
};

export type VehicleModerationOverviewResponse = {
  totalVehicles: number;
  pendingListings: number;
  approvedListings: number;
  rejectedListings: number;
  pendingDocuments: number;
  verifiedDocuments: number;
  manualReviewDocuments: number;
  needMoreInfoDocuments: number;
  rejectedDocuments: number;
  failedDocuments: number;
  overrideCandidates: number;
  listingStatusChart: VehicleModerationChartPoint[];
  documentStatusChart: VehicleModerationChartPoint[];
  vehicleTypeChart: VehicleModerationChartPoint[];
};

export type VehicleVerificationLogResponse = {
  id: string | null;
  vehicleId: number;
  vehicleDocumentId: number;
  recommendation: string | null;
  flags: string[];
  ocrConfidence: number | null;
  message: string | null;
  errorMessage: string | null;
  provider: string;
  action: string | null;
  actorUserId: number | null;
  createdAt: string;
};

export type BusyPeriod = {
  startAt?: string | null;
  endAt?: string | null;
  unavailableFrom?: string | null;
  unavailableUntil?: string | null;
  startDate: string;
  endDate: string;
  type: "booking" | "blocked" | "preparation";
};

export type VehicleAvailabilityResponse = {
  vehicleId: number;
  busyPeriods: BusyPeriod[];
};

export type VehicleModerationDetailResponse = VehicleResponse & {
  ownerName: string;
  verificationLogs: VehicleVerificationLogResponse[];
};
