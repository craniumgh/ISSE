import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { 
  IoClose, 
  IoChevronBack, 
  IoChevronForward, 
  IoDownloadOutline,
  IoExpandOutline,
  IoContractOutline,
  IoInformationCircleOutline,
  IoCheckmarkCircle,
  IoCloseCircle,
  IoTimeOutline,
  IoCloudUploadOutline,
  IoBrowsersOutline,
  IoShieldCheckmarkOutline
} from 'react-icons/io5';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface PhotoMetadata {
  photo_id: number;
  photo_url: string;
  is_primary: number;
  display_order: number;
  created_at?: string;
  file_size?: string;
  dimensions?: string;
  status?: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string;
  uploaded_by?: string;
  ip_address?: string;
  device_info?: string;
}

interface ProfessionalImageSliderProps {
  isOpen: boolean;
  onClose: () => void;
  photos: PhotoMetadata[];
  initialIndex?: number;
  userName?: string;
  onApprove?: (photoId: number) => void;
  onReject?: (photoId: number, reason: string) => void;
}

export default function ProfessionalImageSlider({
  isOpen,
  onClose,
  photos,
  initialIndex = 0,
  userName = 'User',
  onApprove,
  onReject,
}: ProfessionalImageSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showDetails, setShowDetails] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  // Minimum swipe distance in pixels
  const minSwipeDistance = 50;

  useEffect(() => {
    setMounted(true);
    if (isOpen) {
      setCurrentIndex(initialIndex);
      document.body.style.overflow = 'hidden';
      
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'ArrowLeft') handlePrevious();
        if (e.key === 'ArrowRight') handleNext();
        if (e.key === 'Escape') onClose();
      };
      
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = 'unset';
      };
    }
  }, [isOpen, initialIndex, onClose]);

  const handlePrevious = useCallback((e?: React.MouseEvent | React.TouchEvent) => {
    e?.stopPropagation();
    setIsLoading(true);
    setCurrentIndex((prev) => (prev === 0 ? photos.length - 1 : prev - 1));
  }, [photos.length]);

  const handleNext = useCallback((e?: React.MouseEvent | React.TouchEvent) => {
    e?.stopPropagation();
    setIsLoading(true);
    setCurrentIndex((prev) => (prev === photos.length - 1 ? 0 : prev + 1));
  }, [photos.length]);

  if (!mounted || !isOpen || photos.length === 0) return null;

  const currentPhoto = photos[currentIndex];

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (isLeftSwipe) {
      handleNext();
    } else if (isRightSwipe) {
      handlePrevious();
    }
  };

  const toggleZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsZoomed(!isZoomed);
  };

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = currentPhoto.photo_url;
    link.download = `user_photo_${currentPhoto.photo_id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'N/A';
    try {
      return new Date(dateStr).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return createPortal(
    <div 
      className="fixed inset-0 z-[99999999] flex items-center justify-center bg-black/95 backdrop-blur-sm transition-all duration-300"
      onClick={onClose}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {/* Dynamic Background Blur */}
      <div className="absolute inset-0 z-0 opacity-30 overflow-hidden pointer-events-none">
        <Image
          src={currentPhoto.photo_url}
          alt="background-blur"
          fill
          className="object-cover blur-3xl scale-110"
          unoptimized
        />
      </div>

      {/* Top Header Controls - Professional Glassmorphism */}
      <div className="absolute top-0 left-0 right-0 z-[60] flex items-center justify-between p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2.5 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-all duration-200 border border-white/10"
          >
            <IoClose size={26} />
          </button>
          <div className="text-white">
            <div className="flex items-center gap-2">
               <h3 className="text-lg font-semibold tracking-wide">{userName}</h3>
               {currentPhoto.is_primary === 1 && (
                 <span className="bg-primary/20 text-primary text-[10px] px-1.5 py-0.5 rounded border border-primary/30 font-bold uppercase tracking-wider">
                   Primary
                 </span>
               )}
            </div>
            <p className="text-xs text-white/90 font-medium mt-0.5">
              Photo {currentIndex + 1} of {photos.length} • ID: #{currentPhoto.photo_id}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={(e) => { e.stopPropagation(); setShowDetails(!showDetails); }}
            className={cn(
              "p-2.5 rounded-full transition-all duration-200 border border-white/10",
              showDetails ? "bg-primary text-white" : "text-white/90 hover:text-white hover:bg-white/15"
            )}
            title="Photo Details"
          >
            <IoInformationCircleOutline size={22} />
          </button>
          <button
            onClick={handleDownload}
            className="p-2.5 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-all duration-200 border border-white/10"
            title="Download"
          >
            <IoDownloadOutline size={22} />
          </button>
          <button
            onClick={toggleZoom}
            className="p-2.5 text-white/90 hover:text-white hover:bg-white/15 rounded-full transition-all duration-200 border border-white/10"
            title={isZoomed ? "Actual Size" : "Full View"}
          >
            {isZoomed ? <IoContractOutline size={22} /> : <IoExpandOutline size={22} />}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden z-10">
        {/* Navigation Buttons */}
        {photos.length > 1 && (
          <>
            <button
              onClick={handlePrevious}
              className="absolute left-6 z-40 p-4 text-white/90 hover:text-white hover:bg-white/10 rounded-full transition-all group hidden md:flex items-center justify-center border border-white/5"
            >
              <IoChevronBack size={36} className="group-hover:-translate-x-1 transition-transform" />
            </button>
            <button
              onClick={handleNext}
              className="absolute right-6 z-40 p-4 text-white/90 hover:text-white hover:bg-white/10 rounded-full transition-all group hidden md:flex items-center justify-center border border-white/5"
            >
              <IoChevronForward size={36} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </>
        )}

        {/* Image Container */}
        <div 
          className={cn(
            "relative transition-all duration-500 ease-out w-full h-full",
            isZoomed ? "p-0 scale-105" : "p-4 md:p-12 lg:p-16"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center z-50">
              <div className="w-14 h-14 border-[3px] border-white/10 border-t-primary rounded-full animate-spin"></div>
            </div>
          )}
          <div className="relative w-full h-full drop-shadow-2xl">
            <Image
              src={currentPhoto.photo_url}
              alt={`Photo ${currentIndex + 1}`}
              fill
              className={cn(
                "object-contain transition-all duration-500",
                isLoading ? "opacity-0 scale-95" : "opacity-100 scale-100"
              )}
              onLoadingComplete={() => setIsLoading(false)}
              unoptimized
              priority
            />
          </div>
        </div>
      </div>      {/* Info Sidebar (Auditing Details) */}
      <div 
        className={cn(
          "absolute right-0 top-0 bottom-0 w-85 bg-black/90 backdrop-blur-2xl border-l border-white/10 z-[70] transition-transform duration-300 transform p-6 overflow-y-auto text-white shadow-2xl",
          showDetails ? "translate-x-0" : "translate-x-full"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-8">
          <h4 className="text-xl font-bold flex items-center gap-2">
            <IoInformationCircleOutline className="text-primary" />
            Audit Center
          </h4>
          <button 
            onClick={() => setShowDetails(false)}
            className="p-1 hover:bg-white/10 rounded-lg transition"
          >
            <IoClose size={24} />
          </button>
        </div>

        <div className="space-y-6">
          <DetailItem 
            icon={<IoShieldCheckmarkOutline size={18} />} 
            label="Status" 
            value={currentPhoto.status?.toUpperCase() ?? 'PENDING'} 
            valueColor={currentPhoto.status === 'approved' ? 'text-green-400' : currentPhoto.status === 'rejected' ? 'text-red-400' : 'text-yellow-400'}
          />
          {currentPhoto.rejection_reason && (
            <DetailItem 
              icon={<IoCloseCircle size={18} />} 
              label="Rejection Reason" 
              value={currentPhoto.rejection_reason} 
              valueColor="text-red-300"
            />
          )}
          <DetailItem 
            icon={<IoBrowsersOutline size={18} />} 
            label="IP Address" 
            value={currentPhoto.ip_address ?? '122.161.48.152 (Sample)'} 
          />
          <DetailItem 
            icon={<IoShieldCheckmarkOutline size={18} />} 
            label="Photo ID" 
            value={`#${currentPhoto.photo_id}`} 
          />
        </div>

        {/* Action Buttons in Sidebar */}
        <div className="mt-10 pt-8 border-t border-white/10 space-y-3">
          <button 
            onClick={() => onApprove?.(currentPhoto.photo_id)}
            className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-xl transition shadow-lg"
          >
            <IoCheckmarkCircle size={20} />
            Approve Photo
          </button>
          <button 
            onClick={() => onReject?.(currentPhoto.photo_id, 'Rejected by Admin')}
            className="w-full flex items-center justify-center gap-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/30 font-bold py-3 rounded-xl transition"
          >
            <IoCloseCircle size={20} />
            Reject Photo
          </button>
        </div>
      </div>

      {/* Thumbnails Strip */}
      {!isZoomed && !showDetails && photos.length > 1 && (
        <div 
          className="absolute bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-3 p-2.5 bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 z-40 transition-all shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {photos.map((photo, idx) => (
            <button
              key={photo.photo_id}
              onClick={() => {
                setIsLoading(true);
                setCurrentIndex(idx);
              }}
              className={cn(
                "relative w-14 h-14 rounded-xl overflow-hidden border-2 transition-all duration-300",
                currentIndex === idx 
                  ? "border-primary scale-110 shadow-[0_0_15px_rgba(var(--color-primary),0.5)]" 
                  : "border-transparent opacity-40 hover:opacity-100 hover:scale-105"
              )}
            >
              <Image 
                src={photo.photo_url} 
                alt="thumb" 
                fill 
                className="object-cover"
                unoptimized
              />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}

function DetailItem({ icon, label, value, valueColor = "text-white" }: { icon: React.ReactNode, label: string, value: string, valueColor?: string }) {
  return (
    <div className="flex flex-col gap-1.5 group">
      <div className="flex items-center gap-2 text-white/90 group-hover:text-primary transition-colors">
        {icon}
        <span className="text-xs font-bold uppercase tracking-widest">{label}</span>
      </div>
      <p className={cn("text-sm font-medium pl-6", valueColor)}>{value}</p>
    </div>
  );
}
