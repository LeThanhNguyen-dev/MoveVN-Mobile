export type DriverLicenseVerificationRequestDto = {
  id: number;
  userId: number;
  userFullName?: string | null;
  userEmail?: string | null;
  type: string;
  status: string;
  frontImageUrl?: string | null;
  requestedVehicleType?: string | null;
  externalProvider?: string | null;
  externalResultJson?: string | null;
  confidence?: number | null;
  licenseExpiryDate?: string | null;
  licenseExpiryStatus?: string | null;
  expiryState?: DriverLicenseExpiryState;
  decisionReason?: string | null;
  processedAt?: string | null;
  reviewedBy?: number | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  revokedBy?: number | null;
  revokedAt?: string | null;
  revocationReason?: string | null;
  createdAt: string;
};

export type DriverLicenseStatusResponse = {
  verified: boolean;
  status: string;
  driverLicenseNumber?: string | null;
  licenseClass?: string | null;
  verifiedVehicleTypes: string[];
  licenses: CustomerDriverLicense[];
  verifiedAt?: string | null;
  canUpdateAfter?: string | null;
  hasExpiredLicense?: boolean;
  hasExpiringSoonLicense?: boolean;
  latestRequest?: DriverLicenseVerificationRequestDto | null;
};

export type CustomerDriverLicense = {
  vehicleType: string;
  driverLicenseNumber?: string | null;
  licenseClass?: string | null;
  licenseIssueDate?: string | null;
  licenseExpiryDate?: string | null;
  licenseExpiryStatus?: string | null;
  expiryState?: DriverLicenseExpiryState;
  daysUntilExpiry?: number | null;
  isExpired?: boolean;
  isExpiringSoon?: boolean;
  frontImageUrl?: string | null;
  verificationRequestId: number;
  ocrConfidence?: number | null;
  verifiedAt: string;
  canUpdateAfter: string;
  isAllowedToUpdate?: boolean;
  nextAllowedSubmitAt?: string | null;
  remainingCooldownSeconds?: number | null;
};

export type DriverLicenseVehicleType = "Car" | "Motorbike";

export type DriverLicenseSubmitResponse = {
  status: string;
  verified: boolean;
  message?: string | null;
  driverLicenseNumber?: string | null;
  licenseClass?: string | null;
  expiryDate?: string | null;
  expiryStatus?: string | null;
  expiryState?: DriverLicenseExpiryState;
  requestedVehicleType?: string | null;
  verifiedVehicleTypes: string[];
  ocrConfidence?: number | null;
  flags: string[];
};

export type DriverLicenseVerificationListItem = {
  id: number;
  userId: number;
  userFullName: string;
  userEmail: string;
  status: string;
  confidence?: number | null;
  decisionReason?: string | null;
  licenseClass?: string | null;
  licenseExpiryDate?: string | null;
  expiryState?: DriverLicenseExpiryState;
  requestedVehicleType?: string | null;
  createdAt: string;
};

export type DriverLicenseApproveRequest = {
  driverLicenseNumber?: string;
  licenseClass?: string;
  fullName?: string;
  issueDate?: string;
  expiryDate?: string;
  reason?: string;
};

export type PagedResult<T> = {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type DriverLicenseAiResult = {
  expiryState?: DriverLicenseExpiryState;
  licenseExpiryDate?: string | null;
  licenseExpiryStatus?: string | null;
  valid?: boolean;
  recommendation?: string;
  ocrConfidence?: number;
  extracted?: {
    fullName?: string | null;
    driverLicenseNumber?: string | null;
    dateOfBirth?: string | null;
    licenseClass?: string | null;
    issueDate?: string | null;
    expiryDate?: string | null;
    expiryStatus?: string | null;
    rawText?: string[];
  };
  nameMatch?: {
    provided?: boolean;
    matched?: boolean | null;
    score?: number | null;
  };
  flags?: string[];
  message?: string | null;
};

export type DriverLicenseExpiryState = "Unknown" | "Unlimited" | "Valid" | "ExpiringSoon" | "Expired";
