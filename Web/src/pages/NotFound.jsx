import React from "react";
import { Link } from "react-router-dom";
import Layout from "../component/Layout";
import { HiOutlineExclamationCircle, HiOutlineArrowLeft } from "react-icons/hi";
import { usePageMetadata } from "../hooks/usePageMetadata";

const NotFound = () => {
    usePageMetadata("notFound");

    return (
        <Layout>
            <section className="min-h-[80vh] flex items-center justify-center text-center pt-20">
                <div className="max-w-xl px-6">
                    <div className="inline-block p-8 bg-slate-50 rounded-[40px] mb-12 border border-slate-100 shadow-sm">
                        <HiOutlineExclamationCircle className="text-8xl text-accent animate-pulse" />
                    </div>
                    <h1 className="text-7xl md:text-9xl font-black text-primary mb-6 tracking-tighter italic">404</h1>
                    <h2 className="text-3xl md:text-4xl font-black text-slate-800 mb-8 tracking-tight uppercase">Path Disconnected</h2>
                    <p className="text-xl text-slate-500 mb-12 leading-relaxed font-medium">
                        The resource you are looking for has been moved or does not exist within the ISSE framework.
                    </p>
                    <Link to="/" className="btn-primary px-12 py-6 flex items-center justify-center gap-4 group shadow-2xl shadow-primary/20">
                        <HiOutlineArrowLeft className="group-hover:-translate-x-2 transition-transform text-2xl" />
                        <span className="tracking-tighter text-lg">Return to Command Center</span>
                    </Link>
                </div>
            </section>
        </Layout>
    );
};

export default NotFound;
