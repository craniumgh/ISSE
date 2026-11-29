import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HiX, HiOutlineSparkles, HiOutlineLocationMarker, HiOutlineAcademicCap } from "react-icons/hi";

const StoryDetailModal = ({ story, isOpen, onClose }) => {
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [isOpen]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        if (isOpen) {
            window.addEventListener("keydown", handleKeyDown);
        }
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    if (!story) return null;

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 md:p-8 overflow-y-auto">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-primary/80 backdrop-blur-md"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ duration: 0.3 }}
                        className="relative w-full max-w-2xl bg-white rounded-3xl md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col z-10 my-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="relative h-48 sm:h-64 overflow-hidden bg-primary">
                            <img
                                src={story.image || "/mockup_3.jpg"}
                                alt={story.name}
                                className="w-full h-full object-cover opacity-60 mix-blend-overlay"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/60 to-transparent" />
                            <button
                                onClick={onClose}
                                className="absolute top-4 right-4 p-2.5 rounded-2xl bg-white/15 hover:bg-white/30 text-white transition-colors z-20"
                                aria-label="Close modal"
                            >
                                <HiX className="text-2xl" />
                            </button>

                            <div className="absolute bottom-6 left-6 right-6 text-white">
                                <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/20 px-3 py-1 rounded-full border border-accent/30 inline-block mb-2">
                                    {story.role}
                                </span>
                                <h2 className="text-2xl sm:text-3xl font-black">{story.name}</h2>
                                {story.location && (
                                    <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-1 font-semibold">
                                        <HiOutlineLocationMarker className="text-accent" /> {story.location}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="p-6 sm:p-8 space-y-6 overflow-y-auto max-h-[60vh]">
                            <div className="p-5 rounded-2xl bg-slate-50 border-l-4 border-accent italic text-slate-700 font-medium text-base leading-relaxed">
                                "{story.quote || story.highlight}"
                            </div>

                            <div className="space-y-4">
                                <h3 className="text-xs font-black uppercase tracking-widest text-accent flex items-center gap-2">
                                    <HiOutlineSparkles /> Full Experience & Journey
                                </h3>
                                <p className="text-slate-600 leading-relaxed font-medium text-sm sm:text-base">
                                    {story.fullStory || story.story || "Through ISSE's targeted skill modules and industry mentorship, participants develop demonstrable capabilities that directly align with global employment markets and enterprise building."}
                                </p>
                            </div>

                            {story.program && (
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-accent/20 text-accent flex items-center justify-center text-xl shrink-0">
                                        <HiOutlineAcademicCap />
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Completed Program</span>
                                        <span className="text-xs font-bold text-primary">{story.program}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-100 text-right">
                            <button
                                onClick={onClose}
                                className="px-6 py-2.5 rounded-xl bg-primary text-white font-bold text-xs uppercase tracking-wider hover:bg-primary/90 transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};

export default StoryDetailModal;
