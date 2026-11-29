import React, { useState } from "react";
import { HiOutlineChevronDown, HiOutlineChevronUp } from "react-icons/hi";
import { Link } from "react-router-dom";

const FAQ = ({ title = "Frequently Asked Questions", faqs = [] }) => {
    const [openIndex, setOpenIndex] = useState(null);

    const toggleFAQ = (index) => {
        setOpenIndex(openIndex === index ? null : index);
    };

    // Default FAQs if none provided
    const defaultFAQs = [
        {
            question: "What is the mission of ISSE?",
            answer: "ISSE is dedicated to professionalising workforce readiness and employability training globally, bridging the gap between education and modern employment demands."
        },
        {
            question: "How can I enroll in pilot courses?",
            answer: "You can view our listing of pilot programs on the Courses page. Applications for the next cohort are currently open for students in Canada, Ghana, and Nigeria."
        },
        {
            question: "What makes ISSE programs unique?",
            answer: "Our programs are first-of-their-kind, combining soft skills, technical training, leadership, and global business knowledge into one integrated, employer-aligned curriculum."
        },
        {
            question: "Does ISSE partner with governments?",
            answer: "Yes, we work closely with government ministries, TVET institutions, and international development partners to scale workforce readiness initiatives."
        },
        {
            question: "Where are ISSE national offices located?",
            answer: "We currently have national offices in Canada, Ghana, Cameroon, Nigeria, and the UK, with several more hub locations in development."
        }
    ];

    const faqsToShow = faqs.length > 0 ? faqs : defaultFAQs;

    return (
        <section className="section-padding bg-slate-50">
            <div className="max-w-4xl mx-auto">
                <header className="text-center mb-16">
                    <h2 className="text-sm font-bold text-accent uppercase tracking-widest mb-4">Support</h2>
                    <h3 className="text-4xl font-bold text-primary">{title}</h3>
                </header>

                <div className="space-y-4">
                    {faqsToShow.map((faq, index) => (
                        <div
                            key={index}
                            className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm"
                        >
                            <button
                                onClick={() => toggleFAQ(index)}
                                className="w-full px-8 py-6 text-left flex items-center justify-between hover:bg-slate-50 transition-all focus:outline-none"
                                aria-expanded={openIndex === index}
                            >
                                <h3 className="text-lg font-bold text-primary">
                                    {faq.question}
                                </h3>
                                <span className="flex-shrink-0 text-accent bg-accent/10 p-2 rounded-lg">
                                    {openIndex === index ? (
                                        <HiOutlineChevronUp className="w-5 h-5" />
                                    ) : (
                                        <HiOutlineChevronDown className="w-5 h-5" />
                                    )}
                                </span>
                            </button>

                            <div
                                className={`px-8 transition-all duration-500 ease-in-out overflow-hidden ${openIndex === index
                                    ? "max-h-96 opacity-100 pb-8"
                                    : "max-h-0 opacity-0"
                                    }`}
                            >
                                <p className="text-gray-600 leading-relaxed border-l-4 border-accent pl-6">
                                    {faq.answer}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="text-center mt-16">
                    <p className="text-gray-500 mb-6">
                        Still have questions?
                    </p>
                    <Link
                        to="/contact-us"
                        className="btn-accent px-10"
                    >
                        Contact Our Global Team
                    </Link>
                </div>
            </div>
        </section>
    );
};

export default FAQ;
