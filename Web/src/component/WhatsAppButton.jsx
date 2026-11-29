import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FaWhatsapp } from "react-icons/fa6";
import { HiX, HiOutlinePaperAirplane, HiOutlineChatAlt2 } from "react-icons/hi";
import { useSiteSettings } from "../hooks/useSiteSettings";

const WhatsAppButton = () => {
    const { settings } = useSiteSettings();
    const [isOpen, setIsOpen] = useState(false);
    const [customMessage, setCustomMessage] = useState("");

    // Dynamic ISSE WhatsApp phone number (numeric format)
    const phoneNumber = (settings.whatsapp_number || "").replace(/[^0-9]/g, "") || "919876543210";

    // Quick ready-made message options
    const quickMessages = [
        {
            label: "🎓 Cohort Admissions",
            text: "Hello ISSE Team, I would like to inquire about upcoming pilot cohort admissions and eligibility."
        },
        {
            label: "🤝 Institutional Partnership",
            text: "Hello ISSE Team, our university/organization is interested in exploring an institutional partnership."
        },
        {
            label: "📚 Curriculum & TVET",
            text: "Hello, I would like to learn more about your TVET curriculum integration and soft skill modules."
        },
        {
            label: "💬 General Inquiry",
            text: settings.whatsapp_default_message || "Hello ISSE Global, I have a general question regarding your global programs."
        }
    ];

    const openWhatsApp = (messageText) => {
        const encodedText = encodeURIComponent(messageText || customMessage || settings.whatsapp_default_message || "Hello ISSE Global, I would like to learn more about your programs and admissions.");
        const url = `https://wa.me/${phoneNumber}?text=${encodedText}`;
        window.open(url, "_blank", "noopener,noreferrer");
    };

    return (
        <div className="fixed bottom-6 right-6 z-[90] flex flex-col items-end">
            {/* WhatsApp Quick Message Card */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 20, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        transition={{ duration: 0.25 }}
                        className="mb-4 w-[320px] sm:w-[360px] bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden text-slate-800"
                    >
                        {/* Header */}
                        <div className="bg-[#25D366] text-white p-4 sm:p-5 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-2xl">
                                    <FaWhatsapp />
                                </div>
                                <div>
                                    <h3 className="font-black text-sm tracking-tight leading-none">ISSE Global Support</h3>
                                    <span className="text-[10px] text-white/90 font-semibold flex items-center gap-1 mt-1">
                                        <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse inline-block" />
                                        Typically replies instantly
                                    </span>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsOpen(false)}
                                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
                                aria-label="Close WhatsApp chat"
                            >
                                <HiX className="text-lg" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-4 sm:p-5 space-y-4 bg-slate-50/50">
                            <div className="p-3 bg-white rounded-2xl border border-slate-100 shadow-sm text-xs text-slate-600 font-medium leading-relaxed">
                                👋 <strong>Welcome to ISSE!</strong> Select a ready message below or type your query to chat directly with our regional desk on WhatsApp.
                            </div>

                            {/* Ready Preset Messages */}
                            <div className="space-y-2">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                    Quick Message Templates:
                                </span>
                                <div className="grid grid-cols-1 gap-1.5">
                                    {quickMessages.map((msg, i) => (
                                        <button
                                            key={i}
                                            onClick={() => openWhatsApp(msg.text)}
                                            className="text-left px-3.5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 hover:border-[#25D366]/40 border border-slate-200/80 text-xs font-semibold text-slate-700 hover:text-emerald-700 transition-all flex items-center justify-between group shadow-2xs"
                                        >
                                            <span className="truncate">{msg.label}</span>
                                            <HiOutlinePaperAirplane className="text-slate-400 group-hover:text-[#25D366] text-xs shrink-0 group-hover:translate-x-0.5 transition-transform" />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Custom Message Input */}
                            <div className="pt-2 border-t border-slate-200/60">
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={customMessage}
                                        onChange={(e) => setCustomMessage(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") openWhatsApp(customMessage);
                                        }}
                                        placeholder="Type custom message..."
                                        className="w-full pl-3.5 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#25D366] focus:ring-1 focus:ring-[#25D366] transition-all"
                                    />
                                    <button
                                        onClick={() => openWhatsApp(customMessage)}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-[#25D366] text-white hover:bg-emerald-600 transition-colors"
                                        aria-label="Send WhatsApp message"
                                    >
                                        <HiOutlinePaperAirplane className="text-xs" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="px-4 py-2.5 bg-slate-100/80 text-center border-t border-slate-100">
                            <span className="text-[10px] text-slate-400 font-semibold flex items-center justify-center gap-1">
                                <FaWhatsapp className="text-[#25D366]" /> Direct connection to official ISSE WhatsApp
                            </span>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Floating Trigger Button */}
            <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsOpen(!isOpen)}
                className="relative flex items-center gap-2.5 px-4 sm:px-5 py-3.5 rounded-full bg-[#25D366] hover:bg-[#20bd5a] text-white shadow-xl shadow-emerald-500/30 transition-colors font-bold text-xs sm:text-sm tracking-wide z-10"
                aria-label="Direct WhatsApp Contact"
            >
                <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                </span>
                <FaWhatsapp className="text-xl sm:text-2xl" />
                <span className="hidden sm:inline font-black">Chat on WhatsApp</span>
            </motion.button>
        </div>
    );
};

export default WhatsAppButton;
