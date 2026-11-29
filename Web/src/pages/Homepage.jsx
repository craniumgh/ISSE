import React, { useEffect, useState } from "react";
import Layout from "../component/Layout";
import { motion, animate, useInView } from "framer-motion";
import { Link } from "react-router-dom";
import {
    FaBookOpen,
    FaLightbulb,
    FaBriefcase,
    FaCommentDots,
    FaRocket,
    FaLeaf,
    FaUserGraduate,
    FaChalkboardUser,
    FaHandshake,
    FaGlobe,
    FaBullseye,
    FaArrowRight,
    FaArrowDown,
    FaCheck,
    FaCertificate,
    FaUsers
} from "react-icons/fa6";
import { usePageMetadata } from "../hooks/usePageMetadata";
import StoryDetailModal from "../component/StoryDetailModal";
import CountryFlag from "../component/CountryFlag";

const Counter = ({ from, to, duration = 2 }) => {
    const nodeRef = React.useRef();
    const isInView = useInView(nodeRef, { once: true });

    useEffect(() => {
        if (isInView) {
            const node = nodeRef.current;
            const controls = animate(from, to, {
                duration,
                onUpdate(value) {
                    node.textContent = Math.round(value).toLocaleString();
                }
            });
            return () => controls.stop();
        }
    }, [from, to, duration, isInView]);

    return <span ref={nodeRef} />;
};

const Homepage = () => {
    usePageMetadata("home");
    const [activeStoryModal, setActiveStoryModal] = useState(null);

    const fadeInUp = {
        hidden: { opacity: 0, y: 30 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
    };

    const staggerContainer = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.12,
                delayChildren: 0.15
            }
        }
    };

    const homeStories = [
        {
            name: "Sarah Okafor",
            role: "Pilot Program Graduate",
            country: "Ghana",
            location: "Accra, Ghana",
            program: "Global Employability Track",
            quote: "ISSE transformed how I approach complex problems. I feel truly future-ready.",
            fullStory: "Before joining the ISSE pilot cohort, Sarah struggled with communicating complex technical ideas in high-stakes professional interviews. Through intensive cross-cultural modules and peer simulations, she secured a remote business analyst role with an international logistics firm within two months of graduation.",
            image: "/mockup_3.jpg"
        },
        {
            name: "Kwesi Mensah",
            role: "SME Founder & Entrepreneur",
            country: "Kenya",
            location: "Nairobi, Kenya",
            program: "Trade & Global Business Track",
            quote: "The SME Export program allowed me to scale my business beyond national borders.",
            fullStory: "Kwesi ran an organic agro-processing business that catered solely to local retail. With the ISSE Export Readiness and International Trade Essentials modules, Kwesi learned tariff scheduling, packaging standards for European exports, and cross-border digital contracts.",
            image: "/mockup_5.jpg"
        },
        {
            name: "Dr. Elena Rossi",
            role: "Institutional Partner & Dean",
            country: "United Kingdom",
            location: "Manchester, United Kingdom",
            program: "TVET & Higher Education Alignment",
            quote: "Collaborating with ISSE has directly impacted our students' employability.",
            fullStory: "Dr. Rossi spearheaded a collaboration between her university department and ISSE to integrate practical soft skills and ethical leadership directly into their technical STEM curricula, elevating graduate employment rates to 92%.",
            image: "/mockup_66.jpg"
        }
    ];

    return (
        <Layout>
            {/* 1. HERO SECTION */}
            <section className="relative min-h-[92vh] flex items-center pt-28 sm:pt-36 pb-16 sm:pb-24 overflow-hidden">
                {/* Background Visuals */}
                <div className="absolute inset-0 bg-primary overflow-hidden">
                    <motion.img
                        initial={{ scale: 1.1, opacity: 0 }}
                        animate={{ scale: 1, opacity: 0.25 }}
                        transition={{ duration: 1.5 }}
                        src="/isse_hero_visual_1770109241698.png"
                        alt="Collaborative Learning"
                        className="w-full h-full object-cover mix-blend-overlay"
                    />
                    <div className="absolute inset-0 bg-gradient-to-tr from-primary via-primary/95 to-primary/70" />

                    {/* Glowing blur effects */}
                    <div className="absolute top-0 right-0 w-[300px] sm:w-[550px] h-[300px] sm:h-[550px] bg-accent/15 blur-[140px] rounded-full pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-[300px] sm:w-[550px] h-[300px] sm:h-[550px] bg-blue-600/15 blur-[140px] rounded-full pointer-events-none" />
                </div>

                <div className="container mx-auto px-4 sm:px-6 relative z-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                        {/* LEFT COLUMN: Content */}
                        <div className="lg:col-span-6 text-left">
                            <motion.div
                                initial={{ opacity: 0, y: -20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6 }}
                                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-accent text-xs font-bold uppercase tracking-wider mb-5"
                            >
                                <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                                Global Institute of Soft Skills & Employability
                            </motion.div>

                            <motion.h1
                                variants={fadeInUp}
                                initial="hidden"
                                animate="visible"
                                className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white leading-[1.1] mb-5 tracking-tight font-sans"
                            >
                                Preparing Future-Ready Talent for Work, <span className="text-accent italic">Enterprise & Global Impact</span>
                            </motion.h1>

                            <motion.p
                                variants={fadeInUp}
                                initial="hidden"
                                animate="visible"
                                transition={{ delay: 0.15 }}
                                className="text-sm sm:text-base md:text-lg text-slate-300 font-medium leading-relaxed mb-6 max-w-xl"
                            >
                                Equipping young people & professionals to thrive in today's rapidly evolving global economy with practical skills and ethical leadership.
                            </motion.p>

                            {/* Key Value Props as Visual Clickable Bullets */}
                            <motion.div
                                variants={fadeInUp}
                                initial="hidden"
                                animate="visible"
                                transition={{ delay: 0.25 }}
                                className="flex flex-wrap gap-2 sm:gap-2.5 mb-8"
                            >
                                {[
                                    { icon: <FaBriefcase />, text: "Practical Skills", link: "/programs" },
                                    { icon: <FaRocket />, text: "Entrepreneurial Mindsets", link: "/courses" },
                                    { icon: <FaLightbulb />, text: "Innovation Capacity", link: "/programs" },
                                    { icon: <FaLeaf />, text: "Sustainability Awareness", link: "/courses" }
                                ].map((item, idx) => (
                                    <motion.div
                                        key={idx}
                                        whileHover={{ scale: 1.06, y: -2 }}
                                        whileTap={{ scale: 0.95 }}
                                    >
                                        <Link
                                            to={item.link}
                                            className="flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 hover:border-accent/60 rounded-full px-3.5 sm:px-4 py-1.5 sm:py-2 shadow-sm transition-all duration-300 group cursor-pointer"
                                        >
                                            <span className="text-accent text-sm group-hover:scale-110 transition-transform">{item.icon}</span>
                                            <span className="text-white group-hover:text-accent font-bold text-xs transition-colors">{item.text}</span>
                                        </Link>
                                    </motion.div>
                                ))}
                            </motion.div>

                            {/* CTA Action Buttons */}
                            <motion.div
                                variants={fadeInUp}
                                initial="hidden"
                                animate="visible"
                                transition={{ delay: 0.35 }}
                                className="flex flex-wrap items-center gap-3 sm:gap-4"
                            >
                                <Link to="/apply" className="btn-accent !px-7 !py-3.5 !text-xs !rounded-xl flex items-center justify-center gap-2 shadow-xl hover:scale-105 transition-transform">
                                    Apply for Cohort <FaArrowRight />
                                </Link>
                                <Link to="/programs" className="px-6 py-3.5 text-xs font-bold border-2 border-white/20 text-white rounded-xl hover:bg-white/10 hover:border-white transition-all flex items-center justify-center gap-2 backdrop-blur-sm">
                                    Explore Programs <FaRocket />
                                </Link>
                            </motion.div>
                        </div>

                        {/* RIGHT COLUMN: Showcase Image */}
                        <div className="lg:col-span-6">
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                transition={{ delay: 0.2, duration: 0.8 }}
                                className="relative rounded-3xl sm:rounded-[36px] overflow-hidden border border-white/20 shadow-2xl shadow-black/50 group"
                            >
                                <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden bg-slate-900">
                                    <img
                                        src="/isse_hero_showcase.jpg"
                                        alt="Global Workforce Collaboration and Innovation at ISSE"
                                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/30 to-transparent" />

                                    {/* Floating Live Badge Top-Left */}
                                    <div className="absolute top-4 left-4 sm:top-5 sm:left-5 flex items-center gap-2 bg-slate-900/85 backdrop-blur-md border border-white/20 px-3.5 py-1.5 rounded-xl text-white shadow-lg">
                                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                                        <span className="text-xs font-bold">Global Innovation Cohorts</span>
                                    </div>

                                    {/* Floating Live Badge Top-Right */}
                                    <div className="hidden sm:flex absolute top-5 right-5 items-center gap-1.5 bg-accent/90 backdrop-blur-md text-primary font-black px-3 py-1.5 rounded-xl text-[11px] uppercase tracking-wider shadow-lg">
                                        <FaCertificate className="text-xs" /> TVET Aligned
                                    </div>

                                    {/* Bottom Stat Overlay Bar */}
                                    <div className="absolute bottom-0 inset-x-0 p-3.5 sm:p-5 bg-slate-950/80 backdrop-blur-md border-t border-white/10 grid grid-cols-3 gap-2 text-white text-center sm:text-left">
                                        <div className="flex items-center gap-2 sm:gap-2.5">
                                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-accent/20 flex items-center justify-center text-accent text-sm sm:text-base shrink-0">
                                                <FaGlobe />
                                            </div>
                                            <div>
                                                <div className="text-xs sm:text-sm font-black text-white">15+ Nations</div>
                                                <div className="text-[9px] sm:text-[10px] text-slate-400 font-semibold truncate">Global Network</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 sm:gap-2.5">
                                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-accent/20 flex items-center justify-center text-accent text-sm sm:text-base shrink-0">
                                                <FaCheck />
                                            </div>
                                            <div>
                                                <div className="text-xs sm:text-sm font-black text-white">92% Rate</div>
                                                <div className="text-[9px] sm:text-[10px] text-slate-400 font-semibold truncate">Transition</div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 sm:gap-2.5">
                                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-accent/20 flex items-center justify-center text-accent text-sm sm:text-base shrink-0">
                                                <FaUsers />
                                            </div>
                                            <div>
                                                <div className="text-xs sm:text-sm font-black text-white">10k+</div>
                                                <div className="text-[9px] sm:text-[10px] text-slate-400 font-semibold truncate">Learners</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    </div>
                </div>

                {/* Section Break Icon */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 text-white/40 animate-bounce pointer-events-none hidden sm:block">
                    <FaArrowDown className="text-lg" />
                </div>
            </section>

            {/* 2. WHY ISSE EXISTS */}
            <section className="py-16 sm:py-24 bg-slate-50 relative overflow-hidden">
                <div className="container mx-auto px-4 sm:px-6 relative z-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-14 items-center">
                        <motion.div
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            variants={staggerContainer}
                            className="lg:col-span-6"
                        >
                            <motion.span variants={fadeInUp} className="text-accent font-bold tracking-widest uppercase text-xs sm:text-sm mb-3 block">
                                The Context
                            </motion.span>
                            <motion.h2 variants={fadeInUp} className="text-3xl sm:text-5xl font-black text-primary mb-6 leading-tight">
                                The Skills Gap Is Real — <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">and It's Global.</span>
                            </motion.h2>

                            {/* Visual Stats */}
                            <motion.div variants={fadeInUp} className="grid grid-cols-2 gap-3 sm:gap-4 mb-6">
                                <div className="bg-white p-5 sm:p-6 rounded-2xl border-2 border-accent/20 hover:border-accent transition-all shadow-sm">
                                    <div className="text-3xl sm:text-4xl font-black text-accent mb-1"><Counter from={0} to={75} />%</div>
                                    <div className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-wide">Skills Mismatch Globally</div>
                                </div>
                                <div className="bg-white p-5 sm:p-6 rounded-2xl border-2 border-primary/20 hover:border-primary transition-all shadow-sm">
                                    <div className="text-3xl sm:text-4xl font-black text-primary mb-1"><Counter from={0} to={10} />+</div>
                                    <div className="text-[10px] sm:text-xs font-bold text-slate-600 uppercase tracking-wide">Year Curriculum Lag</div>
                                </div>
                            </motion.div>

                            {/* Key Points */}
                            <motion.div variants={fadeInUp} className="space-y-3.5 mb-6 text-sm sm:text-base">
                                <div className="flex items-start gap-3 bg-white p-4 rounded-2xl border border-slate-200/70 shadow-sm">
                                    <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                        <div className="w-2 h-2 rounded-full bg-accent" />
                                    </div>
                                    <p className="text-slate-700 font-semibold text-xs sm:text-sm">Education systems produce graduates whose skills don't align with modern labor markets.</p>
                                </div>
                                <div className="flex items-start gap-3 bg-white p-4 rounded-2xl border border-slate-200/70 shadow-sm">
                                    <div className="w-5 h-5 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                                        <div className="w-2 h-2 rounded-full bg-accent" />
                                    </div>
                                    <p className="text-slate-700 font-semibold text-xs sm:text-sm">Millions remain unprepared for meaningful work despite higher education access.</p>
                                </div>
                            </motion.div>

                            <motion.div variants={fadeInUp} className="bg-gradient-to-br from-primary to-slate-900 p-6 sm:p-8 rounded-3xl shadow-xl text-white">
                                <div className="flex items-center gap-3 mb-2.5">
                                    <FaBullseye className="text-accent text-xl" />
                                    <h4 className="text-lg sm:text-xl font-bold text-white">Our Mission</h4>
                                </div>
                                <p className="font-medium text-xs sm:text-sm leading-relaxed text-slate-300">
                                    Bridge the gap with practical, industry-aligned training that builds entrepreneurial mindsets for a rapidly changing world.
                                </p>
                            </motion.div>
                        </motion.div>

                        {/* Interactive Visual Showcase Card */}
                        <motion.div
                            initial={{ opacity: 0, x: 30 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.8 }}
                            className="lg:col-span-6 space-y-6"
                        >
                            <div className="relative rounded-3xl sm:rounded-[36px] overflow-hidden shadow-premium border border-slate-200 bg-white group">
                                <div className="relative aspect-[4/3] w-full overflow-hidden">
                                    <img
                                        src="/isse_skills_gap.jpg"
                                        alt="Interactive Vocational and Digital Skills Workshop at ISSE"
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

                                    {/* Floating Tag */}
                                    <div className="absolute top-4 left-4 bg-primary/90 backdrop-blur-md text-white px-3.5 py-1.5 rounded-full text-xs font-bold border border-white/20 shadow-md flex items-center gap-2">
                                        <FaChalkboardUser className="text-accent" /> TVET & Vocational Labs
                                    </div>

                                    {/* Overlay Caption */}
                                    <div className="absolute bottom-4 inset-x-4 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-white">
                                        <h4 className="font-bold text-sm sm:text-base text-white mb-1">Experiential Competency-Based Learning</h4>
                                        <p className="text-[11px] sm:text-xs text-slate-200 font-medium">Shifting from pure memorisation to hands-on problem solving and industry equipment mastery.</p>
                                    </div>
                                </div>
                            </div>

                            {/* 4 Core Global Challenges Grid */}
                            <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                {[
                                    { icon: <FaBookOpen />, title: "Curriculum Lag", text: "Curricula lagging dynamic industry demand" },
                                    { icon: <FaUserGraduate />, title: "Credential Focus", text: "Degrees over demonstrable practical skills" },
                                    { icon: <FaBriefcase />, title: "Skills Mismatch", text: "Qualifications disconnected from jobs" },
                                    { icon: <FaLightbulb />, title: "Innovation Deficit", text: "Lack of structured problem solving" }
                                ].map((item, idx) => (
                                    <div key={idx} className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-start gap-3 group hover:border-accent hover:shadow-md transition-all">
                                        <div className="w-9 h-9 rounded-xl bg-slate-100 text-accent flex items-center justify-center text-base shrink-0 group-hover:bg-accent group-hover:text-white transition-colors">
                                            {item.icon}
                                        </div>
                                        <div>
                                            <h5 className="font-bold text-primary text-xs sm:text-sm">{item.title}</h5>
                                            <p className="text-[10px] sm:text-xs text-slate-500 font-semibold">{item.text}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* 3. OUR CORE PILLARS (With Thematic Visual Cards) */}
            <section id="pillars" className="py-16 sm:py-24 bg-white relative">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="text-center mb-12 sm:mb-16 max-w-3xl mx-auto">
                        <span className="text-accent font-bold tracking-[0.3em] uppercase text-xs mb-3 block">
                            Strategic Framework
                        </span>
                        <motion.h2
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            className="text-3xl sm:text-5xl font-black text-primary mb-4"
                        >
                            Our Core Pillars
                        </motion.h2>
                        <motion.p
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: 0.1 }}
                            className="text-slate-500 text-sm sm:text-lg font-medium"
                        >
                            We structure our impact through four integrated workforce dimensions.
                        </motion.p>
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
                                icon: <FaCommentDots />,
                                image: "/isse_pillar_softskills.jpg",
                                tag: "Leadership & Communication",
                                title: "Soft Skills for the Modern World",
                                items: ["Active Communication", "Empathetic Leadership", "Emotional Intelligence", "Workplace Ethics"]
                            },
                            {
                                icon: <FaBriefcase />,
                                image: "/isse_pillar_employability.jpg",
                                tag: "Career Acceleration",
                                title: "Employability & Career Readiness",
                                items: ["Personal Branding", "Interview Preparation", "Remote Work Skills", "Digital Professionalism"]
                            },
                            {
                                icon: <FaRocket />,
                                image: "/isse_pillar_entrepreneurship.jpg",
                                tag: "Venture & Trade",
                                title: "Entrepreneurship & Innovation",
                                items: ["Opportunity Discovery", "Business Model Design", "Design Thinking", "Cross-Border Trade"]
                            },
                            {
                                icon: <FaLeaf />,
                                image: "/isse_pillar_sustainability.jpg",
                                tag: "Green Economy",
                                title: "Climate Action & Sustainable Futures",
                                items: ["Climate Literacy", "Renewable & Green Skills", "Circular Economy", "Sustainable Enterprise"]
                            }
                        ].map((pillar, idx) => (
                            <motion.div
                                key={idx}
                                variants={fadeInUp}
                                className="group rounded-3xl bg-slate-50 border border-slate-200/80 hover:bg-white hover:shadow-xl hover:-translate-y-1.5 transition-all duration-500 flex flex-col justify-between overflow-hidden shadow-sm"
                            >
                                <div>
                                    {/* Pillar Visual Header */}
                                    <div className="relative h-48 sm:h-52 w-full overflow-hidden">
                                        <img
                                            src={pillar.image}
                                            alt={pillar.title}
                                            className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/30 to-transparent" />

                                        {/* Badge */}
                                        <div className="absolute top-3.5 left-3.5 flex items-center gap-1.5 bg-slate-900/80 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-bold text-accent border border-white/10">
                                            {pillar.icon}
                                            <span>{pillar.tag}</span>
                                        </div>
                                    </div>

                                    {/* Card Content */}
                                    <div className="p-6 sm:p-7">
                                        <h3 className="text-lg sm:text-xl font-bold text-primary mb-3 leading-tight min-h-[2.5rem] group-hover:text-accent transition-colors">
                                            {pillar.title}
                                        </h3>
                                        <div className="w-10 h-1 bg-accent/40 mb-4 group-hover:w-full transition-all duration-500" />
                                        <ul className="space-y-2 mb-4">
                                            {pillar.items.map((item, i) => (
                                                <li key={i} className="text-slate-600 text-xs sm:text-sm flex items-start gap-2 font-medium">
                                                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                                                    {item}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>

                                <div className="p-6 sm:p-7 pt-0">
                                    <Link
                                        to="/programs"
                                        className="text-[11px] font-black uppercase tracking-wider text-accent group-hover:text-primary flex items-center justify-between transition-colors pt-3 border-t border-slate-200"
                                    >
                                        <span>Explore Program Track</span>
                                        <FaArrowRight className="group-hover:translate-x-1 transition-transform" />
                                    </Link>
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* 4. WHO WE SERVE (With Photographic Cards) */}
            <section className="py-16 sm:py-24 bg-primary text-white relative overflow-hidden">
                <div className="container mx-auto px-4 sm:px-6 relative z-10">
                    <motion.div
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={{ once: true }}
                        className="text-center mb-12 sm:mb-16"
                    >
                        <span className="text-accent font-bold tracking-[0.3em] uppercase text-xs mb-3 block">
                            Target Audiences
                        </span>
                        <h2 className="text-3xl sm:text-5xl font-black mb-4 text-white">Who We Serve</h2>
                        <p className="text-slate-300 max-w-2xl mx-auto text-sm sm:text-lg font-semibold">Connecting stakeholders across education, enterprise & employment</p>
                    </motion.div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                        {[
                            {
                                icon: <FaUserGraduate />,
                                image: "/isse_audience_learners.jpg",
                                category: "Individuals & Cohorts",
                                title: "Learners & Young Professionals",
                                points: [
                                    "Students & graduates seeking employment",
                                    "Aspiring cross-border entrepreneurs",
                                    "Mid-career switchers & upskillers"
                                ],
                                benefit: "Gain practical skills, confidence & global exposure"
                            },
                            {
                                icon: <FaChalkboardUser />,
                                image: "/isse_audience_educators.jpg",
                                category: "Universities & TVET",
                                title: "Educators & Institutions",
                                points: [
                                    "Universities & technical colleges",
                                    "Vocational & TVET training centers",
                                    "National curriculum co-developers"
                                ],
                                benefit: "Offer industry-aligned programs & co-designed training"
                            },
                            {
                                icon: <FaHandshake />,
                                image: "/isse_audience_partners.jpg",
                                category: "Enterprises & Donors",
                                title: "Partners & Organizations",
                                points: [
                                    "Bilateral donors & multilateral funders",
                                    "Global employers & corporate recruiters",
                                    "NGOs & public workforce ministries"
                                ],
                                benefit: "Deliver measurable impact & workforce-ready talent"
                            }
                        ].map((card, idx) => (
                            <motion.div
                                key={idx}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: idx * 0.15 }}
                                className="bg-white/5 border border-white/10 rounded-3xl sm:rounded-[36px] hover:bg-white/10 transition-all duration-500 backdrop-blur-sm group flex flex-col justify-between overflow-hidden shadow-xl"
                            >
                                <div>
                                    {/* Image Container */}
                                    <div className="relative h-48 sm:h-52 w-full overflow-hidden">
                                        <img
                                            src={card.image}
                                            alt={card.title}
                                            className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/40 to-transparent" />

                                        <div className="absolute top-4 left-4 bg-primary/90 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-bold text-accent border border-white/10 flex items-center gap-2">
                                            {card.icon}
                                            <span>{card.category}</span>
                                        </div>
                                    </div>

                                    {/* Content */}
                                    <div className="p-6 sm:p-8">
                                        <h3 className="text-xl sm:text-2xl font-bold mb-4 text-white group-hover:text-accent transition-colors">{card.title}</h3>

                                        <ul className="space-y-2.5 mb-6">
                                            {card.points.map((point, i) => (
                                                <li key={i} className="flex items-start gap-2 text-slate-300 font-semibold text-xs sm:text-sm">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0 mt-1.5" />
                                                    {point}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>

                                <div className="p-6 sm:p-8 pt-0">
                                    <div className="pt-4 border-t border-white/10">
                                        <div className="flex items-center gap-2 mb-1">
                                            <FaArrowRight className="text-accent text-xs" />
                                            <span className="text-[10px] font-bold text-accent uppercase tracking-widest">Key Value</span>
                                        </div>
                                        <p className="text-xs sm:text-sm font-semibold text-slate-200">{card.benefit}</p>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 5. SUCCESS STORIES */}
            <section className="py-16 sm:py-24 bg-slate-50 overflow-hidden">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-12 sm:mb-16 gap-6">
                        <div className="max-w-2xl">
                            <span className="text-accent font-bold tracking-[0.3em] uppercase text-xs mb-3 block">Voices of Impact</span>
                            <h3 className="text-3xl sm:text-5xl font-black text-primary tracking-tight">Success <span className="text-slate-400 italic">Stories.</span></h3>
                        </div>
                        <Link to="/stories" className="btn-outline border-primary/20 text-primary hover:bg-primary hover:text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 text-xs uppercase tracking-wider group">
                            View All Stories <FaArrowRight className="group-hover:translate-x-1 transition-transform" />
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
                        {homeStories.map((story, i) => (
                            <motion.div
                                key={i}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.1 }}
                                className="bg-white p-6 sm:p-8 rounded-3xl sm:rounded-[36px] shadow-sm border border-slate-100 group hover:shadow-xl transition-all duration-500 flex flex-col justify-between cursor-pointer"
                                onClick={() => setActiveStoryModal(story)}
                            >
                                <div>
                                    <div className="flex items-center gap-4 mb-6">
                                        <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-md flex-shrink-0 border-2 border-accent/20">
                                            <img src={story.image} alt={story.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-primary text-base">{story.name}</h4>
                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                <CountryFlag country={story.country} size="sm" />
                                                <span className="text-accent text-[10px] font-black uppercase tracking-wider">{story.location}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <p className="text-slate-600 font-medium italic leading-relaxed text-xs sm:text-sm mb-6">"{story.quote}"</p>
                                </div>
                                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-accent uppercase tracking-wider">Read Full Case Study</span>
                                    <FaArrowRight className="text-accent text-xs group-hover:translate-x-1 transition-transform" />
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 6. CALL TO ACTION */}
            <section className="py-16 sm:py-24 bg-white">
                <div className="container mx-auto px-4 sm:px-6">
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="rounded-3xl sm:rounded-[50px] bg-gradient-to-br from-primary to-slate-900 p-8 sm:p-16 md:p-20 text-center text-white relative overflow-hidden shadow-2xl shadow-primary/30"
                    >
                        <div className="relative z-10 max-w-3xl mx-auto">
                            <span className="text-accent font-bold tracking-[0.3em] uppercase text-xs mb-4 inline-block bg-accent/10 px-4 py-1.5 rounded-full border border-accent/20">
                                Start Your Journey
                            </span>
                            <h2 className="text-3xl sm:text-5xl md:text-6xl font-black mb-6 font-sans text-white leading-tight">
                                Ready to build <span className="text-accent">future-ready</span> skills?
                            </h2>
                            <p className="text-slate-300 text-sm sm:text-lg max-w-xl mx-auto mb-8 font-medium">
                                Reserve your place in our upcoming global cohorts or partner with us to transform workforce education in your institution.
                            </p>

                            <div className="flex flex-col sm:flex-row justify-center gap-4 mt-6">
                                <Link to="/apply" className="btn-accent px-8 py-4 flex items-center justify-center gap-3 text-xs sm:text-sm shadow-xl shadow-accent/20">
                                    <FaUserGraduate /> Apply for Registration
                                </Link>
                                <Link to="/partnerships" className="px-8 py-4 bg-white/10 hover:bg-white/20 rounded-2xl font-bold backdrop-blur-sm transition-all flex items-center justify-center gap-3 text-xs sm:text-sm border border-white/15">
                                    <FaHandshake /> Become a Partner
                                </Link>
                                <Link to="/contact-us" className="px-8 py-4 bg-transparent border border-white/30 hover:bg-white/5 rounded-2xl font-bold transition-all flex items-center justify-center gap-3 text-xs sm:text-sm">
                                    <FaCommentDots /> Talk to Us
                                </Link>
                            </div>
                        </div>

                        {/* Background Decorations */}
                        <div className="absolute top-0 left-0 w-64 h-64 bg-accent/15 blur-[90px] rounded-full pointer-events-none" />
                        <div className="absolute bottom-0 right-0 w-80 h-80 bg-blue-500/15 blur-[90px] rounded-full pointer-events-none" />
                    </motion.div>
                </div>
            </section>

            {/* Story Detail Modal */}
            <StoryDetailModal
                story={activeStoryModal}
                isOpen={!!activeStoryModal}
                onClose={() => setActiveStoryModal(null)}
            />
        </Layout>
    );
};

export default Homepage;
