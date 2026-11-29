"use client";

import { useAuth } from "@/contexts/AuthContext";

/**
 * Hook to check if current admin has a specific permission.
 * 
 * @param permissionKey - The key of the permission to check (e.g., 'approve_users')
 * @returns boolean indicating if the admin has the permission
 */
export const usePermission = (permissionKey: string): boolean => {
  const { hasPermission, isAuthenticated } = useAuth();
  
  if (!isAuthenticated) return false;
  
  return hasPermission(permissionKey);
};
