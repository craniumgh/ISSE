import React, { useState, useMemo } from "react";
import Layout from "../component/Layout";
import { motion, AnimatePresence } from "framer-motion";
import {
    HiOutlineDocumentText,
    HiOutlineGlobeAlt,
    HiOutlineLightBulb,
    HiOutlineBeaker,
    HiOutlineArrowNarrowRight,
    HiOutlineMicrophone,
    HiOutlineSearch,
    HiX,
    HiOutlineFilter,
    HiOutlineClock,
    HiOutlineCalendar,
    HiOutlineUserCircle,
    HiChevronRight,
    HiChevronDown,
    HiOutlineSparkles,
    HiOutlineEye
} from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";
import { Link } from "react-router-dom";
import { allResearch, researchCategories } from "../data/researchData";
import ResearchDetailModal from "../component/ResearchDetailModal";

const ResearchPolicy = () => {
    usePageMetadata("researchPolicy");
    const [activeResearch, setActiveResearch] = useState(null);
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");

    // Dynamic Filter for Research & Policy Briefs
    const filteredResearch = useMemo(() => {
        return allResearch.filter((item) => {
            const matchesCategory =
                selectedCategory === "All" || item.category === selectedCategory;
            const matchesSearch =
                searchQuery.trim() === "" ||
                item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.badge && item.badge.toLowerCase().includes(searchQuery.toLowerCase())) ||
                (item.keyFindings && item.keyFindings.some((k) => k.toLowerCase().includes(searchQuery.toLowerCase())));

            return matchesCategory && matchesSearch;
        });
    }, [selectedCategory, searchQuery]);

    const scrollToPublications = () => {
        const elem = document.getElementById("publications-section");
        if (elem) {
            elem.scrollIntoView({ behavior: "smooth" });
        }
    };

    const fadeInUp = {
        hidden: { opacity: 0, y: 25 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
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

    return (
        <Layout>
            {/* Compact Hero Section */}
            <section className="relative pt-28 sm:pt-36 pb-12 sm:pb-16 bg-primary overflow-hidden text-center">
                <div className="container mx-auto px-4 sm:px-6 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="max-w-3xl mx-auto"
                    >
                        <span className="text-accent font-bold tracking-[0.25em] uppercase text-xs mb-3 inline-block bg-white/5 border border-white/10 px-3.5 py-1 rounded-full backdrop-blur-sm">
                            Evidence-Based Insights & Policy
                        </span>
                        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-4 leading-tight tracking-tight">
                            Research & <span className="text-accent italic">Policy Briefs</span>
                        </h1>
                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mx-auto font-medium">
                            Empirical labour market research, TVET competency benchmarks, and policy frameworks shaping the 21st-century global workforce.
                        </p>
                    </motion.div>
                </div>

                {/* Decorative Elements */}
                <div className="absolute inset-0 w-full h-full opacity-20 pointer-events-none mix-blend-screen">
                    <motion.img
                        initial={{ opacity: 0, scale: 1.05 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 1.2 }}
                        src="/isse_research_hero.png"
                        alt="Research Background"
                        className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-primary/85" />
                </div>
                <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_center,rgba(197,160,89,0.05)_0%,transparent_70%)]" />
            </section>

            {/* Filter & Search Bar Section */}
            <section
                id="publications-section"
                className="py-8 bg-slate-50 border-b border-slate-200/80 sticky top-[72px] z-30 backdrop-blur-md bg-slate-50/95 scroll-mt-20"
            >
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        {/* Search Input */}
                        <div className="relative w-full md:w-80">
                            <HiOutlineSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search papers, authors, topics..."
                                className="w-full pl-11 pr-10 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all shadow-sm"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                    aria-label="Clear search"
                                >
                                    <HiX className="text-base" />
                                </button>
                            )}
                        </div>

                        {/* Category Filter Pills */}
                        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none">
                            <div className="flex items-center gap-1 text-xs font-bold text-slate-400 mr-1 shrink-0 hidden lg:flex">
                                <HiOutlineFilter className="text-accent" /> Categories:
                            </div>
                            {researchCategories.map((cat) => (
                                <button
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 shrink-0 ${
                                        selectedCategory === cat
                                            ? "bg-primary text-white shadow-md shadow-primary/20 scale-[1.02]"
                                            : "bg-white text-slate-600 hover:bg-slate-200/80 border border-slate-200/60"
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Results Counter & Active Filter Reset */}
                    <div className="flex items-center justify-between mt-3 text-xs text-slate-500 font-semibold">
                        <span>
                            Showing <strong className="text-primary font-bold">{filteredResearch.length}</strong> {filteredResearch.length === 1 ? "publication" : "publications"}
                            {selectedCategory !== "All" && ` in ${selectedCategory}`}
                            {searchQuery && ` matching "${searchQuery}"`}
                        </span>
                        {(selectedCategory !== "All" || searchQuery) && (
                            <button
                                onClick={() => {
                                    setSelectedCategory("All");
                                    setSearchQuery("");
                                }}
                                className="text-accent hover:underline font-bold text-[11px]"
                            >
                                Reset Filters
                            </button>
                        )}
                    </div>
                </div>
            </section>

            {/* Research Papers Grid */}
            <section className="py-12 sm:py-20 bg-white">
                <div className="container mx-auto px-4 sm:px-6">
                    {filteredResearch.length === 0 ? (
                        <div className="text-center py-20 max-w-md mx-auto space-y-4">
                            <div className="w-16 h-16 rounded-2xl bg-accent/10 text-accent flex items-center justify-center text-3xl mx-auto">
                                <HiOutlineSearch />
                            </div>
                            <h3 className="text-xl font-black text-primary">No Research Papers Found</h3>
                            <p className="text-slate-500 text-sm">
                                We couldn't find any publications matching your current filter or search criteria.
                            </p>
                            <button
                                onClick={() => {
                                    setSelectedCategory("All");
                                    setSearchQuery("");
                                }}
                                className="btn-accent !py-2.5 !px-6 text-xs"
                            >
                                Reset Search
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            <AnimatePresence>
                                {filteredResearch.map((item) => (
                                    <motion.div
                                        key={item.id}
                                        layout
                                        variants={fadeInUp}
                                        initial="hidden"
                                        animate="visible"
                                        exit={{ opacity: 0, scale: 0.95 }}
                                        className="group bg-white rounded-3xl border border-slate-100 hover:border-accent/40 shadow-xl shadow-slate-100 hover:shadow-2xl hover:shadow-accent/10 transition-all duration-300 flex flex-col justify-between overflow-hidden"
                                    >
                                        {/* Contextual Matching Image Banner */}
                                        <div className="relative h-48 sm:h-52 overflow-hidden bg-slate-100">
                                            <img
                                                src={item.image || "/isse_skills_gap.jpg"}
                                                alt={item.title}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/30 to-transparent" />

                                            {/* Header Tags */}
                                            <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 flex-wrap">
                                                <span className="text-[10px] font-black uppercase tracking-wider text-accent bg-primary/95 px-3 py-1 rounded-full border border-accent/30 backdrop-blur-sm">
                                                    {item.category}
                                                </span>
                                                {item.badge && (
                                                    <span className="text-[10px] font-bold text-slate-200 bg-white/15 px-2.5 py-1 rounded-full backdrop-blur-sm">
                                                        {item.badge}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Read Time & Date overlay */}
                                            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-[11px] font-bold">
                                                <span className="flex items-center gap-1.5 bg-black/40 px-2.5 py-1 rounded-lg backdrop-blur-sm">
                                                    <HiOutlineClock className="text-accent text-sm" /> {item.readTime}
                                                </span>
                                                <span className="flex items-center gap-1.5 bg-black/40 px-2.5 py-1 rounded-lg backdrop-blur-sm">
                                                    <HiOutlineCalendar className="text-accent text-sm" /> {item.date}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Card Body */}
                                        <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-4">
                                            <div className="space-y-3">
                                                {/* Author */}
                                                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                                                    <HiOutlineUserCircle className="text-accent text-base shrink-0" />
                                                    <span className="truncate">{item.author}</span>
                                                </div>

                                                {/* Title */}
                                                <h3 className="text-lg sm:text-xl font-black text-primary group-hover:text-accent transition-colors leading-snug tracking-tight">
                                                    {item.title}
                                                </h3>

                                                {/* Summary */}
                                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium line-clamp-3">
                                                    {item.summary}
                                                </p>

                                                {/* Key Finding Preview */}
                                                {item.keyFindings && item.keyFindings.length > 0 && (
                                                    <div className="p-3.5 rounded-2xl bg-slate-50 border-l-2 border-accent text-[11px] text-slate-600 font-medium leading-relaxed italic">
                                                        "{item.keyFindings[0]}"
                                                    </div>
                                                )}
                                            </div>

                                            {/* Action Buttons */}
                                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                                <button
                                                    onClick={() => setActiveResearch(item)}
                                                    className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-primary hover:text-accent transition-colors group/btn cursor-pointer"
                                                >
                                                    <HiOutlineSparkles className="text-accent text-base" />
                                                    <span>Read Full Paper</span>
                                                    <HiChevronRight className="group-hover/btn:translate-x-1 transition-transform" />
                                                </button>
                                                <button
                                                    onClick={() => setActiveResearch(item)}
                                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-accent hover:underline cursor-pointer"
                                                >
                                                    <HiOutlineEye className="text-sm" />
                                                    <span>View Details</span>
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    )}
                </div>
            </section>

            {/* Strategic Research Areas */}
            <section className="py-16 sm:py-24 bg-slate-50 border-t border-slate-200/60">
                <div className="container mx-auto px-6">
                    <div className="text-center mb-16 max-w-3xl mx-auto space-y-3">
                        <h2 className="text-accent font-bold tracking-[0.3em] uppercase text-xs">Research Vectors</h2>
                        <h3 className="text-3xl sm:text-4xl md:text-5xl font-black text-primary tracking-tight leading-tight">
                            Strategic Focus Areas
                        </h3>
                    </div>

                    <motion.div
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true }}
                        variants={staggerContainer}
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
                    >
                        {[
                            { title: "Labour Market Analysis", desc: "Granular skills gap studies to identify immediate and future workforce needs.", icon: <HiOutlineBeaker />, focus: "FOCUS 01" },
                            { title: "Curriculum Innovation", desc: "Developing next-generation programs that integrate soft skills with technical pathways.", icon: <HiOutlineLightBulb />, focus: "FOCUS 02" },
                            { title: "International Standards", desc: "Benchmarking global standards in workforce development and TVET modularization.", icon: <HiOutlineGlobeAlt />, focus: "FOCUS 03" },
                            { title: "Policy Frameworks", desc: "Evidence-based guidance for policymakers on inclusive and sustainable employment.", icon: <HiOutlineDocumentText />, focus: "FOCUS 04" }
                        ].map((item, i) => (
                            <motion.div
                                key={i}
                                variants={fadeInUp}
                                className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-100 shadow-lg shadow-slate-100 hover:border-accent/40 transition-all duration-300 space-y-4"
                            >
                                <div className="w-12 h-12 rounded-2xl bg-accent/10 text-accent flex items-center justify-center text-2xl">
                                    {item.icon}
                                </div>
                                <span className="text-accent text-[10px] font-black uppercase tracking-[0.25em] block">{item.focus}</span>
                                <h4 className="text-lg font-black text-primary tracking-tight">{item.title}</h4>
                                <p className="text-slate-500 text-xs sm:text-sm font-medium leading-relaxed">{item.desc}</p>
                            </motion.div>
                        ))}
                    </motion.div>

                    {/* Collaboration CTA */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="bg-primary rounded-3xl sm:rounded-[48px] p-8 sm:p-14 text-center relative overflow-hidden group shadow-3xl shadow-primary/20 mt-16 max-w-4xl mx-auto"
                    >
                        <div className="relative z-10 max-w-2xl mx-auto space-y-6">
                            <HiOutlineMicrophone className="text-accent text-5xl mx-auto group-hover:scale-110 transition-transform duration-500" />
                            <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">Collaborate on Research & Policy</h2>
                            <p className="text-slate-300 text-sm sm:text-base font-medium leading-relaxed">
                                Join our network of academic, government, and industry partners. We co-publish high-impact policy papers and labor market intelligence.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-2">
                                <Link to="/contact-us" className="btn-accent !py-3.5 !px-8 text-xs inline-flex items-center justify-center gap-2 group">
                                    <span>Collaborate on Research</span>
                                    <HiOutlineArrowNarrowRight className="group-hover:translate-x-1 transition-transform" />
                                </Link>
                                <button
                                    onClick={scrollToPublications}
                                    className="px-8 py-3.5 rounded-2xl border border-white/30 text-white font-bold text-xs uppercase tracking-wider hover:bg-white/10 hover:border-white/50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <span>View Publications</span>
                                    <HiChevronDown className="text-base" />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Research Detail Reader Modal */}
            <ResearchDetailModal
                research={activeResearch}
                isOpen={!!activeResearch}
                onClose={() => setActiveResearch(null)}
            />
        </Layout>
    );
};

export default ResearchPolicy;
