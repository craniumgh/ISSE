import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { HiMenuAlt3, HiX, HiChevronDown } from "react-icons/hi";
import Logo from "./Logo";

const Navbar = () => {
    const [scrolled, setScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [activeDropdown, setActiveDropdown] = useState(null);
    const location = useLocation();

    const navLinks = [
        { name: "Home", path: "/" },
        { name: "About", path: "/about-isse" },
        {
            name: "Programs",
            path: "/programs",
            subLinks: [
                { name: "Our Programs", path: "/programs" },
                { name: "Pilot Courses", path: "/courses" }
            ]
        },
        { name: "Research", path: "/research-policy" },
        { name: "Partnerships", path: "/partnerships" },
        { name: "Countries", path: "/countries" },
        { name: "Stories", path: "/stories" },
        { name: "Gallery", path: "/gallery" },
    ];

    // Routes that have a dark hero banner (bg-primary) at the top
    const darkHeroRoutes = [
        "/",
        "/about-isse",
        "/countries",
        "/stories",
        "/gallery",
        "/research-policy",
        "/privacy-policy",
        "/terms-of-service"
    ];

    const hasDarkHero = darkHeroRoutes.includes(location.pathname);
    // If the page has a light background (no dark hero) OR user scrolled down, show light navbar
    const isLightNav = !hasDarkHero || scrolled;

    useEffect(() => {
        const handleScroll = () => {
            setScrolled(window.scrollY > 30);
        };
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    // Close mobile menu on route change
    useEffect(() => {
        setIsMobileMenuOpen(false);
        setActiveDropdown(null);
    }, [location]);

    // Lock body scroll when mobile menu is open
    useEffect(() => {
        if (isMobileMenuOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
    }, [isMobileMenuOpen]);

    const containerVariants = {
        hidden: { opacity: 0, x: "100%" },
        visible: {
            opacity: 1,
            x: 0,
            transition: {
                type: "spring",
                damping: 25,
                stiffness: 100,
                staggerChildren: 0.08,
                delayChildren: 0.1
            }
        },
        exit: {
            opacity: 0,
            x: "100%",
            transition: {
                staggerChildren: 0.04,
                staggerDirection: -1
            }
        }
    };

    const itemVariants = {
        hidden: { x: 40, opacity: 0 },
        visible: { x: 0, opacity: 1, transition: { type: "spring", stiffness: 100 } },
        exit: { x: 40, opacity: 0 }
    };

    return (
        <nav
            className={`fixed top-0 left-0 w-full z-50 transition-all duration-300 ${
                isLightNav
                    ? "py-3 bg-white/95 backdrop-blur-xl border-b border-slate-200/80 shadow-premium"
                    : "py-5 bg-transparent"
            }`}
        >
            <div className="container mx-auto px-4 sm:px-6 flex items-center justify-between">
                {/* Logo */}
                <div className="flex justify-start">
                    <Logo isScrolled={isLightNav} />
                </div>

                {/* Desktop Navigation */}
                <div className="hidden xl:flex items-center gap-1">
                    {navLinks.map((link) => {
                        const activeSub = link.subLinks?.find((sub) => sub.path === location.pathname);
                        const displayLabel = activeSub && activeSub.path !== link.path ? activeSub.name : link.name;
                        const isCurrent =
                            location.pathname === link.path ||
                            (link.subLinks && link.subLinks.some((sub) => sub.path === location.pathname));

                        return (
                            <div
                                key={link.name}
                                className="relative group/menu"
                                onMouseEnter={() => link.subLinks && setActiveDropdown(link.name)}
                                onMouseLeave={() => link.subLinks && setActiveDropdown(null)}
                            >
                                <Link
                                    to={link.path}
                                    className={`text-[10px] font-bold uppercase tracking-widest transition-all relative px-2.5 py-2 flex items-center gap-1 ${
                                        isLightNav
                                            ? isCurrent
                                                ? "text-accent font-extrabold"
                                                : "text-slate-700 hover:text-primary"
                                            : isCurrent
                                            ? "text-accent font-extrabold"
                                            : "text-white/80 hover:text-white"
                                    }`}
                                >
                                    {displayLabel}
                                    {link.subLinks && (
                                        <HiChevronDown
                                            className={`text-sm transition-transform duration-300 ${
                                                activeDropdown === link.name ? "rotate-180" : ""
                                            }`}
                                        />
                                    )}
                                    <span
                                        className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 bg-accent transition-all duration-300 group-hover/menu:w-4 ${
                                            isCurrent ? "w-4" : "w-0"
                                        }`}
                                    />
                                </Link>

                                {/* Dropdown Submenu */}
                                {link.subLinks && (
                                    <div
                                        className={`absolute top-full left-1/2 -translate-x-1/2 pt-2 w-48 transition-all duration-300 transform origin-top ${
                                            activeDropdown === link.name
                                                ? "opacity-100 scale-100 visible"
                                                : "opacity-0 scale-95 invisible pointer-events-none"
                                        }`}
                                    >
                                        <div className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden py-1.5">
                                            {link.subLinks.map((subLink) => (
                                                <Link
                                                    key={subLink.path}
                                                    to={subLink.path}
                                                    className={`block px-5 py-2.5 text-xs font-bold uppercase tracking-wide transition-all ${
                                                        location.pathname === subLink.path
                                                            ? "bg-slate-100 text-accent border-l-4 border-accent pl-4"
                                                            : "text-slate-600 hover:bg-slate-50 hover:text-primary hover:pl-6"
                                                    }`}
                                                >
                                                    {subLink.name}
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Right Action: Apply Now & Connect / Mobile Hamburger */}
                <div className="flex items-center gap-3 sm:gap-4">
                    <Link
                        to="/apply"
                        className="hidden sm:inline-flex btn-accent !px-5 !py-2.5 !text-[11px] !rounded-xl items-center gap-1.5 shadow-md shadow-accent/20"
                    >
                        Apply Online
                    </Link>

                    {/* Connect Button */}
                    <motion.div
                        whileHover={{ scale: 1.05, y: -1 }}
                        whileTap={{ scale: 0.95 }}
                        className="hidden lg:inline-flex"
                    >
                        <Link
                            to="/contact-us"
                            className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all duration-300 shadow-sm border ${
                                isLightNav
                                    ? "bg-slate-900/5 text-primary border-slate-900/15 hover:border-accent hover:text-accent hover:bg-accent/10 shadow-slate-900/5"
                                    : "bg-white/10 text-white border-white/30 hover:border-accent hover:text-accent hover:bg-white/20 backdrop-blur-md shadow-black/20"
                            }`}
                        >
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-80"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-accent"></span>
                            </span>
                            <span>Connect</span>
                        </Link>
                    </motion.div>

                    {/* Mobile Hamburger Toggle */}
                    <button
                        className={`xl:hidden p-2 rounded-xl transition-all duration-300 ${
                            isLightNav
                                ? "text-primary hover:bg-slate-100"
                                : "text-white hover:bg-white/10"
                        }`}
                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                        aria-label="Toggle menu"
                    >
                        {isMobileMenuOpen ? <HiX className="text-2xl sm:text-3xl" /> : <HiMenuAlt3 className="text-2xl sm:text-3xl" />}
                    </button>
                </div>
            </div>

            {/* Mobile Menu Overlay */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        variants={containerVariants}
                        className="fixed inset-0 w-full h-screen bg-[#0f172a] z-[9999] xl:hidden flex flex-col p-6 sm:p-8 overflow-y-auto"
                    >
                        <div className="flex justify-between items-center mb-6 pb-4 border-b border-white/10">
                            <Logo isDark={true} onClick={() => setIsMobileMenuOpen(false)} />
                            <button
                                className="text-white p-2.5 hover:bg-white/10 rounded-2xl transition-all duration-300"
                                onClick={() => setIsMobileMenuOpen(false)}
                                aria-label="Close menu"
                            >
                                <HiX className="text-2xl" />
                            </button>
                        </div>

                        {/* Direct Mobile Quick Actions */}
                        <div className="grid grid-cols-2 gap-3 mb-3">
                            <Link
                                to="/apply"
                                className="btn-accent py-3 text-xs text-center font-black rounded-xl block shadow-lg shadow-accent/20"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                Apply Now
                            </Link>
                            <Link
                                to="/courses"
                                className="py-3 text-xs text-center font-black rounded-xl text-white bg-white/10 hover:bg-white/20 border border-white/15 block"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                Browse Courses
                            </Link>
                        </div>
                        <div className="mb-6">
                            <Link
                                to="/contact-us"
                                className="py-2.5 px-4 text-xs text-center font-extrabold uppercase tracking-wider rounded-xl text-accent bg-accent/10 border border-accent/30 flex items-center justify-center gap-2"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-80"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-accent"></span>
                                </span>
                                Connect With Us
                            </Link>
                        </div>

                        {/* Navigation Links list */}
                        <div className="flex flex-col gap-1 overflow-y-auto custom-scrollbar flex-1 text-left w-full">
                            {navLinks.map((link, i) => (
                                <motion.div key={link.name} variants={itemVariants} className="w-full">
                                    {link.subLinks ? (
                                        <div className="flex flex-col py-1">
                                            <button
                                                onClick={() =>
                                                    setActiveDropdown(
                                                        activeDropdown === link.name ? null : link.name
                                                    )
                                                }
                                                className={`text-2xl sm:text-3xl font-black tracking-tight transition-all py-1.5 flex items-center justify-between w-full ${
                                                    activeDropdown === link.name ? "text-accent" : "text-white/80"
                                                }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span className="text-accent text-[10px] font-black opacity-40 tracking-[0.2em]">
                                                        0{i + 1}
                                                    </span>
                                                    {link.name}
                                                </div>
                                                <HiChevronDown
                                                    className={`text-lg transition-transform ${
                                                        activeDropdown === link.name ? "rotate-180" : ""
                                                    }`}
                                                />
                                            </button>

                                            <AnimatePresence>
                                                {activeDropdown === link.name && (
                                                    <motion.div
                                                        initial={{ opacity: 0, height: 0 }}
                                                        animate={{ opacity: 1, height: "auto" }}
                                                        exit={{ opacity: 0, height: 0 }}
                                                        className="overflow-hidden flex flex-col gap-1.5 pl-8 pt-1 pb-2"
                                                    >
                                                        {link.subLinks.map((subLink) => (
                                                            <Link
                                                                key={subLink.path}
                                                                to={subLink.path}
                                                                className={`text-base font-bold tracking-tight py-1.5 ${
                                                                    location.pathname === subLink.path
                                                                        ? "text-accent"
                                                                        : "text-white/60 hover:text-white"
                                                                }`}
                                                                onClick={() => setIsMobileMenuOpen(false)}
                                                             >
                                                                &rarr; {subLink.name}
                                                            </Link>
                                                        ))}
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    ) : (
                                        <Link
                                            to={link.path}
                                            className={`text-2xl sm:text-3xl font-black tracking-tight transition-all block py-2 ${
                                                location.pathname === link.path
                                                    ? "text-accent translate-x-2"
                                                    : "text-white/80 hover:text-accent hover:translate-x-2"
                                            }`}
                                            onClick={() => setIsMobileMenuOpen(false)}
                                        >
                                            <span className="text-accent text-[10px] mr-3 font-black align-middle opacity-40 tracking-[0.2em]">
                                                0{i + 1}
                                            </span>
                                            {link.name}
                                        </Link>
                                    )}
                                </motion.div>
                            ))}
                        </div>

                        <div className="mt-6 pt-4 border-t border-white/10 flex justify-between items-center text-white/30 text-[9px] font-black tracking-[0.2em] uppercase">
                            <span>Global Workforce Readiness</span>
                            <span>&copy; {new Date().getFullYear()} ISSE</span>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    );
};

export default Navbar;
