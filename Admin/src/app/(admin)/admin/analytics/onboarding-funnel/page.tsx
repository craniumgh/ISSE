'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import { userService, OnboardingFunnelStatistics } from '@/services/api/user.service';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/components/Auth/PermissionGate';

export default function OnboardingFunnelPage() {
  const router = useRouter();
  const { showError } = useToast();
  const [stats, setStats] = useState<OnboardingFunnelStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStage, setSelectedStage] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      const response = await userService.getUsersFunnel();
      if (response.success && response.data) {
        setStats(response.data);
      } else {
        showError(response.message || 'Failed to fetch funnel statistics');
      }
    } catch (err: any) {
      showError(err.message || 'An error occurred while fetching funnel statistics');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
    }
  };

  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', checkScroll);
      window.addEventListener('resize', checkScroll);
      checkScroll();
      return () => {
        scrollContainer.removeEventListener('scroll', checkScroll);
        window.removeEventListener('resize', checkScroll);
      };
    }
  }, [stats]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    // Auto-scroll to selected stage
    if (scrollRef.current) {
      const buttons = scrollRef.current.querySelectorAll('button');
      const activeButton = buttons[selectedStage];
      if (activeButton) {
        activeButton.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center'
        });
      }
    }
  }, [selectedStage]);

  const funnelItems = [
    { id: 'all', label: 'All Registered', value: stats?.total_users || 0, color: 'primary', icon: '👥', stageParam: 'all', desc: 'Total users who have created an account on Dhol.' },
    { id: 'profile', label: 'Profile Done', value: stats?.profile_completed || 0, color: 'blue', icon: '👤', stageParam: 'reached_profile', desc: 'Users who have successfully completed their basic profile information.' },
    { id: 'photos', label: 'Photos (1+)', value: stats?.photos_uploaded || 0, color: 'indigo', icon: '📸', stageParam: 'reached_photos', desc: 'Users who have uploaded at least 1 profile photo for visibility.' },
    { id: 'prefs', label: 'Preferences', value: stats?.preferences_completed || 0, color: 'purple', icon: '⚙️', stageParam: 'reached_preferences', desc: 'Users who have defined their partner preferences.' },
    { id: 'kundli', label: 'Kundli Sync', value: stats?.kundli_completed || 0, color: 'emerald', icon: '🕉️', stageParam: 'reached_kundli', desc: 'Users who have synchronized their Kundli/Birth details.' },
    { id: 'mcq', label: 'MCQ Done', value: stats?.mcq_completed || 0, color: 'teal', icon: '📝', stageParam: 'reached_mcq', desc: 'Users who have completed the personality MCQ assessment.' },
    { id: 'aadhaar', label: 'Aadhaar Verified', value: stats?.aadhaar_verified || 0, color: 'yellow', icon: '🇮🇳', stageParam: 'reached_aadhaar', desc: 'Users who have successfully verified their Aadhaar card.' },
    { id: 'selfie', label: 'Selfie Done', value: stats?.selfie_verified || 0, color: 'green', icon: '🤳', stageParam: 'reached_selfie', desc: 'Users who have completed the real-time selfie verification.' },
    { id: 'approved', label: 'Fully Approved', value: stats?.fully_approved || 0, color: 'rose', icon: '✅', stageParam: 'reached_fully_approved', desc: 'Users who have cleared all checks and are live on the platform.' },
  ];

  const currentItem = funnelItems[selectedStage];
  const prevItem = selectedStage > 0 ? funnelItems[selectedStage - 1] : null;

  const conversionRate = prevItem && prevItem.value > 0 
    ? Math.round((currentItem.value / prevItem.value) * 100) 
    : 100;

  const dropOffRate = 100 - conversionRate;

  return (
    <PermissionGate permission="view_dashboard">
      <Breadcrumb pageName="🧬 Onboarding Funnel Analysis" />

      {/* Hero Section */}
      <div className="mb-8 rounded-[10px] bg-white p-6 shadow-1 dark:bg-gray-dark border border-stroke dark:border-dark-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-dark dark:text-white">Active Conversion Path</h2>
            <p className="text-sm text-dark-5 dark:text-dark-6">Slide through stages to analyze user journey and drop-off points.</p>
          </div>
          <div className="flex items-center gap-2 bg-gray-2 dark:bg-dark-2 px-3 py-1.5 rounded-full">
            <span className="h-2.5 w-2.5 rounded-full bg-green animate-pulse"></span>
            <span className="text-xs font-bold text-dark-4 dark:text-dark-6 uppercase tracking-wider">Live Monitoring</span>
          </div>
        </div>

        {/* Horizontal Pill Navigation - Scrollable with Arrows */}
        <div className="mt-6 relative group">
          {/* Navigation Arrows */}
          <div className={`absolute left-0 top-1/2 -translate-y-1/2 z-30 transition-all duration-300 ${canScrollLeft ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
            <button 
              onClick={() => scroll('left')}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-dark-2 shadow-card border border-stroke dark:border-dark-3 text-dark hover:text-primary transition-all active:scale-90"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 20 20"><path d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" /></svg>
            </button>
          </div>
          
          <div className={`absolute right-0 top-1/2 -translate-y-1/2 z-30 transition-all duration-300 ${canScrollRight ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
            <button 
              onClick={() => scroll('right')}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-dark-2 shadow-card border border-stroke dark:border-dark-3 text-dark hover:text-primary transition-all active:scale-90"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 20 20"><path d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" /></svg>
            </button>
          </div>

          <div 
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto py-4 px-2 -mx-2 mb-1 scrollbar-hide no-scrollbar relative z-10"
            style={{ msOverflowStyle: 'none', scrollbarWidth: 'none' }}
          >
            {funnelItems.map((item, index) => (
              <button
                key={item.id}
                onClick={() => setSelectedStage(index)}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-5 py-3 transition-all duration-300 border ${
                  selectedStage === index
                    ? 'bg-primary border-primary text-white shadow-lg shadow-primary/25 scale-[1.03] -translate-y-1'
                    : 'bg-white border-gray-200 text-dark-4 hover:border-primary/30 dark:bg-dark-2 dark:border-dark-3 dark:text-dark-6'
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                <span className="text-sm font-bold whitespace-nowrap">{item.label}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  selectedStage === index ? 'bg-white/20' : 'bg-gray-100 dark:bg-white/10'
                }`}>
                  {item.value.toLocaleString()}
                </span>
              </button>
            ))}
          </div>
          
          {/* Scroll Indicators/Fading edges */}
          <div className={`absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-white dark:from-gray-dark to-transparent z-20 pointer-events-none transition-opacity duration-300 ${canScrollRight ? 'opacity-100' : 'opacity-0'}`} />
          <div className={`absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-white dark:from-gray-dark to-transparent z-20 pointer-events-none transition-opacity duration-300 ${canScrollLeft ? 'opacity-100' : 'opacity-0'}`} />
        </div>
      </div>

      {/* Stage Detail Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fadeIn">
        {/* Left: Main Stats */}
        <div className="lg:col-span-8 space-y-8">
          <div className="rounded-[20px] bg-white p-8 shadow-card dark:bg-gray-dark border border-stroke dark:border-dark-3 relative overflow-hidden">
            {/* Background Decoration */}
            <div className={`absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-5 blur-3xl bg-${currentItem.color}`} />
            
            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-6">
                <div className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-${currentItem.color}/10 text-3xl`}>
                  {currentItem.icon}
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-dark dark:text-white uppercase tracking-tight">Step {selectedStage + 1}: {currentItem.label}</h3>
                  <p className="text-dark-5 dark:text-dark-6 max-w-md">{currentItem.desc}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mt-10">
                <div>
                  <span className="text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-widest block mb-2">Reached Stage</span>
                  <div className="flex items-end gap-2">
                    <span className="text-5xl font-black text-dark dark:text-white">{currentItem.value.toLocaleString()}</span>
                    <span className="text-sm text-dark-5 mb-1.5">Users</span>
                  </div>
                </div>
                
                {selectedStage > 0 && (
                  <>
                    <div className="sm:border-l sm:border-stroke dark:sm:border-dark-3 sm:pl-8">
                      <span className="text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-widest block mb-2">Step Conversion</span>
                      <div className="flex items-end gap-2">
                        <span className="text-5xl font-black text-green">{conversionRate}%</span>
                      </div>
                    </div>

                    <div className="sm:border-l sm:border-stroke dark:sm:border-dark-3 sm:pl-8">
                      <span className="text-xs font-bold text-dark-5 dark:text-dark-6 uppercase tracking-widest block mb-2">Stage Drop-off</span>
                      <div className="flex items-end gap-2">
                        <span className="text-5xl font-black text-red">{dropOffRate}%</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="mt-12 flex flex-col sm:flex-row items-center gap-4">
                <button 
                  onClick={() => router.push(`/admin/users?stage=${currentItem.stageParam}`)}
                  className="w-full sm:w-auto rounded-full bg-primary px-10 py-4 text-center font-bold text-white hover:bg-opacity-90 shadow-lg shadow-primary/20 transition-all active:scale-95"
                >
                  View These {currentItem.value.toLocaleString()} Users
                </button>
                <button 
                  onClick={() => router.push('/admin/users')}
                  className="w-full sm:w-auto rounded-full border border-stroke bg-transparent px-10 py-4 font-bold text-dark hover:bg-gray-2 dark:border-dark-3 dark:text-white dark:hover:bg-dark-2 transition-all"
                >
                  Back to User Management
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-[15px] border border-stroke bg-white p-6 dark:border-dark-3 dark:bg-gray-dark shadow-1">
             <h4 className="font-bold text-dark dark:text-white mb-2 italic text-sm">💡 Guru's Insight</h4>
             <p className="text-xs text-dark-5 dark:text-dark-6 leading-relaxed">
               {dropOffRate > 30 
                 ? `Warning: Excessive drop-off detected at ${currentItem.label}. This usually indicates high friction or technical bugs in this onboarding step. Recommend auditing the mobile app UI for this stage.`
                 : conversionRate > 80
                   ? `Excellent conversion flow for ${currentItem.label}. Users are finding this step intuitive and fast.`
                   : `Steady progression at ${currentItem.label}. Monitor if this trend improves after any UI updates.`
               }
             </p>
          </div>
        </div>

        {/* Right: Waterfall Visual */}
        <div className="lg:col-span-4">
          <div className="rounded-[20px] bg-dark p-8 shadow-card dark:bg-dark-2 h-full">
            <h3 className="text-white font-bold mb-8 text-center text-lg">Funnel Waterfall</h3>
            <div className="space-y-4">
              {funnelItems.map((item, idx) => {
                const percentage = stats ? (item.value / (stats.total_users || 1)) * 100 : 0;
                return (
                  <div key={item.id} className="group cursor-pointer" onClick={() => setSelectedStage(idx)}>
                    <div className="flex justify-between items-center text-xs mb-1.5">
                      <span className={`font-bold ${selectedStage === idx ? 'text-primary' : 'text-dark-6'}`}>
                        {idx + 1}. {item.label}
                      </span>
                      <span className="text-dark-5">{Math.round(percentage)}%</span>
                    </div>
                    <div className="h-5 w-full bg-white/5 rounded-full overflow-hidden border border-white/5 group-hover:border-primary/30 transition-all">
                      <div 
                        className={`h-full transition-all duration-1000 ease-out ${selectedStage === idx ? 'bg-primary' : 'bg-primary/40'}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div className="mt-12 text-center">
              <p className="text-dark-5 text-xs">Based on {stats?.total_users || 0} Registrations</p>
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn { animation: fadeIn 0.4s ease-out forwards; }
      `}</style>
    </PermissionGate>
  );
}
