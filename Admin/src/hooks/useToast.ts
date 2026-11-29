'use client';

import { useState, useCallback } from 'react';
import { getErrorMessage } from '@/lib/utils/error-handler';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastState {
    open: boolean;
    message: string;
    type: ToastType;
}

interface UseToastReturn {
    toast: ToastState;
    showToast: (message: string, type?: ToastType) => void;
    showSuccess: (message: string) => void;
    showError: (error: any) => void;
    showInfo: (message: string) => void;
    showWarning: (message: string) => void;
    hideToast: () => void;
}

export function useToast(): UseToastReturn {
    const [toast, setToast] = useState<ToastState>({
        open: false,
        message: '',
        type: 'info',
    });

    const showToast = useCallback((message: string, type: ToastType = 'info') => {
        setToast({
            open: true,
            message,
            type,
        });
    }, []);

    const showSuccess = useCallback((message: string) => {
        showToast(message, 'success');
    }, [showToast]);

    const showError = useCallback((error: any) => {
        const message = getErrorMessage(error);
        showToast(message, 'error');
    }, [showToast]);

    const showInfo = useCallback((message: string) => {
        showToast(message, 'info');
    }, [showToast]);

    const showWarning = useCallback((message: string) => {
        showToast(message, 'warning');
    }, [showToast]);

    const hideToast = useCallback(() => {
        setToast(prev => ({ ...prev, open: false }));
    }, []);

    return {
        toast,
        showToast,
        showSuccess,
        showError,
        showInfo,
        showWarning,
        hideToast,
    };
}
