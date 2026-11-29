import React, { useState, useEffect } from 'react';
import { User, userService } from '@/services/api/user.service';
import Image from 'next/image';

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectUser: (userId: number) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({ isOpen, onClose, onSelectUser }) => {
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      if (search.length >= 2) {
        handleSearch();
      } else {
        setUsers([]);
      }
    }, 500);

    return () => clearTimeout(delayDebounce);
  }, [search]);

  const handleSearch = async () => {
    try {
      setLoading(true);
      // 'approved' is the primary active status in this system
      const response = await userService.getUsers({ 
        search, 
        account_status: 'approved',
        limit: 15 
      });
      if (response.success) {
        setUsers(response.data || []);
      }
    } catch (error) {
      console.error('Search failed:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-dark w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-stroke dark:border-dark-3 animate-fade-in-up">
        {/* Header */}
        <div className="p-4 border-b border-stroke dark:border-dark-3 flex justify-between items-center">
          <h2 className="text-lg font-bold text-dark dark:text-white">Start New Chat</h2>
          <button onClick={onClose} className="text-dark-4 hover:text-dark transition">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="p-4">
          <div className="relative">
            <input
              type="text"
              autoFocus
              placeholder="Search user by name, email or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-gray-2 dark:bg-dark-2 border border-stroke dark:border-dark-3 rounded-xl py-2.5 px-4 pr-10 text-sm outline-none focus:ring-2 focus:ring-primary/20 transition"
            />
            {loading ? (
              <div className="absolute right-3 top-2.5 h-5 w-5 animate-spin rounded-full border-2 border-solid border-primary border-r-transparent"></div>
            ) : (
              <svg className="absolute right-3 top-2.5 h-5 w-5 text-dark-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="max-h-[300px] overflow-y-auto custom-scrollbar border-t border-stroke dark:border-dark-3">
          {loading && users.length === 0 ? (
            <div className="p-8 text-center text-dark-4 text-sm flex flex-col items-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-solid border-primary border-r-transparent"></div>
                Searching...
            </div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center text-dark-4 text-sm">
              {search.length < 2 ? 'Enter at least 2 characters to search' : 'No users found'}
            </div>
          ) : (
            users.map((user) => (
              <div
                key={user.user_id}
                onClick={() => onSelectUser(user.user_id)}
                className="flex items-center gap-3 p-3 hover:bg-gray-2 dark:hover:bg-dark-2 cursor-pointer transition border-b border-stroke/50 dark:border-dark-3/50"
              >
                  <div className="h-10 w-10 flex-shrink-0 rounded-full overflow-hidden bg-gray-2 dark:bg-dark-2 flex items-center justify-center border border-stroke dark:border-dark-3 relative">
                    {user.photos && user.photos.length > 0 ? (
                      <Image 
                        src={user.photos.find(p => p.is_primary === 1)?.photo_url || user.photos[0].photo_url} 
                        alt={user.full_name || 'User'} 
                        fill 
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <span className="text-lg font-bold text-primary">
                          {(user.full_name || user.profile?.full_name)?.[0] || user.email[0].toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-dark dark:text-white truncate">
                        {user.full_name || user.profile?.full_name || 'Dhol User'}
                    </h4>
                    <p className="text-[11px] text-dark-4 truncate">{user.email} • {user.mobile_number}</p>
                  </div>
                  <button className="px-3 py-1 bg-primary text-white text-[10px] font-bold rounded-lg uppercase tracking-wider">
                    Select
                  </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
