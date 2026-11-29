/**
 * @file audit.ts
 * @description TypeScript types for the Audit & Reports system.
 */

export type ActorType = 'admin' | 'user' | 'system';
export type AuditStatus = 'success' | 'failure';
export type SecurityRiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface AuditLog {
  audit_id: number;
  actor_type: ActorType;
  actor_id: number;
  actor_name: string;
  actor_role: string;
  action_category: string;
  action_type: string;
  target_entity: string | null;
  target_id: string | null;
  target_name: string | null;
  description: string | null;
  old_value: any;
  new_value: any;
  ip_address: string | null;
  user_agent: string | null;
  status: AuditStatus;
  error_message: string | null;
  metadata: any;
  created_at: string;
}

export interface SecurityEvent {
  event_id: number;
  event_type: string;
  actor_type: 'admin' | 'user';
  actor_id: number | null;
  actor_name: string | null;
  ip_address: string | null;
  user_agent: string | null;
  location_data: any;
  risk_level: SecurityRiskLevel;
  details: string | null;
  resolved: boolean;
  resolved_by: number | null;
  resolved_at: string | null;
  created_at: string;
}

export interface AuditSummary {
  totals: {
    total_logs: number;
    success_count: number;
    failure_count: number;
    unique_actors: number;
  };
  by_category: { action_category: string; count: number }[];
  top_actors: { actor_id: number; actor_name: string; actor_role: string; action_count: number }[];
  recent_failures: AuditLog[];
  daily_trend: { date: string; count: number }[];
}

export interface PlatformReport {
  user_stats: any;
  revenue_stats: any;
  match_stats: any;
  report_stats: any;
  verification_stats: any;
  registration_trend: { date: string; count: number }[];
  revenue_trend: { month: string; revenue: number; subscriptions: number }[];
}
