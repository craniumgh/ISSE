import React from "react";
import Layout from "../component/Layout";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
    HiOutlineUserGroup,
    HiOutlineLightBulb,
    HiOutlineGlobe,
    HiOutlineShieldCheck,
    HiOutlineArrowRight,
    HiOutlineSparkles,
    HiOutlineAcademicCap,
    HiOutlineCheckCircle
} from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";
import CountryFlag from "../component/CountryFlag";

const AboutISSE = () => {
    usePageMetadata("about");

    const staggerContainer = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.15
            }
        }
    };

    const fadeInUp = {
        hidden: { opacity: 0, y: 30 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
    };

    return (
        <Layout>
            {/* Compact Hero Section */}
            <section className="relative pt-28 sm:pt-36 pb-12 sm:pb-16 bg-primary overflow-hidden text-center">
                <div className="absolute inset-0">
                    <div className="absolute top-0 right-0 w-2/3 h-full bg-accent/5 rounded-bl-[140px] transform translate-x-1/4" />
                    <div className="absolute top-0 right-0 w-1/3 h-full bg-accent opacity-5 blur-[100px] rounded-full" />
                    <div className="absolute inset-0 w-full h-full opacity-20 pointer-events-none mix-blend-screen">
                        <motion.img
                            initial={{ opacity: 0, scale: 1.05 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 1.2 }}
                            src="/isse_about_hero.png"
                            alt="About ISSE Background"
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-primary/85" />
                    </div>
                </div>

                <div className="container mx-auto px-4 sm:px-6 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="max-w-3xl mx-auto"
                    >
                        <span className="text-accent font-bold tracking-[0.25em] uppercase text-xs mb-3 inline-block bg-white/5 border border-white/10 px-3.5 py-1 rounded-full backdrop-blur-sm">
                            Our Institutional Identity
                        </span>
                        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-4 leading-tight tracking-tight">
                            Bridging Education & <span className="text-accent italic">Employment Globally</span>
                        </h1>

                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-medium mx-auto max-w-2xl">
                            ISSE is professionalising workforce readiness training through practical, industry-led programs, research-backed curricula, and global competency frameworks.
                        </p>
                    </motion.div>
                </div>
            </section>

            {/* Vision & Mission Visual Section */}
            <section className="py-16 sm:py-24 bg-white">
                <div className="container mx-auto px-4 sm:px-6">
                    <motion.div
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true }}
                        variants={staggerContainer}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center"
                    >
                        {/* Left Column: Text & Features */}
                        <motion.div variants={fadeInUp} className="lg:col-span-6 space-y-8">
                            <div className="space-y-4">
                                <span className="text-accent font-bold tracking-[0.25em] uppercase text-xs block">
                                    Our Core Purpose
                                </span>
                                <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-primary tracking-tight leading-tight">
                                    A globally competent, ethical workforce driving <span className="text-accent italic">inclusive growth.</span>
                                </h2>
                                <p className="text-slate-600 text-sm sm:text-base leading-relaxed font-medium">
                                    Traditional educational systems often overlook the critical soft skills, emotional intelligence, and cross-border agility required in 21st-century workplaces. ISSE bridges this divide with applied modular tracks.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 hover:border-accent/40 transition-colors">
                                    <HiOutlineGlobe className="text-accent text-2xl mb-2.5" />
                                    <h4 className="font-bold text-primary text-sm mb-1">Global Portability</h4>
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                                        Standardized micro-credentials recognized across North America, the UK, Europe, and Africa.
                                    </p>
                                </div>
                                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 hover:border-accent/40 transition-colors">
                                    <HiOutlineShieldCheck className="text-accent text-2xl mb-2.5" />
                                    <h4 className="font-bold text-primary text-sm mb-1">Local Adaptation</h4>
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed">
                                        Customized curricula designed with regional ministries, TVET bodies, and employer federations.
                                    </p>
                                </div>
                            </div>

                            {/* Mission Callout Card */}
                            <div className="p-6 rounded-3xl bg-slate-900 text-white relative overflow-hidden shadow-xl">
                                <span className="text-accent text-[10px] font-black uppercase tracking-widest block mb-2">
                                    The ISSE Mission Statement
                                </span>
                                <p className="text-base sm:text-lg font-bold leading-snug italic text-slate-200">
                                    "To bridge the gap between education and employment through globally relevant training, workforce integration support, and human capital development."
                                </p>
                            </div>
                        </motion.div>

                        {/* Right Column: Visual Composite Images */}
                        <motion.div variants={fadeInUp} className="lg:col-span-6 relative">
                            <div className="relative max-w-lg mx-auto">
                                {/* Primary Large Visual */}
                                <div className="aspect-[4/3] rounded-3xl sm:rounded-[48px] overflow-hidden shadow-2xl border-4 border-slate-50 relative group">
                                    <img
                                        src="/isse_audience_educators.jpg"
                                        alt="ISSE Global Academic Mentors"
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-transparent to-transparent" />
                                    <div className="absolute bottom-4 left-6 right-6 text-white">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-accent bg-primary/90 px-3 py-1 rounded-full border border-accent/30 inline-block mb-1">
                                            Academic & Industry Advisory
                                        </span>
                                        <p className="text-xs font-bold text-slate-200">Co-designed with university deans and Fortune 500 recruiters.</p>
                                    </div>
                                </div>

                                {/* Floating Overlapping Secondary Visual */}
                                <div className="absolute -bottom-8 -left-6 sm:-left-10 w-48 sm:w-60 aspect-square rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border-4 border-white hidden sm:block">
                                    <img
                                        src="/isse_audience_learners.jpg"
                                        alt="Learners Collaborating"
                                        className="w-full h-full object-cover"
                                    />
                                </div>

                                {/* Floating Verified Metric Badge */}
                                <div className="absolute -top-4 -right-4 sm:-right-6 bg-accent text-primary p-4 sm:p-5 rounded-2xl shadow-xl font-black text-center max-w-[150px]">
                                    <span className="text-2xl sm:text-3xl block leading-none">100%</span>
                                    <span className="text-[9px] uppercase tracking-wider mt-1 block">Practitioner Led Framework</span>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                </div>
            </section>

            {/* Strategic Pillars with Visual Cards */}
            <section className="py-16 sm:py-24 bg-slate-50 relative overflow-hidden border-y border-slate-200/60">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-16 space-y-3">
                        <span className="text-accent font-bold tracking-[0.3em] uppercase text-xs block">
                            Our Guiding Values
                        </span>
                        <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-primary tracking-tight">
                            Guided by Institutional Excellence
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 font-medium max-w-xl mx-auto">
                            Our core pillars define how we approach workforce development, international benchmarking, and student success.
                        </p>
                    </div>

                    <motion.div
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true }}
                        variants={staggerContainer}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8"
                    >
                        {[
                            {
                                icon: <HiOutlineShieldCheck />,
                                title: "Professionalism & Ethics",
                                image: "/isse_prog_leadership.jpg",
                                desc: "Upholding rigorous ethical standards, transparency, and integrity in every cohort and partnership."
                            },
                            {
                                icon: <HiOutlineLightBulb />,
                                title: "Practical Innovation",
                                image: "/isse_prog_tvet.jpg",
                                desc: "Continuous evolution of pedagogical tools, peer simulations, and hands-on diagnostic apprenticeships."
                            },
                            {
                                icon: <HiOutlineGlobe />,
                                title: "Global Relevance",
                                image: "/isse_prog_trade.jpg",
                                desc: "Empowering talent with borderless certifications that seamlessly transfer across worldwide economies."
                            },
                            {
                                icon: <HiOutlineUserGroup />,
                                title: "Human-Centred Growth",
                                image: "/isse_pillar_softskills.jpg",
                                desc: "Putting human emotional intelligence, empathy, and active listening at the center of modern work."
                            }
                        ].map((pillar, idx) => (
                            <motion.div
                                key={idx}
                                variants={fadeInUp}
                                className="bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl hover:border-accent/40 transition-all duration-300 flex flex-col group"
                            >
                                {/* Card Image Header */}
                                <div className="relative h-40 overflow-hidden bg-slate-100">
                                    <img
                                        src={pillar.image}
                                        alt={pillar.title}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/30 to-transparent" />
                                    <div className="absolute bottom-3 left-4 w-10 h-10 rounded-xl bg-accent text-primary flex items-center justify-center text-xl font-bold shadow-md">
                                        {pillar.icon}
                                    </div>
                                </div>

                                {/* Card Body */}
                                <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-3">
                                    <div>
                                        <h3 className="text-lg font-black text-primary group-hover:text-accent transition-colors tracking-tight">
                                            {pillar.title}
                                        </h3>
                                        <p className="text-xs sm:text-sm text-slate-500 font-medium leading-relaxed mt-2">
                                            {pillar.desc}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* How ISSE Works: Visual Methodology Section */}
            <section className="py-16 sm:py-24 bg-white">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                        <div className="lg:col-span-6 relative order-2 lg:order-1">
                            <div className="aspect-[4/3] rounded-3xl sm:rounded-[48px] overflow-hidden shadow-2xl border-4 border-slate-50 relative group">
                                <img
                                    src="/isse_hero_showcase.jpg"
                                    alt="ISSE Practical Methodology"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                />
                                <div className="absolute inset-0 bg-primary/20 mix-blend-multiply" />
                            </div>
                        </div>

                        <div className="lg:col-span-6 space-y-6 order-1 lg:order-2">
                            <span className="text-accent font-bold tracking-[0.25em] uppercase text-xs block">
                                The ISSE Advantage
                            </span>
                            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-primary tracking-tight leading-tight">
                                Practical, Real-World <span className="text-accent italic">Pedagogy</span>
                            </h2>
                            <p className="text-slate-600 text-sm sm:text-base leading-relaxed font-medium">
                                Rather than rote memorization, our programs are anchored in real workplace deliverables, scenario simulations, and industry co-evaluations.
                            </p>

                            <div className="space-y-3 pt-2">
                                {[
                                    "Simulated corporate & international trade case studies",
                                    "Live peer collaboration and cross-cultural negotiation drills",
                                    "Portfolio validation and direct recruiter feedback reviews"
                                ].map((item, idx) => (
                                    <div key={idx} className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <HiOutlineCheckCircle className="text-accent text-xl shrink-0" />
                                        <span className="text-xs sm:text-sm font-bold text-primary">{item}</span>
                                    </div>
                                ))}
                            </div>

                            <div className="pt-4 flex flex-wrap gap-4">
                                <Link to="/programs" className="btn-accent !py-3 !px-6 text-xs inline-flex items-center gap-2">
                                    <span>Explore Our Learning Tracks</span>
                                    <HiOutlineArrowRight />
                                </Link>
                                <Link to="/courses" className="px-6 py-3 rounded-2xl border border-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-colors">
                                    Browse Courses
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Global Structure & Presence Section */}
            <section className="py-16 sm:py-24 bg-slate-50 border-t border-slate-200/60">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="flex flex-col lg:flex-row items-center gap-12 p-8 sm:p-14 md:p-16 bg-slate-900 rounded-3xl sm:rounded-[60px] relative overflow-hidden group shadow-2xl">
                        <div className="lg:w-2/3 relative z-10 space-y-6">
                            <span className="text-accent font-bold tracking-[0.25em] uppercase text-xs block">
                                Global Footprint
                            </span>
                            <h2 className="text-3xl sm:text-5xl font-black text-white leading-tight tracking-tight">
                                Locally Adapted Programs, <br className="hidden sm:block" />
                                <span className="text-accent italic">Globally Aligned Standards</span>
                            </h2>
                            <p className="text-xs sm:text-base text-slate-400 max-w-xl font-medium leading-relaxed">
                                Our regional desks in North America, the United Kingdom, and Sub-Saharan Africa coordinate directly with local educational institutions and employers.
                            </p>

                            {/* Regional Grid - Interactive and Clickable */}
                            <div className="flex flex-wrap gap-2.5 sm:gap-3 pt-2">
                                {["Canada", "Ghana", "Cameroon", "Nigeria", "United Kingdom", "Kenya"].map((country, i) => (
                                    <Link
                                        key={i}
                                        to="/countries"
                                        className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-white font-bold text-xs hover:bg-accent hover:text-primary hover:scale-105 transition-all duration-300 cursor-pointer flex items-center gap-2 shadow-sm group/pill"
                                    >
                                        <CountryFlag country={country} size="sm" />
                                        <span>{country}</span>
                                    </Link>
                                ))}
                                <Link
                                    to="/countries"
                                    className="px-4 py-2.5 rounded-2xl border border-dashed border-white/20 text-slate-400 hover:text-accent hover:border-accent font-bold text-xs italic transition-all duration-300 cursor-pointer flex items-center gap-1.5"
                                >
                                    <span>+ View All Chapters</span>
                                </Link>
                            </div>

                            <div className="pt-4">
                                <Link
                                    to="/countries"
                                    className="btn-accent !py-3.5 !px-8 text-xs inline-flex items-center gap-3 shadow-xl shadow-accent/20"
                                >
                                    <span>Explore Country Desks</span>
                                    <HiOutlineArrowRight className="text-base" />
                                </Link>
                            </div>
                        </div>

                        {/* Right Decorative Global Map Visual */}
                        <div className="lg:w-1/3 w-full relative">
                            <div className="aspect-square max-w-xs mx-auto rounded-3xl overflow-hidden border-2 border-white/10 shadow-2xl relative">
                                <img
                                    src="/isse_countries_hero.png"
                                    alt="Global Chapters Map"
                                    className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-700"
                                />
                                <div className="absolute inset-0 bg-primary/40" />
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 text-white">
                                    <HiOutlineGlobe className="text-accent text-4xl mb-2 animate-pulse" />
                                    <span className="font-black text-xl">6+ Countries</span>
                                    <span className="text-[10px] text-slate-300 uppercase tracking-widest mt-1">Expanding Globally</span>
                                </div>
                            </div>
                        </div>

                        <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(circle_at_right,rgba(197,160,89,0.1)_0%,transparent_50%)] pointer-events-none" />
                    </div>
                </div>
            </section>
        </Layout>
    );
};

export default AboutISSE;
