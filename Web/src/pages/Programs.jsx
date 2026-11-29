import React, { useState } from "react";
import Layout from "../component/Layout";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import {
    HiOutlineLightBulb,
    HiOutlineBriefcase,
    HiOutlineCheck,
    HiOutlineArrowRight,
    HiOutlineScale,
    HiOutlineChip,
    HiOutlineBeaker,
    HiOutlineChevronDown,
    HiOutlineAcademicCap,
    HiOutlineSparkles
} from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";

const Programs = () => {
    usePageMetadata("programs");
    const [expandedProgram, setExpandedProgram] = useState(null);

    const fadeInUp = {
        hidden: { opacity: 0, y: 30 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
    };

    const staggerContainer = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const programList = [
        {
            id: "global-employability",
            title: "Global Employability",
            image: "/isse_prog_employability.jpg",
            badge: "Career Foundations",
            intro: "Human-centric employability frameworks for the digital and borderless age.",
            details: [
                "Human-centric employability frameworks",
                "Career readiness & workplace professionalism",
                "Cross-cultural communication & digital presence",
                "Adaptive problem solving & remote work skills"
            ],
            modules: [
                "Module 1: Modern Workplace Ethics & Communication",
                "Module 2: Professional Digital Branding & CV Architecture",
                "Module 3: Hybrid Collaboration, Agile & Project Delivery",
                "Module 4: Global Interview Mastery & Career Navigation"
            ],
            targetAudience: "Undergraduates, recent graduates, and early-career job switchers.",
            icon: <HiOutlineBriefcase />,
            color: "bg-blue-500"
        },
        {
            id: "human-capital",
            title: "Human Capital & Leadership",
            image: "/isse_prog_leadership.jpg",
            badge: "Executive & Management",
            intro: "Developing ethical, values-driven leaders and resilient human resources.",
            details: [
                "Ethical and adaptive leadership practices",
                "Intercultural competence & global quotient",
                "Workplace integration & talent mentorship",
                "Scenario-based strategic problem-solving"
            ],
            modules: [
                "Module 1: Emotional Intelligence (EQ) & Moral Governance",
                "Module 2: Leading Distributed & Multicultural Teams",
                "Module 3: Conflict Mitigation & Collaborative Negotiation",
                "Module 4: Strategic Organizational Resilience & Mentorship"
            ],
            targetAudience: "Team leads, emerging executives, educators, and institutional managers.",
            icon: <HiOutlineLightBulb />,
            color: "bg-amber-500"
        },
        {
            id: "trade-business",
            title: "Trade & Global Business Skills",
            image: "/isse_prog_trade.jpg",
            badge: "Commerce & Export",
            intro: "Capabilities for international trade, SME cross-border operations, and e-commerce.",
            details: [
                "Introduction to international trade & multilateral pacts",
                "Export readiness frameworks for SMEs",
                "Cross-border product branding, tariffs & logistics",
                "Digital commerce & international payment gateways"
            ],
            modules: [
                "Module 1: International Trade Architecture & Incoterms 2020",
                "Module 2: Customs Compliance, HS Codes & Logistics Protocols",
                "Module 3: Trade Finance, Currency Risk & Letters of Credit",
                "Module 4: Global E-Commerce Storefronts & Cross-Border B2B"
            ],
            targetAudience: "SME owners, export managers, trade policy analysts, and commercial entrepreneurs.",
            icon: <HiOutlineCheck />,
            color: "bg-emerald-500"
        },
        {
            id: "technical-tvet",
            title: "Technical & TVET Pathways",
            image: "/isse_prog_tvet.jpg",
            badge: "Vocational & Applied",
            intro: "Integrated hands-on technical skills married with high-level soft skills.",
            details: [
                "Construction & ICT technical pathways",
                "Agro-processing, food preservation & value addition",
                "Integrated soft skills, OSHA workplace safety & ethics",
                "Leadership and entrepreneurial modules included"
            ],
            modules: [
                "Module 1: Technical Standards & Occupational Safety (OSHA)",
                "Module 2: Blueprint Reading, ICT Infrastructure & Quality Control",
                "Module 3: Sustainable Value Addition & Clean Tech Protocols",
                "Module 4: Technical Supervisory Leadership & Workshop Ethics"
            ],
            targetAudience: "TVET learners, technical apprentices, vocational instructors, and field engineers.",
            icon: <HiOutlineChip />,
            color: "bg-indigo-500"
        },
        {
            id: "research-innovation",
            title: "Research & Innovation",
            image: "/isse_skills_gap.jpg",
            badge: "Policy & Intelligence",
            intro: "Market intelligence, skills gap diagnostics, and pedagogical curriculum co-design.",
            details: [
                "Labour market insights & future-of-work forecasts",
                "Skills gap diagnostics for emerging industries",
                "Innovative curriculum development for institutions",
                "Applied policy research for ministries and development partners"
            ],
            modules: [
                "Module 1: Labour Market Analytics & Empirical Data Gathering",
                "Module 2: Competency-Based Curriculum Engineering",
                "Module 3: TVET & Higher Ed Policy Benchmarking",
                "Module 4: Institutional Implementation & Impact Assessment"
            ],
            targetAudience: "Curriculum designers, policymakers, university leaders, and development donors.",
            icon: <HiOutlineBeaker />,
            color: "bg-rose-500"
        }
    ];

    const toggleExpand = (id) => {
        setExpandedProgram(expandedProgram === id ? null : id);
    };

    return (
        <Layout>
            {/* Programs Main Content */}
            <section className="pt-28 sm:pt-36 pb-16 sm:pb-24 bg-slate-50 min-h-screen">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-10 sm:mb-14 gap-4 pb-6 border-b border-slate-200/80">
                        <div>
                            <span className="text-xs font-black uppercase tracking-widest text-accent mb-2 block">
                                Core Curriculum Framework
                            </span>
                            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-primary tracking-tight">
                                Integrated Learning Tracks
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 max-w-xl">
                                Industry-aligned, competency-based programs combining practical trade knowledge, soft skills, and global employability.
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <Link to="/courses" className="btn-accent !px-5 !py-2.5 !text-xs !rounded-xl">
                                View Pilot Courses
                            </Link>
                            <Link to="/apply" className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs uppercase tracking-wider hover:bg-white transition-colors">
                                Apply Online
                            </Link>
                        </div>
                    </div>

                    <motion.div
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true }}
                        variants={staggerContainer}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
                    >
                        {programList.map((program) => {
                            const isExpanded = expandedProgram === program.id;

                            return (
                                <motion.div
                                    key={program.id}
                                    variants={fadeInUp}
                                    className="bg-white rounded-3xl sm:rounded-[36px] border border-slate-100 shadow-sm hover:shadow-2xl hover:border-accent/40 transition-all duration-500 flex flex-col justify-between overflow-hidden group"
                                >
                                    {/* Program Contextual Banner */}
                                    <div className="relative h-48 sm:h-52 overflow-hidden bg-slate-100">
                                        <img
                                            src={program.image}
                                            alt={program.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/30 to-transparent" />
                                        
                                        <span className="absolute top-4 left-4 text-[10px] font-black uppercase tracking-wider text-accent bg-primary/90 px-3 py-1 rounded-full border border-accent/30 backdrop-blur-sm">
                                            {program.badge}
                                        </span>

                                        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
                                            <div className="w-10 h-10 rounded-xl bg-accent text-primary flex items-center justify-center text-xl font-bold shadow-lg">
                                                {program.icon}
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest bg-white/10 px-2.5 py-1 rounded-full backdrop-blur-sm">
                                                Certified Track
                                            </span>
                                        </div>
                                    </div>

                                    {/* Content Section */}
                                    <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                                        <div>
                                            <h3 className="text-xl font-black text-primary mb-2.5 tracking-tight group-hover:text-accent transition-colors">
                                                {program.title}
                                            </h3>
                                            <p className="text-slate-500 mb-5 leading-relaxed font-medium text-xs sm:text-sm">
                                                {program.intro}
                                            </p>

                                            {/* Core Highlights */}
                                            <div className="space-y-2.5 mb-5">
                                                {program.details.map((detail, i) => (
                                                    <div key={i} className="flex items-start gap-2 text-xs font-bold text-slate-700">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-accent mt-1.5 shrink-0" />
                                                        <span>{detail}</span>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Expandable Curriculum Accordion */}
                                            <div className="mb-5">
                                                <button
                                                    onClick={() => toggleExpand(program.id)}
                                                    className="w-full py-2 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-between transition-colors"
                                                >
                                                    <span className="flex items-center gap-1.5">
                                                        <HiOutlineAcademicCap className="text-accent text-sm" />
                                                        {isExpanded ? "Hide Full Syllabus" : "View Full Syllabus & Audience"}
                                                    </span>
                                                    <HiOutlineChevronDown
                                                        className={`transition-transform duration-300 ${
                                                            isExpanded ? "rotate-180 text-accent" : ""
                                                        }`}
                                                    />
                                                </button>

                                                <AnimatePresence>
                                                    {isExpanded && (
                                                        <motion.div
                                                            initial={{ opacity: 0, height: 0 }}
                                                            animate={{ opacity: 1, height: "auto" }}
                                                            exit={{ opacity: 0, height: 0 }}
                                                            className="overflow-hidden mt-3 p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-3"
                                                        >
                                                            <div>
                                                                <strong className="text-primary block font-black uppercase text-[10px] tracking-wider mb-1.5">
                                                                    Syllabus Structure:
                                                                </strong>
                                                                <ul className="space-y-1.5 text-slate-600 font-medium">
                                                                    {program.modules.map((m, idx) => (
                                                                        <li key={idx} className="flex items-start gap-1.5">
                                                                            <span className="text-accent font-black">•</span> {m}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                            <div className="pt-2 border-t border-slate-200">
                                                                <strong className="text-primary block font-black uppercase text-[10px] tracking-wider mb-1">
                                                                    Target Audience:
                                                                </strong>
                                                                <p className="text-slate-600 font-medium">{program.targetAudience}</p>
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        </div>

                                        {/* Actions */}
                                        <div className="pt-4 border-t border-slate-100">
                                            <Link
                                                to="/courses"
                                                className="btn-accent w-full flex items-center justify-center gap-2 group-hover:bg-primary group-hover:text-white transition-all text-xs"
                                            >
                                                Explore Courses in this Track <HiOutlineArrowRight />
                                            </Link>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}

                        {/* Custom Inquiry Card */}
                        <motion.div
                            variants={fadeInUp}
                            className="bg-primary rounded-3xl sm:rounded-[36px] p-8 text-white flex flex-col justify-between items-center text-center group bg-cover relative shadow-premium overflow-hidden min-h-[350px]"
                            style={{ backgroundImage: "url('/mockup_5.jpg')" }}
                        >
                            <div className="absolute inset-0 bg-primary/95" />
                            <div className="relative z-10 my-auto">
                                <HiOutlineScale className="text-accent text-5xl mx-auto mb-6 group-hover:rotate-12 transition-transform duration-500" />
                                <h3 className="text-xl sm:text-2xl font-bold mb-3 tracking-tight text-white">
                                    Need a custom curriculum?
                                </h3>
                                <p className="text-slate-400 mb-6 font-medium text-xs sm:text-sm">
                                    We co-design localized workforce frameworks for universities, TVET authorities, and governments worldwide.
                                </p>
                                <Link
                                    to="/contact-us"
                                    className="btn-accent inline-block text-xs px-6 py-3"
                                >
                                    Inquire for Collaboration &rarr;
                                </Link>
                            </div>
                        </motion.div>
                    </motion.div>
                </div>
            </section>

            {/* Program Standards */}
            <section className="py-12 sm:py-24 bg-white relative overflow-hidden">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
                        <div className="lg:w-1/2">
                            <span className="text-accent font-bold tracking-[0.3em] uppercase text-xs mb-4 block">
                                Program Standards
                            </span>
                            <h2 className="text-3xl sm:text-5xl font-black text-primary leading-tight tracking-tight mb-6">
                                Aligned with the future of <span className="text-accent italic">Work</span>.
                            </h2>

                            <div className="space-y-5 mb-8">
                                {[
                                    { title: "Industry Collaboration", desc: "Developed and refreshed continuously with international industry mentors." },
                                    { title: "National Alignment", desc: "Vetted against TVET frameworks and higher education standards globally." },
                                    { title: "Global Portability", desc: "Demonstrable capabilities and digital credentials that transfer across borders." }
                                ].map((item, i) => (
                                    <div key={i} className="flex items-start gap-4">
                                        <div className="w-6 h-6 rounded-full bg-accent/20 flex items-center justify-center shrink-0 mt-1">
                                            <div className="w-2 h-2 rounded-full bg-accent" />
                                        </div>
                                        <div>
                                            <h4 className="text-primary font-bold text-sm sm:text-base tracking-tight">{item.title}</h4>
                                            <p className="text-slate-500 text-xs sm:text-sm font-medium">{item.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-wrap gap-4">
                                <Link to="/about-isse" className="btn-primary text-xs px-8 py-3.5">
                                    About ISSE
                                </Link>
                                <Link to="/courses" className="btn-accent text-xs px-8 py-3.5">
                                    Pilot Courses
                                </Link>
                            </div>
                        </div>

                        <div className="lg:w-1/2 w-full relative group mt-8 lg:mt-0">
                            <div className="aspect-square max-w-md mx-auto bg-slate-100 rounded-3xl sm:rounded-[60px] overflow-hidden shadow-premium relative">
                                <img
                                    src="/isse_prog_employability.jpg"
                                    alt="Students learning"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                />
                                <div className="absolute inset-0 bg-primary/20 mix-blend-multiply" />
                            </div>
                            <div className="mt-4 sm:mt-0 sm:absolute sm:-bottom-6 sm:-left-6 p-6 sm:p-8 bg-accent rounded-2xl sm:rounded-3xl shadow-xl text-primary text-center sm:text-left max-w-xs mx-auto">
                                <span className="text-3xl sm:text-4xl font-black block mb-1 tracking-tight">100%</span>
                                <span className="text-[10px] font-black uppercase tracking-widest leading-tight block">
                                    Practitioner-Led & Industry-Backed Learning
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </Layout>
    );
};

export default Programs;
