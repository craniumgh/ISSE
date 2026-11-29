import React from "react";
import { Link } from "react-router-dom";
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaXTwitter, FaWhatsapp, FaYoutube } from "react-icons/fa6";
import Logo from "./Logo";
import { toast } from "react-toastify";
import isseApi from "../services/api";
import { useSiteSettings } from "../hooks/useSiteSettings";

const Footer = () => {
    const { settings } = useSiteSettings();
    const [newsletterEmail, setNewsletterEmail] = React.useState("");
    const [isSubscribed, setIsSubscribed] = React.useState(false);
    const [isSubmitting, setIsSubmitting] = React.useState(false);

    const handleNewsletterSubmit = async (e) => {
        e.preventDefault();
        if (!newsletterEmail || !/\S+@\S+\.\S+/.test(newsletterEmail)) {
            return;
        }

        setIsSubmitting(true);
        try {
            await isseApi.subscribeNewsletter(newsletterEmail.trim(), 'website_footer');
            setIsSubscribed(true);
            toast.success("Thank you for subscribing to ISSE Global updates!");
            setNewsletterEmail("");
            setTimeout(() => setIsSubscribed(false), 5000);
        } catch (err) {
            console.error("Newsletter error:", err);
            toast.error(err.message || "Could not subscribe. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const whatsappNumberClean = (settings.whatsapp_number || '').replace(/[^0-9]/g, '') || '919876543210';
    const whatsappLink = `https://wa.me/${whatsappNumberClean}?text=${encodeURIComponent(settings.whatsapp_default_message || "Hello ISSE Global, I would like to inquire about courses and programs.")}`;

    return (
        <footer className="bg-primary text-white pt-16 sm:pt-24 pb-12 px-4 sm:px-6 border-t border-white/5 relative overflow-hidden">
            <div className="container mx-auto relative z-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 sm:gap-16 mb-16 sm:mb-24">
                    {/* Logo & About */}
                    <div className="flex flex-col items-start gap-6">
                        <Logo isDark={true} size="lg" />
                        <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-xs font-medium">
                            Dedicated to professionalising workforce readiness and employability training through global innovation and standards.
                        </p>
                        {settings.headquarters_address && (
                            <p className="text-[11px] text-slate-400/90 leading-relaxed max-w-xs flex items-start gap-2 bg-white/5 p-3 rounded-xl border border-white/5">
                                <span className="text-accent shrink-0 text-xs">📍</span>
                                <span>{settings.headquarters_address}</span>
                            </p>
                        )}
                        <div className="flex flex-wrap gap-2.5">
                            {/* WhatsApp Direct */}
                            <a
                                href={whatsappLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="WhatsApp Direct"
                                className="w-10 h-10 rounded-xl border flex items-center justify-center transition-all duration-300 cursor-pointer shadow-md bg-[#25D366]/15 border-[#25D366]/40 text-[#25D366] hover:bg-[#25D366] hover:text-white"
                            >
                                <FaWhatsapp className="text-base" />
                            </a>

                            {/* Dynamic Social Links */}
                            {[
                                { icon: <FaLinkedinIn />, link: settings.social_linkedin, label: "LinkedIn" },
                                { icon: <FaXTwitter />, link: settings.social_twitter, label: "Twitter" },
                                { icon: <FaInstagram />, link: settings.social_instagram, label: "Instagram" },
                                { icon: <FaFacebookF />, link: settings.social_facebook, label: "Facebook" },
                                { icon: <FaYoutube />, link: settings.social_youtube, label: "YouTube" },
                            ].filter(s => !!s.link).map((social, i) => (
                                <a
                                    key={i}
                                    href={social.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={social.label}
                                    className="w-10 h-10 rounded-xl border flex items-center justify-center transition-all duration-300 cursor-pointer shadow-md bg-white/5 border-white/10 hover:bg-accent hover:text-primary"
                                >
                                    <span className="text-sm">{social.icon}</span>
                                </a>
                            ))}
                        </div>
                    </div>

                    {/* Navigation */}
                    <div className="flex flex-col gap-6">
                        <h4 className="text-accent font-black text-[10px] uppercase tracking-[0.3em]">Navigation</h4>
                        <div className="flex flex-col gap-3.5 text-xs sm:text-sm font-bold text-slate-400">
                            <Link to="/about-isse" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">About ISSE</Link>
                            <Link to="/programs" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Our Programs</Link>
                            <Link to="/courses" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Pilot Courses</Link>
                            <Link to="/verify-certificate" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Verify Certificate</Link>
                            <Link to="/apply" className="text-accent hover:text-white hover:translate-x-1.5 transition-all w-fit font-black">Apply & Register &rarr;</Link>
                            <Link to="/countries" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Global Presence</Link>
                            <Link to="/stories" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Success Stories</Link>
                        </div>
                    </div>

                    {/* Support & Governance */}
                    <div className="flex flex-col gap-6">
                        <h4 className="text-accent font-black text-[10px] uppercase tracking-[0.3em]">Support & Policy</h4>
                        <div className="flex flex-col gap-3.5 text-xs sm:text-sm font-bold text-slate-400">
                            <Link to="/contact-us" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Contact Us</Link>
                            <Link to="/partnerships" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Institutional Partnerships</Link>
                            <Link to="/research-policy" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Research & Policy</Link>
                            <Link to="/privacy-policy" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Privacy Policy</Link>
                            <Link to="/terms-of-service" className="hover:text-white hover:translate-x-1.5 transition-all w-fit">Terms of Service</Link>
                        </div>
                    </div>

                    {/* Newsletter & Global Reach */}
                    <div className="flex flex-col gap-6">
                        <div className="p-6 sm:p-8 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-sm">
                            <h4 className="text-white font-black text-lg mb-2 tracking-tight">Join Our Network</h4>
                            <p className="text-xs text-slate-400 leading-relaxed mb-5 font-medium">Get the latest insights on global employability and new cohort openings.</p>

                            {isSubscribed ? (
                                <div className="p-3 bg-accent/20 border border-accent/40 rounded-xl text-center text-xs font-bold text-accent">
                                    ✓ Subscribed! Thank you for joining.
                                </div>
                            ) : (
                                <form className="flex flex-col gap-2.5" onSubmit={handleNewsletterSubmit}>
                                    <input
                                        type="email"
                                        required
                                        value={newsletterEmail}
                                        onChange={(e) => setNewsletterEmail(e.target.value)}
                                        placeholder="Enter your email"
                                        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:border-accent outline-none transition-all"
                                    />
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="btn-accent w-full !py-3 !text-[10px] !uppercase !tracking-widest !rounded-xl shadow-lg shadow-accent/20"
                                    >
                                        {isSubmitting ? "Subscribing..." : "Subscribe to Bulletin"}
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer Bottom / Copyright */}
                <div className="pt-8 border-t border-white/5 flex flex-col sm:flex-row justify-between items-center gap-4 text-[11px] text-slate-500 font-medium">
                    <p>&copy; {new Date().getFullYear()} ISSE Global (International Society of Skills & Employability). All rights reserved.</p>
                    <div className="flex gap-6">
                        <Link to="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
                        <Link to="/terms-of-service" className="hover:text-white transition-colors">Terms of Service</Link>
                        <Link to="/contact-us" className="hover:text-white transition-colors">Support Desk</Link>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
