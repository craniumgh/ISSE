import React from 'react';
import Navbar from '../component/Navbar';
import Footer from '../component/Footer';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import WhatsAppButton from '../component/WhatsAppButton';

const Layout = ({ children }) => {
    const location = useLocation();

    return (
        <div className="flex flex-col min-h-screen bg-white selection:bg-accent selection:text-primary relative">
            <Navbar />
            <main className="flex-grow">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={location.pathname}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                    >
                        {children}
                    </motion.div>
                </AnimatePresence>
            </main>
            <Footer />
            {/* Global Direct WhatsApp Connect Widget */}
            <WhatsAppButton />
        </div>
    );
};

export default Layout;
