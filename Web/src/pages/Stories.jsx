import React, { useState, useMemo } from "react";
import Layout from "../component/Layout";
import { motion, AnimatePresence } from "framer-motion";
import { FaQuoteLeft } from "react-icons/fa6";
import { HiChevronRight, HiOutlineSparkles, HiOutlineSearch, HiX, HiOutlineFilter } from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";
import StoryDetailModal from "../component/StoryDetailModal";
import { Link } from "react-router-dom";
import CountryFlag from "../component/CountryFlag";
import { allStories, storyCategories } from "../data/storiesData";

const Stories = () => {
    usePageMetadata("stories");
    const [activeStory, setActiveStory] = useState(null);
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");

    // Filter stories dynamically
    const filteredStories = useMemo(() => {
        return allStories.filter((story) => {
            const matchesCategory =
                selectedCategory === "All" || story.category === selectedCategory;
            const matchesSearch =
                searchQuery.trim() === "" ||
                story.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                story.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
                story.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
                story.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
                story.quote.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (story.program && story.program.toLowerCase().includes(searchQuery.toLowerCase()));

            return matchesCategory && matchesSearch;
        });
    }, [selectedCategory, searchQuery]);

    const fadeInUp = {
        hidden: { opacity: 0, y: 25 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } }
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
                            Real Impact Stories
                        </span>
                        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-4 leading-tight tracking-tight">
                            Impact & Success <span className="text-accent italic">Stories</span>
                        </h1>
                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-medium mx-auto max-w-xl">
                            Discover how ISSE graduates, entrepreneurs, and institutional partners across Africa, the UK, and Canada are transforming careers and industries.
                        </p>
                    </motion.div>
                </div>
            </section>

            {/* Filter & Search Bar Section */}
            <section className="py-8 bg-slate-50 border-b border-slate-200/80 sticky top-[72px] z-30 backdrop-blur-md bg-slate-50/95">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        {/* Search Input */}
                        <div className="relative w-full md:w-80">
                            <HiOutlineSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by name, country, skill..."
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
                            {storyCategories.map((cat) => (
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

                    {/* Results Counter & Active Filters indicator */}
                    <div className="flex items-center justify-between mt-3 text-xs text-slate-500 font-semibold">
                        <span>
                            Showing <strong className="text-primary font-bold">{filteredStories.length}</strong> {filteredStories.length === 1 ? "story" : "stories"}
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

            {/* Stories Grid */}
            <section className="py-12 sm:py-20 bg-white">
                <div className="container mx-auto px-4 sm:px-6">
                    {filteredStories.length === 0 ? (
                        <div className="text-center py-20 max-w-md mx-auto space-y-4">
                            <div className="w-16 h-16 rounded-2xl bg-accent/10 text-accent flex items-center justify-center text-3xl mx-auto">
                                <HiOutlineSearch />
                            </div>
                            <h3 className="text-xl font-black text-primary">No Stories Found</h3>
                            <p className="text-slate-500 text-sm">
                                We couldn't find any stories matching your current search or filter criteria. Try adjusting your filters.
                            </p>
                            <button
                                onClick={() => {
                                    setSelectedCategory("All");
                                    setSearchQuery("");
                                }}
                                className="btn-accent !py-2.5 !px-6 text-xs"
                            >
                                Clear All Filters
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            <AnimatePresence>
                                {filteredStories.map((story) => (
                                    <motion.div
                                        key={story.id || story.name}
                                        layout
                                        variants={fadeInUp}
                                        initial="hidden"
                                        animate="visible"
                                        exit={{ opacity: 0, scale: 0.95 }}
                                        className="group bg-white rounded-3xl border border-slate-100 hover:border-accent/40 shadow-xl shadow-slate-100 hover:shadow-2xl hover:shadow-accent/10 transition-all duration-300 flex flex-col overflow-hidden"
                                    >
                                        {/* Image & Impact Badge */}
                                        <div className="relative h-56 sm:h-64 overflow-hidden bg-slate-100">
                                            <img
                                                src={story.image}
                                                alt={story.name}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/30 to-transparent" />

                                            {/* Category Tag */}
                                            <span className="absolute top-4 left-4 text-[10px] font-black uppercase tracking-wider text-accent bg-primary/90 px-3 py-1 rounded-full border border-accent/30 backdrop-blur-sm">
                                                {story.category}
                                            </span>

                                            {/* Impact Pill */}
                                            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
                                                <div className="bg-accent text-primary text-xs font-black px-3 py-1.5 rounded-xl shadow-lg">
                                                    {story.impact}
                                                </div>
                                                {story.date && (
                                                    <span className="text-[10px] font-bold text-slate-300 bg-white/10 px-2.5 py-1 rounded-full backdrop-blur-sm">
                                                        {story.date}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Card Body */}
                                        <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                                            <div className="space-y-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-1.5">
                                                        <CountryFlag country={story.country} size="sm" />
                                                        <span className="text-xs font-bold text-slate-500">{story.location}</span>
                                                    </div>
                                                    <span className="text-[10px] font-black uppercase tracking-wider text-accent">
                                                        {story.role}
                                                    </span>
                                                </div>

                                                <h3 className="text-xl font-black text-primary group-hover:text-accent transition-colors tracking-tight">
                                                    {story.name}
                                                </h3>

                                                <p className="text-xs sm:text-sm text-slate-600 font-medium italic leading-relaxed line-clamp-3">
                                                    "{story.quote}"
                                                </p>
                                            </div>

                                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                                                <button
                                                    onClick={() => setActiveStory(story)}
                                                    className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-primary hover:text-accent transition-colors group/btn"
                                                >
                                                    <HiOutlineSparkles className="text-accent text-base" />
                                                    <span>Read Full Story</span>
                                                    <HiChevronRight className="group-hover/btn:translate-x-1 transition-transform" />
                                                </button>
                                                <Link
                                                    to="/apply"
                                                    className="text-[11px] font-bold text-slate-400 hover:text-primary transition-colors"
                                                >
                                                    Apply
                                                </Link>
                                            </div>
                                        </div>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    )}
                </div>
            </section>

            {/* Story Detail Modal */}
            <StoryDetailModal
                story={activeStory}
                isOpen={!!activeStory}
                onClose={() => setActiveStory(null)}
            />
        </Layout>
    );
};

export default Stories;
