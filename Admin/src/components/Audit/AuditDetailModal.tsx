/**
 * @file AuditDetailModal.tsx
 * @description Modal for viewing detailed audit log entry including JSON diff.
 */

import React from 'react';
import { BaseModal } from '../ui/BaseModal';
import { AuditLog } from '@/types/audit';
import dayjs from 'dayjs';

interface AuditDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  log: AuditLog | null;
}

const AuditDetailModal: React.FC<AuditDetailModalProps> = ({ isOpen, onClose, log }) => {
  if (!log) return null;

  const renderJson = (title: string, data: any) => {
    if (!data) return null;
    return (
      <div className="mt-4">
        <h4 className="text-sm font-semibold text-dark dark:text-white mb-2">{title}</h4>
        <pre className="bg-gray-100 dark:bg-dark-3 p-4 rounded-lg overflow-x-auto text-xs font-mono text-gray-800 dark:text-gray-200">
          {JSON.stringify(data, null, 2)}
        </pre>
      </div>
    );
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Audit Log Detail"
      containerClassName="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Basic Info Grid */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Action Type</label>
            <p className="text-sm font-semibold text-dark dark:text-white">{log.action_type}</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Date & Time</label>
            <p className="text-sm text-dark dark:text-white">{dayjs(log.created_at).format('DD MMM YYYY, hh:mm:ss A')}</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Actor</label>
            <p className="text-sm text-dark dark:text-white">{log.actor_name} ({log.actor_role})</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Category</label>
            <p className="text-sm text-dark dark:text-white capitalize">{log.action_category.replace('_', ' ')}</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Target</label>
            <p className="text-sm text-dark dark:text-white">
              {log.target_entity} {log.target_id ? `(${log.target_id})` : ''} - {log.target_name || 'N/A'}
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">IP Address</label>
            <p className="text-sm text-dark dark:text-white">{log.ip_address || 'N/A'}</p>
          </div>
        </div>

        {/* Status Badge */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">Status:</label>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            log.status === 'success' ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
          }`}>
            {log.status.toUpperCase()}
          </span>
        </div>

        {/* Description */}
        {log.description && (
          <div>
            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">Description</label>
            <p className="text-sm text-dark dark:text-white mt-1 bg-gray-50 dark:bg-dark-2 p-3 rounded border border-stroke dark:border-dark-3">
              {log.description}
            </p>
          </div>
        )}

        {/* Values Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col">
            {renderJson('Previous Value (Old)', log.old_value)}
          </div>
          <div className="flex flex-col">
            {renderJson('New Value', log.new_value)}
          </div>
        </div>

        {/* Metadata */}
        {log.metadata && renderJson('Metadata', log.metadata)}

        {/* Error Message */}
        {log.error_message && (
          <div className="mt-4 p-3 bg-danger/5 border border-danger/20 rounded">
            <h4 className="text-sm font-semibold text-danger mb-1">Error Message</h4>
            <p className="text-xs text-danger font-mono whitespace-pre-wrap">{log.error_message}</p>
          </div>
        )}
      </div>

      <div className="mt-8 flex justify-end">
        <button
          onClick={onClose}
          className="rounded-lg bg-primary px-6 py-2 text-sm font-medium text-white transition hover:bg-opacity-90"
        >
          Close
        </button>
      </div>
    </BaseModal>
  );
};

export default AuditDetailModal;
