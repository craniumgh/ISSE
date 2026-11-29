import React from 'react';
import dayjs from 'dayjs';

interface DateSeparatorProps {
  date: string;
}

export const DateSeparator: React.FC<DateSeparatorProps> = ({ date }) => {
  const formatDate = (dateString: string) => {
    const messageDate = dayjs(dateString);
    const today = dayjs().startOf('day');
    const yesterday = today.subtract(1, 'day').startOf('day');
    
    if (messageDate.isSame(today, 'day')) {
      return 'Today';
    } else if (messageDate.isSame(yesterday, 'day')) {
      return 'Yesterday';
    } else {
      return messageDate.format('MMMM D, YYYY');
    }
  };

  return (
    <div className="flex items-center justify-center my-4">
      <div className="bg-gray-2 dark:bg-dark-2 px-3 py-1 rounded-full">
        <span className="text-[11px] font-medium text-dark-4 dark:text-dark-6">
          {formatDate(date)}
        </span>
      </div>
    </div>
  );
};
