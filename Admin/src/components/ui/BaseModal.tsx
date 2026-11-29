'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  className?: string; // Additional classes for the modal container itself
  containerClassName?: string; // Additional classes for the modal content
  showCloseButton?: boolean;
}

export const BaseModal: React.FC<BaseModalProps> = ({
  isOpen,
  onClose,
  children,
  title,
  className = '',
  containerClassName = '',
  showCloseButton = true,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div className={`fixed inset-0 z-[999999] flex items-center justify-center p-4 ${className}`}>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />
      
      {/* Modal Content */}
      <div className={`relative z-10 w-full max-w-2xl transform overflow-hidden rounded-xl bg-white shadow-2xl transition-all dark:bg-gray-dark animate-zoomIn ${containerClassName}`}>
        {/* Modal Header */}
        {(title || showCloseButton) && (
          <div className={`flex items-center justify-between border-b border-stroke px-6 py-4 dark:border-strokedark ${title ? '' : 'absolute right-0 top-0 border-none bg-transparent'}`}>
            {title && (
              <h3 className="text-xl font-semibold text-black dark:text-white">
                {title}
              </h3>
            )}
            {showCloseButton && (
              <button
                onClick={onClose}
                className={`text-dark-4 hover:text-dark dark:text-dark-6 dark:hover:text-white transition-colors ${title ? '' : 'p-4'}`}
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        )}
        
        <div className={title ? 'p-6' : ''}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};
