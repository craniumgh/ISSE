import { API_CONFIG, ApiResponse, ApiError } from "./config";

class ApiClient {
  private baseURL: string;
  private headers: Record<string, string>;

  constructor() {
    this.baseURL = API_CONFIG.BASE_URL;
    this.headers = { ...API_CONFIG.HEADERS };
  }

  // Set authentication token
  setAuthToken(token: string) {
    this.headers["Authorization"] = `Bearer ${token}`;
  }

  // Remove authentication token
  removeAuthToken() {
    delete this.headers["Authorization"];
  }

  // Get token from localStorage
  private getToken(): string | null {
    if (typeof window !== "undefined") {
      // Check for admin_token first, then fallback to token
      return localStorage.getItem("admin_token") || localStorage.getItem("token");
    }
    return null;
  }

  // Generic request handler
  private async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const token = this.getToken();
    const headers: HeadersInit = { ...this.headers };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const configHeaders = { ...headers, ...options.headers } as Record<string, string>;

    // If body is FormData, we MUST NOT have a Content-Type header
    if (options.body instanceof FormData) {
      delete configHeaders["Content-Type"];
    }

    const config: RequestInit = {
      ...options,
      headers: configHeaders,
    };

    try {
      const response = await fetch(`${this.baseURL}${endpoint}`, config);
      const data = await response.json();

      // Normalize success field if missing but status is success
      if (data.success === undefined && (data.status === 'success' || data.statusCode === 200 || data.statusCode === 201)) {
        data.success = true;
      }

      // Check if response is not ok (4xx, 5xx status codes)
      if (!response.ok) {
        throw {
          status: data.status || response.status,
          message: data.message || data.error || `HTTP ${response.status}: ${response.statusText}`,
          errors: data.errors,
        } as ApiError;
      }

      // Also check if API returned success: false even with 200 status
      if (data.success === false) {
        throw {
          status: data.status || response.status || 400,
          message: data.message || data.error || "Operation failed",
          errors: data.errors,
        } as ApiError;
      }

      // Success notification for non-GET requests if message exists
      if (typeof window !== 'undefined' && options.method !== 'GET' && data.message) {
        const event = new CustomEvent('api-notification', {
          detail: {
            message: data.message,
            type: 'success'
          }
        });
        window.dispatchEvent(event);
      }

      return data;
    } catch (error: any) {
      // Handle 401 Unauthorized specifically for session expiration
      if (error.status === 401 && typeof window !== 'undefined') {
        // Clear tokens and profile from storage
        localStorage.removeItem("admin_token");
        localStorage.removeItem("token");
        localStorage.removeItem("admin_data");
        localStorage.removeItem("user");
        
        // Clear cookies
        if (typeof document !== 'undefined') {
          document.cookie = "token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
          document.cookie = "admin_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
        }
        
        // Redirect to login if not already there
        if (!window.location.pathname.includes('/login')) {
          const errorMsg = error.message || "Session expired. Please login again.";
          window.location.href = `/auth/admin/login?error=session_expired&message=${encodeURIComponent(errorMsg)}`;
          return Promise.reject(error); // Stop further processing
        }
      }

      // Dispatch global error event for UI handling
      if (typeof window !== 'undefined') {
        const errorMsg = error.message || "An unexpected error occurred";
        const event = new CustomEvent('api-notification', {
          detail: {
            message: errorMsg,
            type: 'error'
          }
        });
        window.dispatchEvent(event);
      }

      // If it's already an ApiError, re-throw it
      if (error.status && error.message) {
        throw error;
      }

      // Network or parsing error
      throw {
        status: 500,
        message: error.message || "Network error occurred",
      } as ApiError;
    }
  }

  // GET request
  async get<T = any>(endpoint: string, params?: Record<string, any>): Promise<ApiResponse<T>> {
    let url = endpoint;

    if (params) {
      const queryString = new URLSearchParams(
        Object.entries(params).reduce((acc, [key, value]) => {
          if (value !== undefined && value !== null) {
            acc[key] = String(value);
          }
          return acc;
        }, {} as Record<string, string>)
      ).toString();

      if (queryString) {
        url += `?${queryString}`;
      }
    }

    return this.request<T>(url, {
      method: "GET",
    });
  }

  // POST request
  async post<T = any>(endpoint: string, data?: any, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const isFormData = data instanceof FormData;
    const headers = { ...options.headers } as Record<string, string>;

    if (isFormData) {
      // Content-Type must be omitted for FormData to let the browser set the boundary
    } else {
      headers["Content-Type"] = "application/json";
    }
    
    return this.request<T>(endpoint, {
      ...options,
      method: "POST",
      body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
      headers: headers,
    });
  }

  // PUT request
  async put<T = any>(endpoint: string, data?: any, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const isFormData = data instanceof FormData;
    const headers = { ...options.headers } as Record<string, string>;

    if (isFormData) {
      // Content-Type must be omitted for FormData to let the browser set the boundary
    } else {
      headers["Content-Type"] = "application/json";
    }

    return this.request<T>(endpoint, {
      ...options,
      method: "PUT",
      body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
      headers: headers,
    });
  }

  // PATCH request
  async patch<T = any>(endpoint: string, data?: any, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const isFormData = data instanceof FormData;
    const headers = { ...options.headers } as Record<string, string>;

    if (isFormData) {
      // Content-Type must be omitted for FormData to let the browser set the boundary
    } else {
      headers["Content-Type"] = "application/json";
    }

    return this.request<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: data ? (isFormData ? data : JSON.stringify(data)) : undefined,
      headers: headers,
    });
  }

  // DELETE request
  async delete<T = any>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "DELETE",
    });
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

