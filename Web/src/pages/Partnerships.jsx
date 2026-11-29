import React, { useState } from "react";
import Layout from "../component/Layout";
import { motion, AnimatePresence } from "framer-motion";
import {
    HiOutlineUser,
    HiOutlineMail,
    HiOutlineOfficeBuilding,
    HiOutlineCheckCircle,
    HiOutlineArrowRight
} from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";
import { toast } from "react-toastify";
import isseApi from "../services/api";

const Partnerships = () => {
    usePageMetadata("partnerships");

    const [isSubmitted, setIsSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        org: "",
        interest: "Pilot Program Collaboration",
        message: ""
    });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            await isseApi.submitPartnership({
                name: formData.name.trim(),
                email: formData.email.trim(),
                organization: formData.org.trim(),
                interest_area: formData.interest,
                message: formData.message.trim(),
            });
            setIsSubmitted(true);
            toast.success("Thank you! Our partnership team will contact you soon.");
        } catch (err) {
            console.error("Partnership submission error:", err);
            toast.error(err.message || "Failed to submit proposal. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Layout>
            <section className="pt-28 sm:pt-36 pb-16 sm:pb-24 bg-slate-50 min-h-screen">
                <div className="container mx-auto px-4 sm:px-6 max-w-3xl">
                    {/* Header */}
                    <div className="text-center mb-8 sm:mb-10">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-bold uppercase tracking-wider mb-3">
                            Global Partnerships
                        </span>
                        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-primary tracking-tight">
                            Partner With ISSE
                        </h1>
                        <p className="text-sm text-slate-500 font-medium mt-1.5 max-w-md mx-auto">
                            Collaborate with ISSE to deliver accredited workforce and pilot training programs.
                        </p>
                    </div>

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
                                            Full Name <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <HiOutlineUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                            <input
                                                type="text"
                                                name="name"
                                                required
                                                placeholder="e.g. Dr. Sarah Jenkins"
                                                value={formData.name}
                                                onChange={handleChange}
                                                className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Work Email <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <HiOutlineMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                            <input
                                                type="email"
                                                name="email"
                                                required
                                                placeholder="sarah@organization.org"
                                                value={formData.email}
                                                onChange={handleChange}
                                                className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Organization Name <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <HiOutlineOfficeBuilding className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                            <input
                                                type="text"
                                                name="org"
                                                required
                                                placeholder="e.g. University / TVET / NGO"
                                                value={formData.org}
                                                onChange={handleChange}
                                                className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Interest Area <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            name="interest"
                                            value={formData.interest}
                                            onChange={handleChange}
                                            className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm font-semibold text-primary transition-all cursor-pointer"
                                        >
                                            <option value="Pilot Program Collaboration">Pilot Program Collaboration</option>
                                            <option value="National Office Establishment">National Office Establishment</option>
                                            <option value="Curriculum Development">Curriculum Development</option>
                                            <option value="Research & Policy Collaboration">Research & Policy Collaboration</option>
                                            <option value="TVET / Trade Skills Integration">TVET / Trade Skills Integration</option>
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Collaboration Scope / Message <span className="text-rose-500">*</span>
                                    </label>
                                    <textarea
                                        rows="4"
                                        name="message"
                                        required
                                        value={formData.message}
                                        onChange={handleChange}
                                        className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all resize-none"
                                        placeholder="Briefly describe how you envision partnering with ISSE..."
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
                                                Submitting Proposal...
                                            </span>
                                        ) : (
                                            <>
                                                Submit Partnership Inquiry <HiOutlineArrowRight className="text-sm" />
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
                                Inquiry Received
                            </span>
                            <h2 className="text-2xl font-black text-primary mb-2">
                                Thank You, {formData.name}!
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed mb-6">
                                We have received your partnership inquiry for <strong className="text-primary">{formData.org}</strong>. Our global partnerships team will reach out within 24-48 business hours.
                            </p>
                            <button
                                onClick={() => {
                                    setIsSubmitted(false);
                                    setFormData({ name: "", email: "", org: "", interest: "Pilot Program Collaboration", message: "" });
                                }}
                                className="btn-accent !py-2.5 !px-6 text-xs font-bold"
                            >
                                Send Another Inquiry
                            </button>
                        </motion.div>
                    )}
                </div>
            </section>
        </Layout>
    );
};

export default Partnerships;
