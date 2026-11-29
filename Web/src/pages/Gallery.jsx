import React, { useState, useEffect } from "react";
import Layout from "../component/Layout";
import { motion, AnimatePresence } from "framer-motion";
import { usePageMetadata } from "../hooks/usePageMetadata";
import { HiX, HiOutlineArrowsExpand } from "react-icons/hi";

const Gallery = () => {
    usePageMetadata("gallery");
    const [activeCategory, setActiveCategory] = useState("All");
    const [selectedImage, setSelectedImage] = useState(null);

    // Close lightbox on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") setSelectedImage(null);
        };
        if (selectedImage) {
            window.addEventListener("keydown", handleKeyDown);
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = "unset";
        };
    }, [selectedImage]);

    const galleryItems = [
        { src: "/isse_hero_showcase.jpg", title: "Global Innovation & Cohort Lab", category: "Global" },
        { src: "/isse_skills_gap.jpg", title: "Vocational & TVET Practical Hub", category: "Workshops" },
        { src: "/isse_pillar_softskills.jpg", title: "Soft Skills & Communication Workshop", category: "Leadership" },
        { src: "/isse_pillar_employability.jpg", title: "Executive Interview & Career Readiness", category: "Leadership" },
        { src: "/isse_pillar_entrepreneurship.jpg", title: "Design Thinking & Venture Sprints", category: "Innovation" },
        { src: "/isse_pillar_sustainability.jpg", title: "Green Technology & Solar Planning", category: "TVET" },
        { src: "/isse_audience_learners.jpg", title: "Global Student Cohort Collaboration", category: "Workshops" },
        { src: "/isse_audience_educators.jpg", title: "Modern TVET Applied Lecture Hall", category: "TVET" },
        { src: "/isse_audience_partners.jpg", title: "International Workforce Summit", category: "Global" },
        { src: "/mockup_3.jpg", title: "Workforce Upskilling Cohort", category: "Workshops" },
        { src: "/mockup_5.jpg", title: "SME Trade & Export Acceleration", category: "Innovation" },
        { src: "/mockup_66.jpg", title: "University Partner Alignment", category: "Global" }
    ];

    const categories = ["All", "Workshops", "Innovation", "Leadership", "TVET", "Global"];

    const filteredItems = activeCategory === "All"
        ? galleryItems
        : galleryItems.filter(item => item.category === activeCategory);

    const fadeInUp = {
        hidden: { opacity: 0, y: 20 },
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
                            Visual Journey
                        </span>
                        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-4 leading-tight tracking-tight">
                            ISSE <span className="text-accent italic">Gallery</span>
                        </h1>
                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mx-auto font-medium mb-6">
                            Capturing moments of growth, hands-on training, global partnerships, and workforce transformation.
                        </p>

                        {/* Category Filter Pills */}
                        <div className="flex flex-wrap justify-center gap-2">
                            {categories.map((category) => (
                                <button
                                    key={category}
                                    onClick={() => setActiveCategory(category)}
                                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all duration-300 cursor-pointer ${
                                        activeCategory === category
                                            ? "bg-accent text-primary shadow-md shadow-accent/20 scale-105"
                                            : "bg-white/5 border border-white/10 text-slate-300 hover:bg-white/15 hover:text-white"
                                    }`}
                                >
                                    {category}
                                </button>
                            ))}
                        </div>
                    </motion.div>
                </div>

                {/* Subtle Glows */}
                <div className="absolute top-0 right-0 w-72 h-72 bg-accent/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
            </section>

            {/* Gallery Grid */}
            <section className="py-12 sm:py-20 bg-slate-50">
                <div className="container mx-auto px-4 sm:px-6">
                    <motion.div
                        layout
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
                    >
                        <AnimatePresence>
                            {filteredItems.map((image, i) => (
                                <motion.div
                                    layout
                                    key={image.src + i}
                                    variants={fadeInUp}
                                    initial="hidden"
                                    animate="visible"
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ duration: 0.4 }}
                                    onClick={() => setSelectedImage(image)}
                                    className="group relative aspect-[4/3] sm:aspect-[4/3] bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl border border-slate-200/80 transition-all duration-500 cursor-pointer"
                                >
                                    <img
                                        src={image.src}
                                        alt={image.title}
                                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-primary/95 via-primary/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-400" />
                                    
                                    {/* Expand icon */}
                                    <div className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                                        <HiOutlineArrowsExpand className="text-sm" />
                                    </div>

                                    <div className="absolute bottom-4 inset-x-4 translate-y-3 group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all duration-400 p-4 rounded-2xl bg-primary/70 backdrop-blur-md border border-white/15">
                                        <span className="text-accent text-[10px] font-black uppercase tracking-widest block mb-1">
                                            {image.category}
                                        </span>
                                        <h3 className="text-white text-sm sm:text-base font-bold leading-snug">
                                            {image.title}
                                        </h3>
                                    </div>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    </motion.div>
                </div>
            </section>

            {/* Interactive Lightbox / Modal */}
            <AnimatePresence>
                {selectedImage && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 md:p-8">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setSelectedImage(null)}
                            className="fixed inset-0 bg-primary/90 backdrop-blur-md"
                        />

                        <motion.div
                            initial={{ opacity: 0, scale: 0.92, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: 20 }}
                            transition={{ duration: 0.3 }}
                            className="relative max-w-4xl w-full bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-white/20 z-10 my-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-black flex items-center justify-center">
                                <img
                                    src={selectedImage.src}
                                    alt={selectedImage.title}
                                    className="w-full h-full object-contain"
                                />
                                <button
                                    onClick={() => setSelectedImage(null)}
                                    className="absolute top-4 right-4 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors z-20 cursor-pointer"
                                    aria-label="Close image preview"
                                >
                                    <HiX className="text-2xl" />
                                </button>
                            </div>

                            <div className="p-5 sm:p-6 bg-slate-900 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/15 px-3 py-1 rounded-full border border-accent/30 inline-block mb-1.5">
                                        {selectedImage.category}
                                    </span>
                                    <h3 className="text-base sm:text-xl font-bold text-white">
                                        {selectedImage.title}
                                    </h3>
                                </div>
                                <button
                                    onClick={() => setSelectedImage(null)}
                                    className="px-6 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer self-start sm:self-auto"
                                >
                                    Close Preview
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </Layout>
    );
};

export default Gallery;
