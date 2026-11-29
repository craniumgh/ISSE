import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
    HiX,
    HiOutlineClock,
    HiOutlineBadgeCheck,
    HiOutlineAcademicCap,
    HiOutlineGlobeAlt,
    HiOutlineArrowRight,
    HiOutlineCheckCircle,
    HiOutlineBookOpen
} from "react-icons/hi";

const CourseDetailModal = ({ course, isOpen, onClose }) => {
    const navigate = useNavigate();

    // Prevent body scroll when modal is open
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

    // Handle ESC key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose();
        };
        if (isOpen) {
            window.addEventListener("keydown", handleKeyDown);
        }
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    if (!course) return null;

    const handleApply = () => {
        onClose();
        navigate(`/apply?course=${course.id}`);
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 md:p-8 overflow-y-auto">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="fixed inset-0 bg-primary/80 backdrop-blur-md"
                        onClick={onClose}
                    />

                    {/* Modal Content */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className="relative w-full max-w-3xl max-h-[90vh] bg-white rounded-3xl md:rounded-[40px] shadow-2xl overflow-hidden flex flex-col z-10 my-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header Header Banner */}
                        <div className="bg-primary text-white p-6 sm:p-8 md:p-10 relative overflow-hidden flex-shrink-0">
                            <div className="flex justify-between items-start gap-4 relative z-10">
                                <div className="space-y-2 max-w-xl">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/15 px-3 py-1 rounded-full border border-accent/30">
                                            {course.category}
                                        </span>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-300 bg-white/10 px-3 py-1 rounded-full">
                                            {course.level}
                                        </span>
                                    </div>
                                    <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight leading-tight">
                                        {course.title}
                                    </h2>
                                </div>
                                <button
                                    onClick={onClose}
                                    className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-colors flex-shrink-0"
                                    aria-label="Close modal"
                                >
                                    <HiX className="text-2xl" />
                                </button>
                            </div>

                            {/* Key Stats Bar */}
                            <div className="flex flex-wrap items-center gap-4 sm:gap-8 mt-6 pt-6 border-t border-white/10 text-xs text-slate-300 font-semibold relative z-10">
                                <div className="flex items-center gap-2">
                                    <HiOutlineClock className="text-accent text-lg" />
                                    <span>{course.duration}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <HiOutlineGlobeAlt className="text-accent text-lg" />
                                    <span>{course.format || "Online / Hybrid"}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <HiOutlineBadgeCheck className="text-accent text-lg" />
                                    <span>Verified Credential</span>
                                </div>
                            </div>

                            {/* Background Image & Glow */}
                            {course.image && (
                                <img
                                    src={course.image}
                                    alt={course.title}
                                    className="absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-overlay pointer-events-none"
                                />
                            )}
                            <div className="absolute top-0 right-0 w-64 h-64 bg-accent/15 rounded-full blur-3xl pointer-events-none" />
                        </div>

                        {/* Scrollable Body */}
                        <div className="p-6 sm:p-8 md:p-10 space-y-8 overflow-y-auto custom-scrollbar flex-1">
                            {/* Overview */}
                            <div>
                                <h3 className="text-xs font-black uppercase tracking-widest text-accent mb-3 flex items-center gap-2">
                                    <HiOutlineBookOpen className="text-base" /> Course Overview
                                </h3>
                                <p className="text-slate-600 leading-relaxed font-medium text-sm sm:text-base">
                                    {course.overview || course.description}
                                </p>
                            </div>

                            {/* Curriculum / Modules */}
                            {course.modules && course.modules.length > 0 && (
                                <div>
                                    <h3 className="text-xs font-black uppercase tracking-widest text-accent mb-4 flex items-center gap-2">
                                        <HiOutlineAcademicCap className="text-base" /> Curriculum & Syllabus Modules
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {course.modules.map((mod, idx) => (
                                            <div
                                                key={idx}
                                                className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-3.5 hover:border-accent/30 transition-colors"
                                            >
                                                <span className="text-[11px] font-black uppercase text-accent bg-white shadow-sm px-2.5 py-1 rounded-lg shrink-0">
                                                    {mod.week}
                                                </span>
                                                <span className="text-xs font-bold text-primary leading-snug">
                                                    {mod.topic}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Key Learning Outcomes */}
                            {course.outcomes && course.outcomes.length > 0 && (
                                <div>
                                    <h3 className="text-xs font-black uppercase tracking-widest text-accent mb-3">
                                        What You Will Achieve
                                    </h3>
                                    <div className="space-y-2.5">
                                        {course.outcomes.map((outcome, idx) => (
                                            <div key={idx} className="flex items-start gap-3 text-xs sm:text-sm font-semibold text-slate-700">
                                                <HiOutlineCheckCircle className="text-accent text-lg shrink-0 mt-0.5" />
                                                <span>{outcome}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Prerequisites & Certification */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                                <div>
                                    <span className="font-black text-primary uppercase tracking-wider block mb-1">Prerequisites</span>
                                    <p className="text-slate-500 font-medium">{course.prerequisites || "Open to all qualified applicants."}</p>
                                </div>
                                <div>
                                    <span className="font-black text-primary uppercase tracking-wider block mb-1">Certification Awarded</span>
                                    <p className="text-slate-500 font-medium">{course.badge || "ISSE Global Verified Certificate"}</p>
                                </div>
                            </div>
                        </div>

                        {/* Footer Action */}
                        <div className="p-4 sm:p-6 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 flex-shrink-0">
                            <div className="text-center sm:text-left text-xs font-semibold text-slate-500">
                                Registration is open for upcoming cohorts.
                            </div>
                            <div className="flex items-center gap-3 w-full sm:w-auto">
                                <button
                                    onClick={onClose}
                                    className="w-1/2 sm:w-auto px-6 py-3 rounded-2xl border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider hover:bg-slate-100 transition-colors"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={handleApply}
                                    className="w-1/2 sm:w-auto btn-accent !py-3.5 !px-8 flex items-center justify-center gap-2 !text-xs shadow-xl shadow-accent/20"
                                >
                                    Apply For This Course <HiOutlineArrowRight />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};

export default CourseDetailModal;
