import React, { useState } from 'react';
import { FiArrowRight, FiCheckCircle, FiSearch, FiShield, FiXCircle } from 'react-icons/fi';
import Layout from '../component/Layout';
import isseApi from '../services/api';

const VerifyCertificate = () => {
    const [certificateNo, setCertificateNo] = useState('');
    const [certificate, setCertificate] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        const number = certificateNo.trim();
        if (!number) return;
        setLoading(true);
        setError('');
        setCertificate(null);
        try {
            const response = await isseApi.verifyCertificate(number);
            setCertificate(response.data);
        } catch (requestError) {
            setError(requestError.message || 'We could not verify this certificate.');
        } finally {
            setLoading(false);
        }
    };

    const isValid = certificate?.valid;

    return (
        <Layout>
            <section className="relative overflow-hidden bg-primary pb-12 pt-28 text-white sm:pb-16 sm:pt-36">
                <div className="absolute inset-0 opacity-20" aria-hidden="true">
                    <div className="absolute -right-20 -top-32 h-96 w-96 rounded-full border border-accent/50" />
                    <div className="absolute -right-8 -top-20 h-72 w-72 rounded-full border border-accent/30" />
                </div>
                <div className="container relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
                    <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-accent"><FiShield /> Credential Registry</span>
                    <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight text-white sm:text-5xl">Verify an ISSE certificate</h1>
                    <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">Confirm the authenticity and current status of an ISSE Global certificate using its unique certificate number.</p>
                </div>
            </section>
            <section className="bg-slate-50 py-12 sm:py-16">
                <div className="container mx-auto grid max-w-5xl gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
                    <div className="border-t-4 border-accent bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-9">
                        <h2 className="text-xl font-bold text-primary">Certificate lookup</h2>
                        <p className="mt-2 text-sm leading-6 text-slate-600">Enter the certificate number exactly as printed on the credential.</p>
                        <form onSubmit={handleSubmit} className="mt-6">
                            <label htmlFor="certificate-number" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-600">Certificate number</label>
                            <div className="flex flex-col gap-3 sm:flex-row">
                                <input id="certificate-number" value={certificateNo} onChange={(event) => setCertificateNo(event.target.value)} placeholder="ISSE-2026-PCL-JAN-00053" autoComplete="off" required className="min-w-0 flex-1 border border-slate-300 bg-white px-4 py-3 text-sm text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-accent/30" />
                                <button disabled={loading} type="submit" className="inline-flex items-center justify-center gap-2 bg-primary px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"><FiSearch />{loading ? 'Checking...' : 'Verify'}<FiArrowRight /></button>
                            </div>
                        </form>
                        {error && <div role="alert" className="mt-6 flex items-start gap-3 border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><FiXCircle className="mt-0.5 shrink-0" /><span>{error}</span></div>}
                        {certificate && <div role="status" className={`mt-6 border p-5 ${isValid ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
                            <div className={`flex items-center gap-2 text-sm font-bold ${isValid ? 'text-emerald-800' : 'text-rose-800'}`}>{isValid ? <FiCheckCircle /> : <FiXCircle />}{isValid ? 'Certificate verified' : `Certificate ${certificate.status.toLowerCase()}`}</div>
                            <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                                {[["Certificate number", certificate.certificate_no], ["Holder", certificate.holder_name], ["Program", certificate.program_name], ["Cohort", certificate.cohort_name], ["Completion", certificate.completion_date], ["Issue date", certificate.issue_date || 'Not recorded'], ["Grade", certificate.grade || 'Not recorded']].map(([label, value]) => <div key={label}><dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-800">{value}</dd></div>)}
                            </dl>
                        </div>}
                    </div>
                    <aside className="flex flex-col justify-between border-l-2 border-accent bg-primary p-6 text-white sm:p-8">
                        <div><FiShield className="h-8 w-8 text-accent" /><h2 className="mt-5 text-lg font-bold text-white">Independent verification</h2><p className="mt-3 text-sm leading-7 text-slate-300">The registry confirms whether a certificate number exists and whether its status is currently valid. Personal contact information is never displayed.</p></div>
                        <p className="mt-8 border-t border-white/15 pt-4 text-xs leading-5 text-slate-400">For records not found in the registry, contact ISSE Global through the official contact page.</p>
                    </aside>
                </div>
            </section>
        </Layout>
    );
};

export default VerifyCertificate;