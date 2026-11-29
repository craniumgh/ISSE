import React from "react";
import Layout from "../component/Layout";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { HiOutlineLocationMarker, HiOutlineArrowRight, HiOutlineGlobeAlt, HiOutlineMail } from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";
import CountryFlag from "../component/CountryFlag";

const Countries = () => {
    usePageMetadata("countries");

    const staggerContainer = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const fadeInUp = {
        hidden: { opacity: 0, y: 30 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
    };

    const offices = [
        {
            name: "ISSE Canada",
            country: "Canada",
            city: "Toronto",
            region: "North America",
            badge: "Regional Hub",
            info: "Pilot courses, university articulation partnerships, and TVET integration frameworks for North America."
        },
        {
            name: "ISSE Ghana",
            country: "Ghana",
            city: "Accra",
            region: "West Africa",
            badge: "National Office",
            info: "Workforce readiness, soft skills development, trade pathways, and student leadership cohorts."
        },
        {
            name: "ISSE Cameroon",
            country: "Cameroon",
            city: "Yaoundé / Douala",
            region: "Central Africa",
            badge: "National Office",
            info: "Technical and vocational skills training, bilingual competency tracks, and SME enterprise readiness."
        },
        {
            name: "ISSE Nigeria",
            country: "Nigeria",
            city: "Lagos / Abuja",
            region: "West Africa",
            badge: "National Office",
            info: "Trade skills, youth employability accelerators, apprenticeship integration, and leadership certification."
        },
        {
            name: "ISSE United Kingdom",
            country: "United Kingdom",
            city: "Manchester / London",
            region: "Europe",
            badge: "Coordination Hub",
            info: "International curriculum innovation, cross-border research, academic validation, and global benchmarks."
        },
        {
            name: "Global Network Expansion",
            country: "Global",
            city: "Worldwide",
            region: "International",
            badge: "Global Network",
            info: "Expanding across Africa, the Caribbean, and Asia-Pacific to meet evolving global workforce needs."
        }
    ];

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
                            Global Network
                        </span>
                        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-4 leading-tight tracking-tight">
                            Our Growing <span className="text-accent italic">Global Presence</span>
                        </h1>
                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-medium mx-auto mb-6 max-w-xl">
                            Establishing a connected international network of national offices to deliver locally adapted impact with world-class standards.
                        </p>

                        {/* Sleek Connected Global Presence Indicator Strip */}
                        <div className="pt-2 flex flex-wrap justify-center items-center gap-y-2 gap-x-4 sm:gap-x-6 text-xs text-slate-300 font-medium">
                            {[
                                { name: "Canada", country: "Canada" },
                                { name: "Ghana", country: "Ghana" },
                                { name: "Cameroon", country: "Cameroon" },
                                { name: "Nigeria", country: "Nigeria" },
                                { name: "United Kingdom", country: "United Kingdom" },
                                { name: "Global Hubs", country: "Global" }
                            ].map((item, i) => (
                                <div key={i} className="flex items-center gap-2">
                                    <CountryFlag country={item.country} size="sm" />
                                    <span className="text-white font-bold tracking-tight">{item.name}</span>
                                    {i < 5 && <span className="text-accent/40 font-bold ml-2 hidden sm:inline">•</span>}
                                </div>
                            ))}
                        </div>
                    </motion.div>
                </div>

                {/* Decorative Background Elements */}
                <div className="absolute right-[-5%] top-0 h-full w-[65%] opacity-20 pointer-events-none mix-blend-screen">
                    <motion.img
                        initial={{ opacity: 0, scale: 1.05 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 1.2 }}
                        src="/isse_countries_hero.png"
                        alt="Global Network Background"
                        className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-l from-transparent via-primary/30 to-primary" />
                </div>
                <div className="absolute bottom-0 right-0 w-1/2 h-full bg-accent/5 rounded-tl-[140px]" />
            </section>

            <section className="py-16 sm:py-24 bg-white">
                <div className="container mx-auto px-4 sm:px-6">
                    {/* Map Visual Representation */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.8 }}
                        className="relative w-full aspect-[21/10] sm:aspect-[21/9] bg-slate-900 rounded-3xl sm:rounded-[48px] overflow-hidden mb-16 sm:mb-20 flex items-center justify-center border-4 sm:border-8 border-slate-50 shadow-2xl group"
                    >
                        {/* Background World Map Image */}
                        <div
                            className="absolute inset-0 opacity-20 mix-blend-luminosity grayscale group-hover:scale-105 transition-transform duration-1000 bg-cover bg-center"
                            style={{ backgroundImage: "url('/mockup_4.jpg')" }}
                        />

                        <div className="relative z-10 text-center px-4 max-w-xl">
                            <motion.div
                                animate={{ y: [0, -8, 0] }}
                                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                                className="inline-block p-4 bg-accent/20 rounded-full mb-4 sm:mb-6 backdrop-blur-md border border-accent/30 text-accent"
                            >
                                <HiOutlineGlobeAlt className="text-3xl sm:text-5xl" />
                            </motion.div>
                            <h2 className="text-2xl sm:text-4xl md:text-5xl font-black text-white mb-3 tracking-tight">Connected Across Continents</h2>
                            <p className="text-slate-300 font-medium text-xs sm:text-base leading-relaxed">
                                Integrated national offices delivering localized workforce impact under unified global standards.
                            </p>
                        </div>

                        {/* Interactive Pins with Country Flags */}
                        {[
                            { t: '32%', l: '22%', country: 'Canada', name: 'Canada' },
                            { t: '52%', l: '48%', country: 'Ghana', name: 'Ghana' },
                            { t: '56%', l: '53%', country: 'Cameroon', name: 'Cameroon' },
                            { t: '54%', l: '50%', country: 'Nigeria', name: 'Nigeria' },
                            { t: '26%', l: '47%', country: 'United Kingdom', name: 'UK' }
                        ].map((pos, idx) => (
                            <motion.div
                                key={idx}
                                initial={{ opacity: 0, scale: 0 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.2 + idx * 0.15 }}
                                className="absolute hidden sm:flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md border border-white/20 px-2 py-1 rounded-full shadow-lg"
                                style={{ top: pos.t, left: pos.l }}
                            >
                                <CountryFlag country={pos.country} size="sm" />
                                <span className="text-[10px] font-bold text-white pr-1">{pos.name}</span>
                            </motion.div>
                        ))}
                    </motion.div>

                    {/* Regional Offices Details with Country Flags */}
                    <div className="mb-16 sm:mb-20">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end mb-10 gap-4">
                            <div>
                                <span className="text-accent font-bold tracking-[0.25em] uppercase text-xs mb-2 block">
                                    Official Directory
                                </span>
                                <h2 className="text-2xl sm:text-4xl font-black text-primary tracking-tight">
                                    Authorized National Offices
                                </h2>
                            </div>
                            <Link
                                to="/contact-us"
                                className="text-xs font-bold uppercase tracking-wider text-accent hover:text-primary flex items-center gap-1.5 transition-colors"
                            >
                                <span>General Secretariat</span> &rarr;
                            </Link>
                        </div>

                        <motion.div
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            variants={staggerContainer}
                            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"
                        >
                            {offices.map((office, i) => (
                                <motion.div
                                    key={i}
                                    variants={fadeInUp}
                                    className="group p-6 sm:p-8 rounded-3xl bg-slate-50 border border-slate-200/80 hover:bg-white hover:shadow-xl hover:border-accent/40 transition-all duration-500 flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-center justify-between mb-6">
                                            {/* Flag and City */}
                                            <div className="flex items-center gap-3">
                                                <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center p-2 group-hover:scale-105 transition-transform">
                                                    <CountryFlag country={office.country} size="md" />
                                                </div>
                                                <div>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{office.region}</span>
                                                    <span className="text-xs font-bold text-primary flex items-center gap-1">
                                                        <HiOutlineLocationMarker className="text-accent" /> {office.city}
                                                    </span>
                                                </div>
                                            </div>

                                            <span className="text-[10px] font-bold uppercase tracking-wider text-accent bg-accent/10 px-3 py-1 rounded-full border border-accent/20">
                                                {office.badge}
                                            </span>
                                        </div>

                                        <h3 className="text-xl sm:text-2xl font-black text-primary mb-3 tracking-tight group-hover:text-accent transition-colors">
                                            {office.name}
                                        </h3>
                                        <p className="text-slate-600 text-xs sm:text-sm font-medium leading-relaxed mb-6">
                                            {office.info}
                                        </p>
                                    </div>

                                    <div className="pt-4 border-t border-slate-200/80">
                                        <Link
                                            to={`/contact-us?office=${encodeURIComponent(office.name)}&country=${encodeURIComponent(office.country)}`}
                                            className="flex items-center justify-between font-bold text-accent text-xs uppercase tracking-wider group-hover:text-primary transition-colors cursor-pointer"
                                        >
                                            <span>Inquire via {office.name}</span>
                                            <HiOutlineArrowRight className="group-hover:translate-x-1.5 transition-transform" />
                                        </Link>
                                    </div>
                                </motion.div>
                            ))}
                        </motion.div>
                    </div>

                    {/* Join Us / Establish National Office CTA */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="relative p-8 sm:p-14 md:p-16 bg-gradient-to-br from-primary to-slate-900 rounded-3xl sm:rounded-[48px] text-white flex flex-col md:flex-row items-center justify-between gap-8 overflow-hidden shadow-2xl shadow-primary/20"
                    >
                        <div className="relative z-10 md:w-2/3">
                            <span className="text-accent font-bold tracking-[0.25em] uppercase text-xs mb-3 inline-block bg-accent/10 px-3.5 py-1 rounded-full border border-accent/20">
                                Institutional Partnership
                            </span>
                            <h2 className="text-2xl sm:text-4xl md:text-5xl font-black mb-4 leading-tight tracking-tight text-white">
                                Establish a <span className="text-accent">National Office</span> in Your Country
                            </h2>
                            <p className="text-sm sm:text-base text-slate-300 font-medium max-w-xl leading-relaxed">
                                Are you an accredited university, training council, or ministry interested in bringing ISSE competency benchmarks to your region?
                            </p>
                        </div>
                        <div className="relative z-10 flex-shrink-0">
                            <Link to="/partnerships" className="btn-accent px-8 py-4 text-xs sm:text-sm shadow-xl shadow-accent/20 flex items-center gap-2.5">
                                <HiOutlineMail className="text-lg" />
                                Become a National Hub
                            </Link>
                        </div>
                        <div className="absolute top-0 right-0 w-80 h-80 bg-accent/10 rounded-full blur-3xl pointer-events-none" />
                    </motion.div>
                </div>
            </section>
        </Layout>
    );
};

export default Countries;
