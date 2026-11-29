import { apiClient } from "./client";
import { ApiResponse } from "./config";

export interface TeaProduct {
  id: number;
  slug: string;
  name: string;
  estate_id: number | null;
  category_id: number | null;
  type: string;
  notes: string;
  tasting: string[] | string;
  price: string;
  priceValue: number;
  weight: string;
  harvest: string;
  altitude: string;
  story: string;
  brewing_temp: string;
  brewing_time: string;
  brewing_qty: string;
  img: string;
  gallery: string[] | string;
  stock_qty: number;
  is_active: number | boolean;
  estate_name?: string;
  category_name?: string;
  packages?: any; // Added for multi-currency multi-packaging
}

export interface TeaOrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  qty: number;
  price: number;
  weight: string;
}

export interface TeaOrder {
  id: number;
  user_name: string;
  user_email: string;
  user_phone: string;
  status: string;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  currency?: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  pincode: string;
  notes: string | null;
  created_at: string;
  items?: TeaOrderItem[];
}

export interface TeaInquiry {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  created_at: string;
}


export interface TeaCustomer {
  id: number;
  name: string;
  email: string;
  phone: string;
  created_at: string;
}

export const teaService = {
  // Products
  getProducts: async (): Promise<ApiResponse<TeaProduct[]>> => {
    return await apiClient.get("/admin/tea/products");
  },

  getProductById: async (id: number): Promise<ApiResponse<TeaProduct>> => {
    return await apiClient.get(`/admin/tea/products/${id}`);
  },

  createProduct: async (data: Partial<TeaProduct>): Promise<ApiResponse<{ id: number }>> => {
    return await apiClient.post("/admin/tea/products", data);
  },

  updateProduct: async (id: number, data: Partial<TeaProduct>): Promise<ApiResponse<any>> => {
    return await apiClient.put(`/admin/tea/products/${id}`, data);
  },

  deleteProduct: async (id: number): Promise<ApiResponse<any>> => {
    return await apiClient.delete(`/admin/tea/products/${id}`);
  },

  uploadImage: async (file: File): Promise<ApiResponse<{ imageUrl: string }>> => {
    const formData = new FormData();
    formData.append("image", file);
    return await apiClient.post("/admin/tea/upload-image", formData);
  },

  // Orders
  getOrders: async (): Promise<ApiResponse<TeaOrder[]>> => {
    return await apiClient.get("/admin/tea/orders");
  },

  updateOrderStatus: async (id: number, status: string): Promise<ApiResponse<any>> => {
    return await apiClient.put(`/admin/tea/orders/${id}`, { status });
  },

  deleteOrder: async (id: number): Promise<ApiResponse<any>> => {
    return await apiClient.delete(`/admin/tea/orders/${id}`);
  },

  // Inquiries
  getInquiries: async (): Promise<ApiResponse<TeaInquiry[]>> => {
    return await apiClient.get("/admin/tea/inquiries");
  },

  getInquiryById: async (id: number): Promise<ApiResponse<TeaInquiry>> => {
    return await apiClient.get(`/admin/tea/inquiries/${id}`);
  },

  deleteInquiry: async (id: number): Promise<ApiResponse<any>> => {
    return await apiClient.delete(`/admin/tea/inquiries/${id}`);
  },

  // Customers
  getCustomers: async (): Promise<ApiResponse<TeaCustomer[]>> => {
    return await apiClient.get("/admin/tea/customers");
  },

  deleteCustomer: async (id: number): Promise<ApiResponse<any>> => {
    return await apiClient.delete(`/admin/tea/customers/${id}`);
  }
};

