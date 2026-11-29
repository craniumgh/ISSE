import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HiX, HiOutlineSparkles, HiOutlineDocumentText, HiOutlineClock, HiOutlineCalendar, HiOutlineUserCircle, HiOutlineCheckCircle, HiOutlineArrowRight } from "react-icons/hi";
import { Link } from "react-router-dom";

const ResearchDetailModal = ({ research, isOpen, onClose }) => {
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

    if (!research) return null;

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
                        className="relative w-full max-w-3xl bg-white rounded-3xl md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col z-10 my-auto border border-slate-100"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header Banner with Contextual Image */}
                        <div className="relative min-h-[160px] p-6 sm:p-8 bg-gradient-to-br from-primary via-slate-900 to-primary text-white overflow-hidden">
                            {research.image && (
                                <img
                                    src={research.image}
                                    alt={research.title}
                                    className="absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-overlay pointer-events-none"
                                />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/80 to-transparent" />

                            <button
                                onClick={onClose}
                                className="absolute top-4 right-4 p-2.5 rounded-2xl bg-white/15 hover:bg-white/30 text-white transition-colors z-20 cursor-pointer"
                                aria-label="Close modal"
                            >
                                <HiX className="text-2xl" />
                            </button>

                            <div className="relative z-10">
                                <div className="flex flex-wrap items-center gap-2 mb-3">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/20 px-3 py-1 rounded-full border border-accent/30 inline-block backdrop-blur-sm">
                                        {research.category}
                                    </span>
                                    {research.badge && (
                                        <span className="text-[10px] font-black uppercase tracking-widest text-white/90 bg-white/10 px-3 py-1 rounded-full backdrop-blur-sm">
                                            {research.badge}
                                        </span>
                                    )}
                                </div>

                                <h2 className="text-xl sm:text-2xl md:text-3xl font-black leading-tight mb-4">
                                    {research.title}
                                </h2>

                                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-300 font-medium">
                                    <span className="flex items-center gap-1.5">
                                        <HiOutlineUserCircle className="text-accent text-sm" /> {research.author}
                                    </span>
                                    <span>•</span>
                                    <span className="flex items-center gap-1.5">
                                        <HiOutlineCalendar className="text-accent text-sm" /> {research.date}
                                    </span>
                                    <span>•</span>
                                    <span className="flex items-center gap-1.5">
                                        <HiOutlineClock className="text-accent text-sm" /> {research.readTime}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Content Area */}
                        <div className="p-6 sm:p-8 space-y-6 overflow-y-auto max-h-[60vh]">
                            {/* Executive Summary */}
                            <div className="p-5 rounded-2xl bg-slate-50 border-l-4 border-accent text-slate-700 font-medium text-sm sm:text-base leading-relaxed">
                                <span className="text-[10px] font-black uppercase tracking-widest text-accent block mb-1">
                                    Executive Summary
                                </span>
                                {research.summary}
                            </div>

                            {/* Key Empirical Findings */}
                            {research.keyFindings && research.keyFindings.length > 0 && (
                                <div className="space-y-3">
                                    <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
                                        <HiOutlineSparkles className="text-accent" /> Key Empirical Findings & Insights
                                    </h3>
                                    <div className="grid grid-cols-1 gap-2.5">
                                        {research.keyFindings.map((finding, idx) => (
                                            <div key={idx} className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3">
                                                <HiOutlineCheckCircle className="text-accent text-lg shrink-0 mt-0.5" />
                                                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">{finding}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Detailed Sections */}
                            {research.sections && research.sections.map((sec, idx) => (
                                <div key={idx} className="space-y-2 pt-2 border-t border-slate-100">
                                    <h4 className="text-sm font-black text-primary uppercase tracking-tight flex items-center gap-2">
                                        <HiOutlineDocumentText className="text-accent" /> {sec.heading}
                                    </h4>
                                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
                                        {sec.content}
                                    </p>
                                </div>
                            ))}
                        </div>

                        {/* Footer Controls */}
                        <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-[11px] text-slate-400 font-semibold">
                                Published by ISSE Research & Policy Unit
                            </span>
                            <div className="flex items-center gap-3">
                                <Link
                                    to="/contact-us"
                                    onClick={onClose}
                                    className="px-5 py-2.5 rounded-xl bg-primary text-white font-bold text-xs uppercase tracking-wider hover:bg-primary/90 transition-colors inline-flex items-center gap-2 shadow-sm"
                                >
                                    <span>Collaborate on this Research</span>
                                    <HiOutlineArrowRight />
                                </Link>
                                <button
                                    onClick={onClose}
                                    className="px-5 py-2.5 rounded-xl bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider hover:bg-slate-300 transition-colors cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};

export default ResearchDetailModal;
