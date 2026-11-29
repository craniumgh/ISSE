import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in the environment variables");
}

const secretKey: string = JWT_SECRET;

export interface AdminPayload {
  id: number;
  email: string;
  role: string;
}

export function generateToken(payload: AdminPayload): string {
  return jwt.sign(payload, secretKey, { expiresIn: "7d" });
}

export function verifyToken(token: string): AdminPayload | null {
  try {
    return jwt.verify(token, secretKey) as AdminPayload;
  } catch (error) {
    return null;
  }
}

export function getAuthToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.substring(7);
}

export function authenticateAdmin(request: NextRequest): AdminPayload | null {
  const token = getAuthToken(request);
  if (!token) return null;
  return verifyToken(token);
}



