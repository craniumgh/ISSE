import { apiClient } from "./client";

export interface Application {
  id: number;
  reference_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  country: string;
  city?: string;
  gender?: string;
  selected_program: string;
  selected_course: string;
  learning_mode: string;
  experience_level?: string;
  highest_education?: string;
  current_status?: string;
  motivation: string;
  status: "pending" | "under_review" | "approved" | "rejected" | "enrolled" | "completed";
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Partnership {
  id: number;
  name: string;
  email: string;
  organization: string;
  interest_area: string;
  message: string;
  status: "new" | "contacted" | "in_discussion" | "partnered" | "closed";
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface ContactInquiry {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  inquiry_type: string;
  message: string;
  status: "new" | "in_progress" | "resolved" | "archived";
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  status: "subscribed" | "unsubscribed";
  source: string;
  created_at: string;
}

export interface Certificate {
  id: number;
  certificate_no: string;
  holder_name: string;
  holder_email: string | null;
  program_name: string;
  cohort_name: string;
  completion_date: string;
  issue_date: string | null;
  grade: string | null;
  status: "Valid" | "Revoked" | "Expired";
  email_status: "pending" | "emailed" | "failed";
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export type CertificateInput = Omit<Certificate, "id" | "created_at" | "updated_at">;

export interface SiteSettings {
  whatsapp_number?: string;
  whatsapp_default_message?: string;
  contact_email?: string;
  support_phone?: string;
  headquarters_address?: string;
  social_linkedin?: string;
  social_twitter?: string;
  social_instagram?: string;
  social_facebook?: string;
  admissions_open?: string;
  [key: string]: any;
}

export interface DashboardStats {
  applications: {
    total: number;
    pending: number;
    under_review: number;
    approved: number;
    rejected: number;
    enrolled: number;
    completed: number;
  };
  partnerships: {
    total: number;
    new: number;
  };
  contacts: {
    total: number;
    new: number;
  };
  newsletters: {
    subscribers: number;
  };
  recentApplications: Application[];
  recentPartnerships: Partnership[];
}

export const isseService = {
  // 1. Dashboard
  async getDashboardStats() {
    return apiClient.get<DashboardStats>("/admin/isse/dashboard");
  },

  // 2. Applications
  async getApplications(params?: { page?: number; limit?: number; status?: string; search?: string; course?: string; program?: string }) {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    if (params?.course) query.set("course", params.course);
    if (params?.program) query.set("program", params.program);

    return apiClient.get<Application[]>(`/admin/isse/applications?${query.toString()}`);
  },

  async getApplicationById(id: number | string) {
    return apiClient.get<Application>(`/admin/isse/applications/${id}`);
  },

  async updateApplicationStatus(id: number | string, data: { status: string; admin_notes?: string }) {
    return apiClient.patch<Application>(`/admin/isse/applications/${id}/status`, data);
  },

  async deleteApplication(id: number | string) {
    return apiClient.delete<{ success: boolean; message: string }>(`/admin/isse/applications/${id}`);
  },

  async bulkDeleteApplications(ids: (number | string)[]) {
    return apiClient.post<{ success: boolean; message: string }>("/admin/isse/applications/bulk-delete", { ids });
  },

  // Certificates
  async getCertificates(params?: { page?: number; limit?: number; status?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    return apiClient.get<Certificate[]>(`/admin/isse/certificates?${query.toString()}`);
  },

  async createCertificate(data: CertificateInput) {
    return apiClient.post<Certificate>("/admin/isse/certificates", data);
  },

  async updateCertificate(id: number, data: Partial<CertificateInput>) {
    return apiClient.put<Certificate>(`/admin/isse/certificates/${id}`, data);
  },

  async deleteCertificate(id: number) {
    return apiClient.delete<{ success: boolean; message: string }>(`/admin/isse/certificates/${id}`);
  },

  async bulkDeleteCertificates(ids: number[]) {
    return apiClient.post<{ success: boolean; message: string }>("/admin/isse/certificates/bulk-delete", { ids });
  },

  // 3. Partnerships
  async getPartnerships(params?: { page?: number; limit?: number; status?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);

    return apiClient.get<Partnership[]>(`/admin/isse/partnerships?${query.toString()}`);
  },

  async updatePartnershipStatus(id: number | string, data: { status: string; admin_notes?: string }) {
    return apiClient.patch<Partnership>(`/admin/isse/partnerships/${id}/status`, data);
  },

  async deletePartnership(id: number | string) {
    return apiClient.delete<{ success: boolean; message: string }>(`/admin/isse/partnerships/${id}`);
  },

  async bulkDeletePartnerships(ids: (number | string)[]) {
    return apiClient.post<{ success: boolean; message: string }>("/admin/isse/partnerships/bulk-delete", { ids });
  },

  // 4. Contacts
  async getContacts(params?: { page?: number; limit?: number; status?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);

    return apiClient.get<ContactInquiry[]>(`/admin/isse/contacts?${query.toString()}`);
  },

  async updateContactStatus(id: number | string, data: { status: string; admin_notes?: string }) {
    return apiClient.patch<ContactInquiry>(`/admin/isse/contacts/${id}/status`, data);
  },

  async deleteContact(id: number | string) {
    return apiClient.delete<{ success: boolean; message: string }>(`/admin/isse/contacts/${id}`);
  },

  async bulkDeleteContacts(ids: (number | string)[]) {
    return apiClient.post<{ success: boolean; message: string }>("/admin/isse/contacts/bulk-delete", { ids });
  },

  // 5. Newsletters
  async getNewsletters(params?: { page?: number; limit?: number; search?: string }) {
    const query = new URLSearchParams();
    if (params?.page) query.set("page", String(params.page));
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.search) query.set("search", params.search);

    return apiClient.get<NewsletterSubscriber[]>(`/admin/isse/newsletters?${query.toString()}`);
  },

  async deleteNewsletter(id: number | string) {
    return apiClient.delete<{ success: boolean; message: string }>(`/admin/isse/newsletters/${id}`);
  },

  async bulkDeleteNewsletters(ids: (number | string)[]) {
    return apiClient.post<{ success: boolean; message: string }>("/admin/isse/newsletters/bulk-delete", { ids });
  },

  // 6. Settings
  async getSettings() {
    return apiClient.get<SiteSettings>("/admin/isse/settings");
  },

  async updateSettings(settings: SiteSettings) {
    return apiClient.put<SiteSettings>("/admin/isse/settings", settings);
  },
};
