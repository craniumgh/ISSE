import React, { useState, useEffect } from "react";
import Layout from "../component/Layout";
import { motion } from "framer-motion";
import {
    HiOutlineMail,
    HiOutlinePhone,
    HiOutlineUser,
    HiOutlineArrowRight,
    HiOutlineCheckCircle,
    HiOutlineLocationMarker,
    HiOutlineOfficeBuilding
} from "react-icons/hi";
import { FaWhatsapp, FaLinkedinIn, FaXTwitter, FaInstagram, FaFacebookF, FaYoutube } from "react-icons/fa6";
import { usePageMetadata } from "../hooks/usePageMetadata";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import isseApi from "../services/api";
import { useSiteSettings } from "../hooks/useSiteSettings";

const Contact = () => {
    usePageMetadata("contact");
    const { settings } = useSiteSettings();
    const [searchParams] = useSearchParams();
    const officeParam = searchParams.get("office") || "";
    const countryParam = searchParams.get("country") || "";

    const [isSubmitted, setIsSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        inquiryType: officeParam ? "National Office / Government TVET" : "General Inquiries",
        message: officeParam ? `Inquiring directly regarding ${officeParam} (${countryParam}).` : ""
    });

    useEffect(() => {
        if (officeParam) {
            setFormData(prev => ({
                ...prev,
                inquiryType: "National Office / Government TVET",
                message: prev.message || `Inquiring directly regarding ${officeParam} (${countryParam}).`
            }));
        }
    }, [officeParam, countryParam]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await isseApi.submitContact({
                firstName: formData.firstName.trim(),
                lastName: formData.lastName.trim(),
                first_name: formData.firstName.trim(),
                last_name: formData.lastName.trim(),
                email: formData.email.trim(),
                inquiryType: formData.inquiryType,
                inquiry_type: formData.inquiryType,
                message: formData.message.trim(),
            });
            setIsSubmitted(true);
            toast.success("Thank you! Your message has been received.");
        } catch (err) {
            console.error("Contact submission error:", err);
            toast.error(err.message || "Failed to send message. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const whatsappNum = (settings.whatsapp_number || '+91 98765 43210').replace(/[^0-9]/g, '') || '919876543210';
    const addressText = settings.headquarters_address || 'ISSE Global Secretariat & Innovation Center, Knowledge Corridor, New Delhi NCR, India (International Desk: Toronto, Canada)';

    return (
        <Layout>
            <section className="pt-28 sm:pt-36 pb-16 sm:pb-24 bg-slate-50 min-h-screen">
                <div className="container mx-auto px-4 sm:px-6 max-w-5xl">
                    {/* Header */}
                    <div className="text-center mb-8 sm:mb-10">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-bold uppercase tracking-wider mb-3">
                            Direct Support & Secretariat
                        </span>
                        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-primary tracking-tight">
                            Get in Touch
                        </h1>
                        <p className="text-sm text-slate-500 font-medium mt-1.5 max-w-md mx-auto">
                            Connect with our global admissions team, regional representatives, or secretariat desk.
                        </p>
                    </div>

                    {/* Global Headquarters & Campus Card */}
                    <div className="mb-6 p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-accent/10 text-accent flex items-center justify-center text-2xl shrink-0 shadow-sm">
                                <HiOutlineLocationMarker />
                            </div>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-accent block">
                                    Global Headquarters & Campus
                                </span>
                                <p className="text-sm sm:text-base font-bold text-primary mt-0.5 leading-snug">
                                    {addressText}
                                </p>
                            </div>
                        </div>

                        {/* Dynamic Social Icons */}
                        <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 w-full sm:w-auto justify-end">
                            {[
                                { icon: <FaLinkedinIn />, link: settings.social_linkedin, label: "LinkedIn" },
                                { icon: <FaXTwitter />, link: settings.social_twitter, label: "Twitter / X" },
                                { icon: <FaInstagram />, link: settings.social_instagram, label: "Instagram" },
                                { icon: <FaFacebookF />, link: settings.social_facebook, label: "Facebook" },
                                { icon: <FaYoutube />, link: settings.social_youtube, label: "YouTube" },
                            ].filter(s => !!s.link).map((social, i) => (
                                <a
                                    key={i}
                                    href={social.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={social.label}
                                    className="w-9 h-9 rounded-xl border border-slate-200 bg-slate-50 hover:bg-accent hover:border-accent hover:text-primary text-slate-600 flex items-center justify-center text-xs transition-all shadow-xs"
                                >
                                    {social.icon}
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Quick Channels Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-8">
                        <a
                            href={`https://wa.me/${whatsappNum}?text=${encodeURIComponent(settings.whatsapp_default_message || "Hello ISSE Global, I would like to inquire about courses.")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-400 flex items-center gap-3.5 transition-all shadow-sm group"
                        >
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
                                <FaWhatsapp />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">WhatsApp Desk</span>
                                <span className="text-xs font-bold text-primary truncate block">Chat Directly &rarr;</span>
                            </div>
                        </a>

                        <a
                            href={`mailto:${settings.contact_email || 'contact@isseglobal.com'}`}
                            className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-accent flex items-center gap-3.5 transition-all shadow-sm group"
                        >
                            <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
                                <HiOutlineMail />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Email Us</span>
                                <span className="text-xs font-bold text-primary truncate block">{settings.contact_email || 'contact@isseglobal.com'}</span>
                            </div>
                        </a>

                        <a
                            href={`tel:${settings.support_phone || '+911145678900'}`}
                            className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-primary flex items-center gap-3.5 transition-all shadow-sm group"
                        >
                            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform">
                                <HiOutlinePhone />
                            </div>
                            <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Support Line</span>
                                <span className="text-xs font-bold text-primary truncate block">{settings.support_phone || '+91 11 4567 8900'}</span>
                            </div>
                        </a>
                    </div>

                    {/* Main Form Container */}
                    {!isSubmitted ? (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3 }}
                            className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-10 shadow-sm border border-slate-200/80"
                        >
                            <form className="space-y-4 sm:space-y-5" onSubmit={handleSubmit}>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            First Name <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <HiOutlineUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                            <input
                                                required
                                                type="text"
                                                name="firstName"
                                                value={formData.firstName}
                                                onChange={handleChange}
                                                placeholder="Sarah"
                                                className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Last Name <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <HiOutlineUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                            <input
                                                required
                                                type="text"
                                                name="lastName"
                                                value={formData.lastName}
                                                onChange={handleChange}
                                                placeholder="Okafor"
                                                className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Email Address <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <HiOutlineMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                            <input
                                                required
                                                type="email"
                                                name="email"
                                                value={formData.email}
                                                onChange={handleChange}
                                                placeholder="sarah@example.com"
                                                className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Inquiry Topic
                                        </label>
                                        <select
                                            name="inquiryType"
                                            value={formData.inquiryType}
                                            onChange={handleChange}
                                            className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm font-semibold text-primary transition-all cursor-pointer"
                                        >
                                            <option value="Course & Cohort Inquiries">Course & Cohort Inquiries</option>
                                            <option value="Institutional & University Partnership">Institutional & University Partnership</option>
                                            <option value="National Office / Government TVET">National Office / Government TVET</option>
                                            <option value="Research & Policy Insights">Research & Policy Insights</option>
                                            <option value="General Inquiries">General Inquiries</option>
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Your Message <span className="text-rose-500">*</span>
                                    </label>
                                    <textarea
                                        required
                                        rows="4"
                                        name="message"
                                        value={formData.message}
                                        onChange={handleChange}
                                        placeholder="How can we assist you today?"
                                        className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all resize-none"
                                    />
                                </div>

                                <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="btn-accent w-full sm:w-auto !py-3 !px-8 flex items-center justify-center gap-2 !text-xs font-bold shadow-md cursor-pointer disabled:opacity-50"
                                    >
                                        {isSubmitting ? (
                                            <span className="flex items-center gap-2">
                                                <span className="animate-spin w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full" />
                                                Sending...
                                            </span>
                                        ) : (
                                            <>
                                                Send Message <HiOutlineArrowRight className="text-sm" />
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    ) : (
                        /* SUCCESS SCREEN */
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-white rounded-2xl sm:rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 text-center max-w-lg mx-auto"
                        >
                            <div className="w-16 h-16 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-4 border border-emerald-100">
                                <HiOutlineCheckCircle />
                            </div>
                            <span className="text-xs font-bold uppercase tracking-wider text-accent block mb-1">
                                Message Sent
                            </span>
                            <h2 className="text-2xl font-black text-primary mb-2">
                                Thank You, {formData.firstName}!
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed mb-6">
                                We have received your inquiry. A representative will get back to you at <strong className="text-primary">{formData.email}</strong> shortly.
                            </p>
                            <button
                                onClick={() => {
                                    setIsSubmitted(false);
                                    setFormData({
                                        firstName: "",
                                        lastName: "",
                                        email: "",
                                        inquiryType: "General Inquiries",
                                        message: ""
                                    });
                                }}
                                className="btn-accent !py-2.5 !px-6 text-xs font-bold"
                            >
                                Send Another Message
                            </button>
                        </motion.div>
                    )}
                </div>
            </section>
        </Layout>
    );
};

export default Contact;
