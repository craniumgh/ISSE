/**
 * @file SecurityEventTable.tsx
 * @description Table for specialized security event logs. Includes risk level
 *              badges, resolution actions, and location data.
 */

import React from 'react';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { SecurityEvent } from '@/types/audit';
import dayjs from 'dayjs';
import { auditService } from '@/services/api/audit.service';

import { ConfirmationModal } from '@/components/ui/ConfirmationModal';

interface SecurityEventTableProps {
  events: SecurityEvent[];
  isLoading: boolean;
  onRefresh: () => void;
}

const SecurityEventTable: React.FC<SecurityEventTableProps> = ({ events, isLoading, onRefresh }) => {
  const [showConfirmResolve, setShowConfirmResolve] = React.useState(false);
  const [eventToResolve, setEventToResolve] = React.useState<number | null>(null);
  const [actionLoading, setActionLoading] = React.useState(false);
  
  const handleResolveClick = (id: number) => {
    setEventToResolve(id);
    setShowConfirmResolve(true);
  };

  const confirmResolve = async () => {
    if (eventToResolve === null) return;
    
    setActionLoading(true);
    try {
      const response = await auditService.resolveSecurityEvent(eventToResolve);
      if (response.success) {
        onRefresh();
        setShowConfirmResolve(false);
        setEventToResolve(null);
      }
    } catch (error) {
      console.error("Failed to resolve event:", error);
    } finally {
      setActionLoading(false);
    }
  };

  const getRiskBadge = (level: string) => {
    switch (level) {
      case 'critical': return 'bg-danger text-white ring-danger/50 shadow-lg';
      case 'high': return 'bg-danger/20 text-danger ring-danger/30';
      case 'medium': return 'bg-warning/20 text-warning ring-warning/30';
      case 'low': return 'bg-success/20 text-success ring-success/30';
      default: return 'bg-gray-100 text-gray-500';
    }
  };

  if (isLoading) return <div className="p-10 text-center animate-pulse">Loading security events...</div>;

  return (
    <div className="rounded-[10px] border border-stroke bg-white p-4 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card sm:p-7.5 overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="border-none bg-[#F7F9FC] dark:bg-dark-2 [&>th]:py-4 [&>th]:text-base [&>th]:text-dark [&>th]:dark:text-white">
            <TableHead>Event & Timestamp</TableHead>
            <TableHead>Actor & Details</TableHead>
            <TableHead>Risk Level</TableHead>
            <TableHead>Location / IP</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {events.map((event) => (
            <TableRow key={event.event_id} className="border-[#eee] dark:border-dark-3 hover:bg-gray-50 dark:hover:bg-dark-3">
              <TableCell>
                <div className="flex flex-col">
                  <span className="text-sm font-black text-danger uppercase tracking-tighter">{event.event_type}</span>
                  <span className="text-xs text-gray-400 font-medium">{dayjs(event.created_at).format('DD MMM, hh:mm A')}</span>
                </div>
              </TableCell>

              <TableCell>
                <div className="flex flex-col max-w-[250px]">
                  <p className="text-sm font-semibold text-dark dark:text-white truncate">{event.actor_name || 'Anonymous'}</p>
                  <p className="text-xs text-gray-500 line-clamp-2 mt-1">{event.details}</p>
                </div>
              </TableCell>

              <TableCell>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ring-1 ring-inset ${getRiskBadge(event.risk_level)}`}>
                  {event.risk_level}
                </span>
              </TableCell>

              <TableCell>
                <div className="flex flex-col">
                  <p className="text-sm font-bold text-dark dark:text-white font-mono">{event.ip_address}</p>
                  <p className="text-[10px] text-gray-400 truncate max-w-[150px]">{event.user_agent}</p>
                </div>
              </TableCell>

              <TableCell>
                {event.resolved ? (
                  <div className="flex items-center gap-2 text-success">
                    <span className="w-2 h-2 rounded-full bg-success"></span>
                    <span className="text-xs font-bold uppercase italic">Resolved</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-warning animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-warning"></span>
                    <span className="text-xs font-bold uppercase italic">Open Issue</span>
                  </div>
                )}
              </TableCell>

              <TableCell className="text-right">
                {!event.resolved && (
                  <button
                    onClick={() => handleResolveClick(event.event_id)}
                    className="text-xs font-black text-primary hover:underline uppercase bg-primary/5 px-3 py-1.5 rounded-lg transition"
                  >
                    Resolve
                  </button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ConfirmationModal
        open={showConfirmResolve}
        title="Resolve Security Event"
        message="Mark this security event as resolved? This will archive it from active alerts."
        type="warning"
        confirmText="Confirm Resolve"
        onConfirm={confirmResolve}
        onCancel={() => {
          setShowConfirmResolve(false);
          setEventToResolve(null);
        }}
        loading={actionLoading}
      />
    </div>
  );
};

export default SecurityEventTable;
