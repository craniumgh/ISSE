import React from "react";
import Layout from "../component/Layout";
import { motion } from "framer-motion";
import { usePageMetadata } from "../hooks/usePageMetadata";

const TermsOfService = () => {
    usePageMetadata("terms");

    return (
        <Layout>
            <section className="relative pt-48 pb-24 bg-primary overflow-hidden text-center">
                <div className="container mx-auto px-6 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="max-w-4xl mx-auto"
                    >
                        <span className="text-accent font-bold tracking-[0.3em] uppercase text-sm mb-6 block">Legal</span>
                        <h1 className="text-5xl md:text-7xl font-black text-white mb-10 leading-[0.9] tracking-tighter">
                            Terms of <span className="text-accent italic">Service.</span>
                        </h1>
                        <p className="text-xl text-slate-300 leading-relaxed max-w-2xl mx-auto font-medium">
                            Guidelines and agreements for using ISSE services and programs.
                        </p>
                    </motion.div>
                </div>
                {/* Background Visual */}
                <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(circle_at_top_right,rgba(197,160,89,0.15)_0%,transparent_50%)]" />
            </section>

            <section className="section-padding bg-white">
                <div className="container mx-auto px-6 max-w-4xl">
                    <div className="prose prose-lg prose-slate max-w-none">
                        <p className="lead text-xl text-slate-600 font-medium mb-12">
                            Welcome to the Institute of Soft Skills & Employability (ISSE). By accessing our website, enrolling in courses, or partnering with us, you agree to comply with and be bound by the following terms.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">1. Educational Services</h3>
                        <p className="text-slate-500 mb-6">
                            ISSE provides workforce readiness training and certification. While we strive for excellence, completion of a course does not guarantee employment. Our programs are designed to enhance employability skills recognized by global employers.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">2. Intellectual Property</h3>
                        <p className="text-slate-500 mb-6">
                            All curriculum materials, research papers, trademarks, logos, and content on this website are the property of ISSE or its licensors. Unauthorized reproduction or redistribution of our educational materials is strictly prohibited.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">3. User Conduct</h3>
                        <p className="text-slate-500 mb-6">
                            Users agree to use our platform for lawful purposes only. Harassment, hate speech, or sharing of copyrighted material without permission in our community forums or courses constitutes a violation of these terms.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">4. Program Changes</h3>
                        <p className="text-slate-500 mb-6">
                            ISSE reserves the right to modify course content, schedules, or fees with reasonable notice. We reserve the right to cancel courses due to low enrollment, in which case full refunds will be issued.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">5. Limitation of Liability</h3>
                        <p className="text-slate-500 mb-6">
                            ISSE is not liable for any direct, indirect, incidental, or consequential damages arising from the use of our services or website.
                        </p>

                        <p className="text-xs text-slate-400 mt-16 pt-8 border-t border-slate-100">
                            Last Updated: February 2026
                        </p>
                    </div>
                </div>
            </section>
        </Layout>
    );
};

export default TermsOfService;
