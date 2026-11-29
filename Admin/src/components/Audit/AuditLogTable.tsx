/**
 * @file AuditLogTable.tsx
 * @description Table component for displaying audit logs. Reports action, date,
 *              actor, target, status, and detail button.
 */

import React, { useState } from 'react';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { AuditLog } from '@/types/audit';
import dayjs from 'dayjs';
import AuditDetailModal from './AuditDetailModal';

interface AuditLogTableProps {
  logs: AuditLog[];
  isLoading: boolean;
}

const AuditLogTable: React.FC<AuditLogTableProps> = ({ logs, isLoading }) => {
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpenModal = (log: AuditLog) => {
    setSelectedLog(log);
    setIsModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-48">
        <p className="text-gray-500 animate-pulse font-medium">Loading audit logs...</p>
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 border border-stroke dark:border-dark-3 rounded-[10px] bg-white dark:bg-gray-dark">
        <p className="text-gray-500 font-medium">No audit logs found for the selected filters.</p>
      </div>
    );
  }

  return (
    <div className="rounded-[10px] border border-stroke bg-white p-4 shadow-1 dark:border-dark-3 dark:bg-gray-dark dark:shadow-card sm:p-7.5 overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="border-none bg-[#F7F9FC] dark:bg-dark-2 [&>th]:py-4 [&>th]:text-base [&>th]:text-dark [&>th]:dark:text-white">
            <TableHead className="min-w-[150px]">Date & Time</TableHead>
            <TableHead className="min-w-[150px]">Action</TableHead>
            <TableHead className="min-w-[120px]">Actor</TableHead>
            <TableHead className="min-w-[150px]">Target</TableHead>
            <TableHead className="min-w-[100px]">Status</TableHead>
            <TableHead className="text-right">Detail</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {logs.map((log) => (
            <TableRow key={log.audit_id} className="border-[#eee] dark:border-dark-3 hover:bg-gray-50 dark:hover:bg-dark-3 transition-all duration-200">
              <TableCell>
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-semibold text-dark dark:text-white">
                    {dayjs(log.created_at).format('DD MMM YYYY')}
                  </p>
                  <p className="text-xs text-gray-500 font-medium">
                    {dayjs(log.created_at).format('hh:mm:ss A')}
                  </p>
                </div>
              </TableCell>

              <TableCell>
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-bold text-primary">{log.action_type}</span>
                  <span className="text-[10px] uppercase font-bold text-gray-400 tracking-tight">
                    {log.action_category.replace('_', ' ')}
                  </span>
                </div>
              </TableCell>

              <TableCell>
                <div className="flex flex-col">
                  <p className="text-sm font-semibold text-dark dark:text-white">{log.actor_name}</p>
                  <p className="text-xs text-gray-400 font-medium capitalize">{log.actor_role}</p>
                </div>
              </TableCell>

              <TableCell>
                <div className="flex flex-col max-w-[200px]">
                  {log.target_name ? (
                    <>
                      <p className="text-sm font-semibold text-dark dark:text-white truncate">{log.target_name}</p>
                      <p className="text-xs text-gray-400 truncate">{log.target_entity} ({log.target_id})</p>
                    </>
                  ) : log.target_entity ? (
                    <p className="text-sm font-medium text-dark dark:text-white">{log.target_entity} {log.target_id ? `(${log.target_id})` : ''}</p>
                  ) : (
                    <p className="text-sm italic text-gray-400 font-medium">System / Admin Action</p>
                  )}
                </div>
              </TableCell>

              <TableCell>
                <div className={`inline-flex items-center px-2.5 py-1.5 rounded-full text-[10px] font-black tracking-wider uppercase ring-1 ring-inset ${
                  log.status === 'success' 
                    ? 'bg-success/10 text-success ring-success/30' 
                    : 'bg-danger/10 text-danger ring-danger/30'
                }`}>
                  {log.status === 'success' ? (
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
                      Success
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-danger"></span>
                      Failure
                    </span>
                  )}
                </div>
              </TableCell>

              <TableCell className="text-right">
                <button
                  onClick={() => handleOpenModal(log)}
                  className="rounded bg-primary bg-opacity-10 px-3 py-1 text-xs font-bold text-primary hover:bg-opacity-20 transition border border-primary/20"
                >
                  View Detail
                </button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <AuditDetailModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        log={selectedLog}
      />
    </div>
  );
};

export default AuditLogTable;
