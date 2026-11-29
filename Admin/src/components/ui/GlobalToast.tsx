'use client';

import { useEffect } from 'react';
import { useToast } from '@/hooks/useToast';
import { Toast } from './Toast';

export function GlobalToast() {
    const { toast, showError, hideToast, showToast } = useToast();

    useEffect(() => {
        const handleApiNotification = (event: Event) => {
            const customEvent = event as CustomEvent;
            if (customEvent.detail) {
                const { message, type } = customEvent.detail;
                if (type === 'error') {
                    showError(message);
                } else if (type === 'success') {
                    // Specific handler for success if needed, or generic showToast
                    showToast(message, 'success');
                } else {
                    showToast(message, type || 'info');
                }
            }
        };

        window.addEventListener('api-notification', handleApiNotification);

        return () => {
            window.removeEventListener('api-notification', handleApiNotification);
        };
    }, [showError, showToast]);

    return (
        <Toast
            open={toast.open}
            message={toast.message}
            type={toast.type}
            onClose={hideToast}
        />
    );
}
