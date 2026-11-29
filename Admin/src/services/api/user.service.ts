import { apiClient } from "./client";
import { API_ENDPOINTS, ApiResponse } from "./config";

// Types
export interface UserPhoto {
  photo_id: number;
  user_id: number;
  photo_url: string;
  photo_path: string;
  is_primary: number;
  is_verified: number;
  display_order: number;
  upload_date: string;
}

export interface UserDocument {
  document_id: number;
  user_id: number;
  document_type: string;
  document_number: string;
  document_url: string;
  document_path: string;
  verification_status: string;
  verified_by: number | null;
  verified_at: string | null;
  rejection_reason: string | null;
  is_encrypted: number;
  uploaded_at: string;
}

export interface UserKundli {
  kundli_id: number;
  user_id: number;
  birth_date: string;
  birth_time: string;
  birth_place: string;
  birth_city: string;
  birth_state: string;
  birth_country: string;
  latitude: string;
  longitude: string;
  kundli_data: any;
  is_manglik: string;
  manglik_details: string;
  rashi: string;
  nakshatra: string;
  charan: number;
  gana: string;
  is_encrypted: number;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  profile_id: number;
  user_id: number;
  full_name: string;
  nickname?: string;
  date_of_birth: string;
  age: number | null;
  gender: string;
  marital_status: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  home_town: string;
  locality: string;
  height_cm: number;
  weight_kg: number;
  body_type: string;
  complexion: string;
  highest_education: string;
  education_details: string;
  profession: string;
  occupation_details: string;
  annual_income: string;
  father_name: string;
  father_occupation: string;
  mother_name: string;
  mother_occupation: string;
  siblings: number;
  family_type: string;
  family_values: string;
  religion: string;
  community: string;
  caste: string;
  sub_caste: string;
  gotra: string;
  mother_tongue: string;
  diet: string;
  smoking: string;
  drinking: string;
  about_me: string;
  hobbies: string;
  interests: string;
  energy_style: string | null;
  has_permanent_tattoo: string | null;
  pet_friendly: string | null;
  physical_disabilities: string | null;
  chronic_illness: string | null;
  lives_with_family: string | null;
  family_status: string | null;
  profile_visibility: string;
  profile_views: number;
  primary_photo_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  preference_id: number;
  user_id: number;
  min_age: number;
  max_age: number;
  min_height_cm: number;
  max_height_cm: number;
  preferred_cities: string;
  preferred_states: string;
  preferred_countries: string;
  preferred_education: string;
  preferred_profession: string;
  min_income: string;
  max_income: string;
  preferred_marital_status: string;
  preferred_religion: string;
  preferred_community: string;
  preferred_caste: string;
  preferred_mother_tongue: string;
  preferred_complexion: string;
  preferred_body_type: string;
  preferred_diet: string;
  preferred_smoking: string;
  preferred_drinking: string;
  preferred_family_type: string;
  preferred_family_values: string;
  preferred_pet_friendly: string | null;
  preferred_energy_style: string | null;
  preferred_gender: string | null;
  require_kundli_match: boolean;
  min_kundli_score: number;
  created_at: string;
  updated_at: string;
}

export interface UserSubscription {
  subscription_id: number;
  user_id: number;
  plan_id: number;
  start_date: string | null;
  end_date: string | null;
  status: string;
  payment_id: number | null;
  payment_method?: string;
  transaction_id?: number | null;
  payment_gateway?: string | null;
  gateway_transaction_id?: string | null;
  payment_status?: string | null;
  transaction_amount?: string | null;
  payment_initiated_at?: string | null;
  payment_completed_at?: string | null;
  amount_paid: string;
  currency: string;
  promo_code: string | null;
  discount_amount: string;
  referred_by: number | null;
  auto_renew: number;
  created_at: string;
  updated_at: string;
  plan_name: string;
  plan_description: string;
  duration_days: number;
}

export interface User {
  user_id: number;
  email: string;
  mobile_number: string;
  password_hash: string | null;
  temp_password_token: string | null;
  temp_password_expiry: string | null;
  is_password_changed: number;
  account_status: string;
  photo_review_status?: string;
  approved_by: number | null;
  approved_at: string | null;
  rejection_reason: string | null;
  biometric_enabled: number;
  biometric_type: string | null;
  otp_code: string | null;
  otp_expiry: string | null;
  otp_attempts: number;
  profile_completed: number;
  preferences_completed: number;
  birth_details_completed: number;
  matches_activated: number;
  is_id_verified: number;
  last_login: string | null;
  login_count: number;
  failed_login_attempts: number;
  account_locked_until: string | null;
  verification_attempts: number;
  max_verification_attempts: number;
  verification_locked_until: string | null;
  admin_remarks: string | null;
  app_version?: string | null;
  created_at: string;
  updated_at: string;
  full_name: string | null;
  nickname?: string | null;
  age: number | null;
  gender: string | null;
  city: string | null;
  language?: string | null;
  mother_tongue?: string | null;
  preferred_mother_tongue?: string | null;
  subscription_status: string | null;
  deletion_reason?: string | null;
  deleted_at?: string | null;
  bucket?: string;
  // Additional fields from detailed response
  photo_count?: number;
  report_count?: number;
  document_count?: number;
  kundli_count?: number;
  photos_uploaded?: number;
  documents_submitted?: number;
  kundli_data_filled?: number;
  profile?: UserProfile;
  photos?: UserPhoto[];
  documents?: UserDocument[];
  kundli?: UserKundli;
  preferences?: UserPreferences;
  subscriptions?: UserSubscription[];
  onboarding_status?: {
    profile_completed: boolean;
    photos_uploaded: boolean;
    photo_count: number;
    preferences_completed: boolean;
    id_verified: boolean;
    mcq_completed: boolean;
    kundli_completed: boolean;
    selfie_verified: boolean;
    aadhaar_verified: boolean;
    current_stage: string;
  };
}

export interface UserDetails extends User {
  // Personal
  dob: string;
  gender: string;
  marital_status: string;
  religion: string;
  caste: string;
  mother_tongue: string;
  height: string;
  weight: string;
  body_type: string;
  complexion: string;
  physical_status: string;
  blood_group: string;

  // Family
  father_name: string;
  father_occupation: string;
  mother_name: string;
  mother_occupation: string;
  siblings: string;
  family_type: string;
  family_status: string;
  family_location: string;

  // Professional
  education: string;
  college: string;
  occupation: string;
  company: string;
  income: string;
  work_location: string;

  // Preferences
  partner_age_range: string;
  partner_height: string;
  partner_marital: string;
  partner_religion: string;
  partner_caste: string;
  partner_education: string;
  partner_occupation: string;
  partner_location: string;

  // Subscription
  subscription_plan: string;
  subscription_status: string;
  subscription_start: string;
  subscription_end: string;
  payment_amount: string;
  transaction_id: string;
}

export interface UserActivity {
  id: number;
  action: string;
  timestamp: string;
  details: string;
}

export interface UserFilters {
  account_status?: string;
  matches_activated?: boolean;
  subscription_status?: string;
  filter?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface UserStatistics {
  all_users: number;
  active: number;
  pending_approval: number;
  rejected: number;
  suspended: number;
  pending_profile: number;
  pending_subscription: number;
  subscription_expiring: number;
  subscription_expired: number;
  pending_photos: number;
  rejected_photos: number;
  deleted?: number;
  paid_users?: number;
  reported?: number;
}

export interface OnboardingFunnelStatistics {
  total_users: number;
  profile_completed: number;
  preferences_completed: number;
  id_verified: number;
  mcq_completed: number;
  kundli_completed: number;
  photos_uploaded: number;
  selfie_verified: number;
  aadhaar_verified: number;
  fully_approved: number;
}

export interface AadhaarBypassProfileInput {
  full_name: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
}

// User Management Service
export const userService = {
  // Get all users with filters
  getUsers: async (filters?: UserFilters): Promise<ApiResponse<User[]>> => {
    return await apiClient.get(API_ENDPOINTS.USERS_LIST, filters);
  },

  // Get all deleted users
  getDeletedUsers: async (): Promise<ApiResponse<User[]>> => {
    return await apiClient.get(API_ENDPOINTS.USERS_DELETED);
  },

  // Get user statistics
  getUsersStatistics: async (): Promise<ApiResponse<UserStatistics>> => {
    return await apiClient.get(API_ENDPOINTS.USERS_STATISTICS);
  },

  // Get onboarding funnel statistics
  getUsersFunnel: async (): Promise<ApiResponse<OnboardingFunnelStatistics>> => {
    return await apiClient.get(API_ENDPOINTS.USERS_FUNNEL);
  },

  // Get user details
  getUserDetails: async (userId: number): Promise<ApiResponse<UserDetails>> => {
    return await apiClient.get(API_ENDPOINTS.USER_DETAILS(userId));
  },

  // Get user activity
  getUserActivity: async (userId: number, limit: number = 50): Promise<ApiResponse<UserActivity[]>> => {
    return await apiClient.get(API_ENDPOINTS.USER_ACTIVITY(userId), { limit });
  },

  // Approve user
  approveUser: async (userId: number): Promise<ApiResponse<{
    user_id: number;
    email: string;
    temp_password: string;
    temp_token: string;
    message: string;
  }>> => {
    return await apiClient.post(API_ENDPOINTS.USER_APPROVE, { user_id: userId });
  },

  // Reject user
  rejectUser: async (userId: number, rejection_reason: string): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.USER_REJECT, {
      user_id: userId,
      rejection_reason: rejection_reason,
    });
  },

  // Suspend user
  suspendUser: async (userId: number): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.USER_SUSPEND, {
      user_id: userId,
    });
  },

  // Unblock/Activate suspended user
  unblockUser: async (userId: number): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.USER_UNBLOCK, { user_id: userId });
  },

  // Restore user account
  restoreUser: async (userId: number): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.USER_RESTORE, { user_id: userId });
  },

  // Update user details
  updateUserDetails: async (userId: number, data: any): Promise<ApiResponse> => {
    return await apiClient.put(API_ENDPOINTS.USER_UPDATE(userId), data);
  },

  // Delete user photo
  deleteUserPhoto: async (userId: number, photoId: number): Promise<ApiResponse> => {
    return await apiClient.delete(API_ENDPOINTS.USER_DELETE_PHOTO(userId, photoId));
  },

  // Set primary photo
  setPrimaryPhoto: async (userId: number, photoId: number): Promise<ApiResponse> => {
    return await apiClient.post(`/admin/users/${userId}/photos/set-primary`, { photo_id: photoId });
  },

  // Replace primary photo (with cropped image)
  replacePrimaryPhoto: async (userId: number, file: File): Promise<ApiResponse> => {
    const formData = new FormData();
    formData.append("photo", file);
    return await apiClient.post(API_ENDPOINTS.USER_REPLACE_PRIMARY_PHOTO(userId), formData);
  },
  
  // Upload user photo
  uploadUserPhoto: async (userId: number, file: File): Promise<ApiResponse> => {
    const formData = new FormData();
    formData.append("photo", file);
    formData.append("user_id", userId.toString());
    return await apiClient.post(API_ENDPOINTS.USER_PHOTO_UPLOAD, formData);
  },

  // Replace any user photo
  replaceUserPhoto: async (userId: number, photoId: number, file: File): Promise<ApiResponse> => {
    const formData = new FormData();
    formData.append("photo", file);
    return await apiClient.post(`/admin/users/${userId}/photos/${photoId}/replace`, formData);
  },

  // Approve user photos
  approveUserPhotos: async (userId: number): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.PHOTO_APPROVE, { user_id: userId });
  },

  // Reject user photos
  rejectUserPhotos: async (userId: number, rejection_reason: string): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.PHOTO_REJECT, {
      user_id: userId,
      rejection_reason: rejection_reason,
    });
  },

  // Start or get support conversation for a user
  startSupportConversation: async (userId: number): Promise<ApiResponse<{
    conversation: {
      id: number;
      user_id: number;
      status: string;
    }
  }>> => {
    return await apiClient.post(`/api/support/admin/conversations/user/${userId}`);
  },

  // Increase verification attempts
  increaseVerificationAttempts: async (userId: number, increment: number, reason: string): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.USER_INCREASE_VERIFICATION_ATTEMPTS(userId), {
      user_id: userId,
      increment,
      reason,
    });
  },

  // Bypass Aadhaar or Selfie verification
  bypassVerification: async (
    userId: number,
    type: 'aadhaar' | 'selfie',
    profile?: AadhaarBypassProfileInput
  ): Promise<ApiResponse> => {
    return await apiClient.post(`/admin/users/${userId}/bypass-verification`, {
      type,
      ...(profile ? { profile } : {}),
    });
  },

  // Reset Aadhaar or Selfie verification
  deleteUsers: async (userIds: number[], deleteType: 'soft' | 'hard', reason: string): Promise<ApiResponse> => {
    return await apiClient.post(API_ENDPOINTS.USER_DELETE, {
      user_ids: userIds,
      delete_type: deleteType,
      deletion_reason: reason,
    });
  },

  resetVerification: async (userId: number, type: 'aadhaar' | 'selfie'): Promise<ApiResponse> => {
    return await apiClient.post(`/admin/users/${userId}/reset-verification`, {
      type,
    });
  },
};

export const userActivityService = {
  getUsersActivity: async (params?: {
    page?: number;
    limit?: number;
    q?: string;
    gender?: string;
    engagement?: string;
    tab?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<{
    users: any[];
    pagination: {
      total_items: number;
      current_page: number;
      total_pages: number;
      limit: number;
    };
    statistics: {
      highly_active: number;
      moderately_active: number;
      low_active: number;
      inactive: number;
    };
  }>> => {
    return await apiClient.get(API_ENDPOINTS.USERS_ACTIVITY, params);
  },
};

