'use client';

import React from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    totalItems?: number;
    itemsPerPage?: number;
    showInfo?: boolean;
}

export const Pagination: React.FC<PaginationProps> = ({
    currentPage,
    totalPages,
    onPageChange,
    totalItems,
    itemsPerPage,
    showInfo = true
}) => {
    if (totalPages <= 1) return null;

    const renderPageNumbers = () => {
        const pages = [];
        const maxVisiblePages = 5;

        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

        if (endPage - startPage < maxVisiblePages - 1) {
            startPage = Math.max(1, endPage - maxVisiblePages + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(
                <button
                    key={i}
                    onClick={() => onPageChange(i)}
                    className={`flex h-9 min-w-[36px] items-center justify-center rounded-md border border-stroke px-2 text-sm font-medium transition-all duration-200 ${currentPage === i
                            ? 'bg-primary border-primary text-white shadow-md transform scale-105'
                            : 'bg-white text-dark hover:bg-gray-2 hover:border-dark-4 dark:bg-dark-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3'
                        }`}
                >
                    {i}
                </button>
            );
        }
        return pages;
    };

    return (
        <div className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-stroke pt-5 dark:border-dark-3 sm:flex-row">
            {showInfo && totalItems !== undefined && (
                <p className="text-sm font-medium text-dark-4 dark:text-dark-6">
                    Showing <span className="text-dark dark:text-white">{itemsPerPage ? Math.min((currentPage - 1) * itemsPerPage + 1, totalItems) : (currentPage - 1) * 10 + 1}</span> to <span className="text-dark dark:text-white">{itemsPerPage ? Math.min(currentPage * itemsPerPage, totalItems) : Math.min(currentPage * 10, totalItems)}</span> of <span className="text-dark dark:text-white">{totalItems}</span> results
                </p>
            )}

            <div className="flex items-center gap-2">
                <button
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-stroke bg-white text-dark transition-all duration-200 hover:bg-gray-2 hover:border-dark-4 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-dark-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3"
                    aria-label="Previous page"
                >
                    <FiChevronLeft className="text-lg" />
                </button>

                <div className="flex items-center gap-2">
                    {renderPageNumbers()}
                </div>

                <button
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-stroke bg-white text-dark transition-all duration-200 hover:bg-gray-2 hover:border-dark-4 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-dark-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-3"
                    aria-label="Next page"
                >
                    <FiChevronRight className="text-lg" />
                </button>
            </div>
        </div>
    );
};
