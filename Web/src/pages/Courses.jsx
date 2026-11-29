import React, { useState } from "react";
import Layout from "../component/Layout";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
    HiOutlineClock,
    HiOutlineUserGroup,
    HiOutlineBadgeCheck,
    HiOutlineArrowRight,
    HiOutlineFilter,
    HiOutlineSearch,
    HiOutlineBookOpen,
    HiOutlineSparkles
} from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";
import { allCourses, courseCategories } from "../data/coursesData";
import CourseDetailModal from "../component/CourseDetailModal";
import { toast } from "react-toastify";

import isseApi from "../services/api";

const Courses = () => {
    usePageMetadata("courses");
    const navigate = useNavigate();

    const [selectedCategory, setSelectedCategory] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");
    const [activeCourseModal, setActiveCourseModal] = useState(null);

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

    // Filter courses based on category and search query
    const filteredCourses = allCourses.filter((course) => {
        const matchesCategory = selectedCategory === "All" || course.category === selectedCategory;
        const matchesSearch =
            course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            course.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
            course.category.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    const categoriesList = ["All", ...courseCategories.map((c) => c.category)];

    const [newsletterEmail, setNewsletterEmail] = useState("");
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [isSubmittingNews, setIsSubmittingNews] = useState(false);

    const handleNewsletterSubmit = async (e) => {
        e.preventDefault();
        if (!newsletterEmail || !/\S+@\S+\.\S+/.test(newsletterEmail)) {
            return;
        }
        setIsSubmittingNews(true);
        try {
            await isseApi.subscribeNewsletter(newsletterEmail.trim(), "courses_page");
            setIsSubscribed(true);
            toast.success("Thank you for subscribing to ISSE Global cohort announcements!");
            setNewsletterEmail("");
            setTimeout(() => setIsSubscribed(false), 5000);
        } catch (err) {
            console.error("Courses newsletter error:", err);
            toast.error(err.message || "Failed to subscribe. Please try again.");
        } finally {
            setIsSubmittingNews(false);
        }
    };

    return (
        <Layout>
            {/* Course Catalog & Filter Section */}
            <section className="pt-28 sm:pt-36 pb-16 sm:pb-24 bg-slate-50 min-h-screen">
                <div className="container mx-auto px-4 sm:px-6">
                    {/* Top Header & Search Bar */}
                    <div className="mb-10 sm:mb-12 pb-6 border-b border-slate-200/80">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-6">
                            <div>
                                <span className="text-xs font-black uppercase tracking-widest text-accent mb-2 block">
                                    Course Directory
                                </span>
                                <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-primary tracking-tight">
                                    Practical Pilot Courses
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1 max-w-xl">
                                    First-of-their-kind workforce readiness courses designed for global workplaces.
                                </p>
                            </div>
                            <Link to="/apply" className="btn-accent !px-6 !py-3 !text-xs !rounded-xl shrink-0">
                                Apply for Registration &rarr;
                            </Link>
                        </div>

                        {/* Search Bar */}
                        <div className="max-w-2xl relative">
                            <HiOutlineSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-lg" />
                            <input
                                type="text"
                                placeholder="Search courses, skills, or modules (e.g. Export, Leadership, Communication)..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-12 pr-16 py-3.5 rounded-2xl bg-white border border-slate-200 focus:border-accent outline-none text-xs sm:text-sm font-semibold text-primary placeholder:text-slate-400 shadow-sm transition-all"
                            />
                            {searchQuery && (
                                <button
                                    onClick={() => setSearchQuery("")}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-primary bg-slate-100 px-2.5 py-1 rounded-full cursor-pointer"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col lg:flex-row gap-8 lg:gap-12">
                        {/* Filters Sidebar */}
                        <aside className="lg:w-1/4 space-y-6">
                            {/* Category Filter Card */}
                            <motion.div
                                initial={{ opacity: 0, x: -20 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                viewport={{ once: true }}
                                className="p-6 sm:p-8 bg-white rounded-3xl border border-slate-100 shadow-sm"
                            >
                                <div className="flex items-center gap-3 text-primary font-bold mb-6">
                                    <HiOutlineFilter className="text-accent text-xl" />
                                    <h3 className="tracking-tight text-base sm:text-lg">Program Categories</h3>
                                </div>
                                <div className="flex flex-wrap lg:flex-col gap-2">
                                    {categoriesList.map((cat, i) => {
                                        const isSelected = selectedCategory === cat;
                                        const count =
                                            cat === "All"
                                                ? allCourses.length
                                                : allCourses.filter((c) => c.category === cat).length;

                                        return (
                                            <button
                                                key={i}
                                                onClick={() => setSelectedCategory(cat)}
                                                className={`w-full text-left px-4 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider flex items-center justify-between transition-all cursor-pointer ${
                                                    isSelected
                                                        ? "bg-primary text-white shadow-md"
                                                        : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                                                }`}
                                            >
                                                <span>{cat}</span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                                                        isSelected
                                                            ? "bg-accent text-primary"
                                                            : "bg-white text-slate-400"
                                                    }`}
                                                >
                                                    {count}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </motion.div>

                            {/* Direct Registration CTA Box */}
                            <motion.div
                                initial={{ opacity: 0, x: -20 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: 0.1 }}
                                className="p-6 sm:p-8 bg-gradient-to-br from-primary to-slate-900 rounded-3xl text-white relative overflow-hidden group shadow-xl"
                            >
                                <HiOutlineSparkles className="text-accent text-3xl mb-3 relative z-10" />
                                <h3 className="font-black text-xl mb-2 relative z-10 text-white">
                                    Cohort Registration
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-300 mb-6 relative z-10 font-medium leading-relaxed">
                                    Ready to enroll? Fill out the universal applicant form to reserve your seat in the next pilot cohort.
                                </p>
                                <Link
                                    to="/apply"
                                    className="btn-accent w-full text-xs py-3.5 relative z-10 block text-center shadow-lg shadow-accent/20"
                                >
                                    Apply for Enrollment &rarr;
                                </Link>
                                <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700 pointer-events-none" />
                            </motion.div>
                        </aside>

                        {/* Course Cards Grid */}
                        <div className="lg:w-3/4">
                            <div className="flex items-center justify-between mb-8 pb-4 border-b border-slate-200">
                                <div>
                                    <h2 className="text-2xl sm:text-3xl font-black text-primary tracking-tight">
                                        {selectedCategory === "All" ? "All Available Courses" : selectedCategory}
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
                                        Showing {filteredCourses.length} accredited pilot module{filteredCourses.length !== 1 ? "s" : ""}
                                    </p>
                                </div>
                            </div>

                            {filteredCourses.length === 0 ? (
                                <div className="bg-white rounded-3xl p-12 text-center border border-slate-100">
                                    <HiOutlineBookOpen className="text-accent text-5xl mx-auto mb-4" />
                                    <h3 className="text-xl font-black text-primary mb-2">No courses found</h3>
                                    <p className="text-slate-500 text-sm font-medium mb-6">
                                        Try adjusting your search keywords or select another category.
                                    </p>
                                    <button
                                        onClick={() => {
                                            setSelectedCategory("All");
                                            setSearchQuery("");
                                        }}
                                        className="btn-accent text-xs px-6 py-3 cursor-pointer"
                                    >
                                        Reset Filters
                                    </button>
                                </div>
                            ) : (
                                <motion.div
                                    initial="hidden"
                                    animate="visible"
                                    variants={staggerContainer}
                                    className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8"
                                >
                                    {filteredCourses.map((course) => (
                                        <motion.div
                                            key={course.id}
                                            variants={fadeInUp}
                                            className="group bg-white rounded-3xl sm:rounded-[36px] border border-slate-100 shadow-sm hover:shadow-2xl hover:border-accent/40 transition-all duration-500 flex flex-col justify-between overflow-hidden"
                                        >
                                            {/* Course Contextual Header Image */}
                                            <div className="relative h-44 sm:h-48 overflow-hidden bg-slate-100">
                                                <img
                                                    src={course.image || "/mockup_3.jpg"}
                                                    alt={course.title}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                                />
                                                <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/30 to-transparent" />

                                                <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
                                                    <span className="text-[9px] font-black uppercase tracking-wider text-accent bg-primary/90 px-3 py-1 rounded-full border border-accent/30 backdrop-blur-sm">
                                                        {course.category}
                                                    </span>
                                                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-200 bg-black/40 px-2.5 py-1 rounded-full backdrop-blur-sm">
                                                        {course.level}
                                                    </span>
                                                </div>

                                                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-[11px] font-bold">
                                                    <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded-lg backdrop-blur-sm">
                                                        <HiOutlineClock className="text-accent text-sm" /> {course.duration}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded-lg backdrop-blur-sm">
                                                        <HiOutlineUserGroup className="text-accent text-sm" /> {course.format || "Hybrid"}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Course Details */}
                                            <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                                                <div>
                                                    <h3 className="text-xl font-black text-primary mb-2.5 tracking-tight group-hover:text-accent transition-colors leading-snug">
                                                        {course.title}
                                                    </h3>
                                                    <p className="text-slate-500 text-xs sm:text-sm font-medium mb-6 leading-relaxed line-clamp-3">
                                                        {course.description}
                                                    </p>
                                                </div>

                                                {/* Actions */}
                                                <div className="flex flex-col sm:flex-row gap-2.5 pt-4 border-t border-slate-100">
                                                    <button
                                                        onClick={() => setActiveCourseModal(course)}
                                                        className="w-full sm:w-1/2 px-4 py-3 rounded-xl border border-slate-200 text-slate-700 font-black text-[11px] uppercase tracking-wider hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                                                    >
                                                        <HiOutlineBookOpen className="text-sm" /> Read Syllabus
                                                    </button>
                                                    <button
                                                        onClick={() => navigate(`/apply?course=${course.id}`)}
                                                        className="w-full sm:w-1/2 btn-accent !py-3 !px-4 text-[11px] flex items-center justify-center gap-2 shadow-md hover:shadow-lg cursor-pointer"
                                                    >
                                                        <span>Enroll Now</span>
                                                        <HiOutlineArrowRight />
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </motion.div>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* Newsletter Segment */}
            <section className="py-16 sm:py-24 bg-white overflow-hidden">
                <div className="container mx-auto px-4 sm:px-6">
                    <div className="p-8 sm:p-16 md:p-20 bg-slate-50 rounded-3xl sm:rounded-[50px] border border-slate-100 relative group text-center">
                        <div className="max-w-3xl mx-auto relative z-10">
                            <h2 className="text-3xl sm:text-5xl font-black text-primary tracking-tight mb-4 sm:mb-6 leading-tight">
                                Stay <span className="text-accent italic">Updated</span> on Cohort Launches.
                            </h2>
                            <p className="text-sm sm:text-lg text-slate-500 font-medium mb-8 sm:mb-10 max-w-xl mx-auto">
                                Sign up for our global briefing to get notified about upcoming pilot schedules, scholarships, and national office openings.
                            </p>
                            {isSubscribed ? (
                                <div className="max-w-md mx-auto p-4 bg-accent/20 border border-accent/40 rounded-2xl text-accent font-bold text-sm">
                                    ✓ Subscribed! You will receive upcoming cohort announcements.
                                </div>
                            ) : (
                                <form
                                    className="flex flex-col sm:flex-row gap-3 max-w-lg mx-auto"
                                    onSubmit={handleNewsletterSubmit}
                                >
                                    <input
                                        type="email"
                                        required
                                        value={newsletterEmail}
                                        onChange={(e) => setNewsletterEmail(e.target.value)}
                                        placeholder="Your email address"
                                        className="w-full h-14 px-6 rounded-2xl bg-white border border-slate-200 outline-none focus:border-accent transition-all font-bold placeholder:text-slate-300 text-primary shadow-sm text-sm"
                                    />
                                    <button type="submit" className="btn-accent h-14 px-8 text-xs shrink-0 shadow-lg shadow-accent/20 cursor-pointer">
                                        Subscribe
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* Course Detail Modal */}
            <CourseDetailModal
                course={activeCourseModal}
                isOpen={!!activeCourseModal}
                onClose={() => setActiveCourseModal(null)}
            />
        </Layout>
    );
};

export default Courses;
