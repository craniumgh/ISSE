import { BaseModal } from './BaseModal';
import Image from 'next/image';

interface ImagePreviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    imageUrl: string | null;
    altText?: string;
}

export const ImagePreviewModal = ({ isOpen, onClose, imageUrl, altText = 'Image Preview' }: ImagePreviewModalProps) => {
    if (!imageUrl) return null;

    return (
        <BaseModal 
            isOpen={isOpen} 
            onClose={onClose} 
            showCloseButton={false} 
            className="bg-black/90"
            containerClassName="bg-transparent shadow-none max-w-[90vw] rounded-none overflow-visible"
        >
            <div
                className="relative max-h-[90vh] max-w-[90vw] overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    onClick={onClose}
                    className="absolute top-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 transition"
                >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
                <div className="relative h-[80vh] w-[90vw] md:h-[85vh] md:w-[80vw] lg:w-[60vw]">
                    <Image
                        src={imageUrl}
                        alt={altText}
                        fill
                        className="object-contain"
                        unoptimized
                    />
                </div>
            </div>
        </BaseModal>
    );
};

