import React from "react";
import Layout from "../component/Layout";
import { motion } from "framer-motion";
import { usePageMetadata } from "../hooks/usePageMetadata";

import { useSiteSettings } from "../hooks/useSiteSettings";

const PrivacyPolicy = () => {
    usePageMetadata("privacy");
    const { settings } = useSiteSettings();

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
                            Privacy <span className="text-accent italic">Policy.</span>
                        </h1>
                        <p className="text-xl text-slate-300 leading-relaxed max-w-2xl mx-auto font-medium">
                            How ISSE collects, uses, and protects your information.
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
                            The Institute of Soft Skills & Employability (ISSE) is committed to protecting the privacy of our learners, partners, and visitors. This Privacy Policy outlines our practices regarding data collection and usage.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">1. Information We Collect</h3>
                        <p className="text-slate-500 mb-6">
                            We collect personal information when you enroll in courses, request information, or partner with us. This may include your name, email address, phone number, institutional affiliation, and country of residence.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">2. How We Use Your Information</h3>
                        <p className="text-slate-500 mb-6">
                            ISSE uses your information to:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-slate-500 mb-6">
                            <li>Process enrollments and certifications.</li>
                            <li>Communicate regarding course updates and new programs.</li>
                            <li>Improve our curriculum and website experience through analytics.</li>
                            <li>Comply with legal obligations and educational standards.</li>
                        </ul>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">3. Data Protection</h3>
                        <p className="text-slate-500 mb-6">
                            We implement global-standard security measures to maintain the safety of your personal information. Your data is stored on secure servers and is not sold to third parties.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">4. Partner Data Sharing</h3>
                        <p className="text-slate-500 mb-6">
                            For collaborative programs, we may share necessary learner data with verified academic or industry partners solely for the purpose of program delivery and certification.
                        </p>

                        <h3 className="text-2xl font-bold text-primary mb-4 mt-12">5. Contact Us</h3>
                        <p className="text-slate-500 mb-6">
                            If you have questions about this Privacy Policy, please contact us at <a href={`mailto:${settings.contact_email || 'contact@isseglobal.com'}`} className="text-accent font-bold hover:underline">{settings.contact_email || 'contact@isseglobal.com'}</a>.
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

export default PrivacyPolicy;
