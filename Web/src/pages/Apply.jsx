import React, { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import Layout from "../component/Layout";
import { motion, AnimatePresence } from "framer-motion";
import { usePageMetadata } from "../hooks/usePageMetadata";
import { useSiteSettings } from "../hooks/useSiteSettings";
import isseApi from "../services/api";
import { allCourses } from "../data/coursesData";
import {
    HiOutlineUser,
    HiOutlineMail,
    HiOutlinePhone,
    HiOutlineGlobeAlt,
    HiOutlineCheckCircle,
    HiOutlineArrowRight,
    HiOutlineArrowLeft,
    HiOutlineAcademicCap,
    HiOutlineClock,
    HiOutlineCheck,
    HiOutlineInformationCircle
} from "react-icons/hi";

const steps = [
    { number: 1, label: "Personal Info" },
    { number: 2, label: "Course Track" },
    { number: 3, label: "Review & Submit" }
];

const Apply = () => {
    usePageMetadata("apply");
    const { settings } = useSiteSettings();
    const isAdmissionsOpen = String(settings.admissions_open) !== "false";

    const [searchParams] = useSearchParams();
    const initialCourseId = searchParams.get("course") || "";

    const [currentStep, setCurrentStep] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [registrationId, setRegistrationId] = useState("");
    const [apiError, setApiError] = useState("");

    // Form State
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        country: "",
        city: "",
        selectedCourse: initialCourseId,
        learningMode: "Online (Self-Paced + Live Mentorship)",
        experienceLevel: "Beginner / Student",
        highestEducation: "Bachelor's Degree",
        currentStatus: "Job Seeker / Graduate",
        motivation: "",
        agreeTerms: false
    });

    const [errors, setErrors] = useState({});

    // When query param changes, update course
    useEffect(() => {
        if (initialCourseId) {
            const matched = allCourses.find((c) => c.id === initialCourseId);
            if (matched) {
                setFormData((prev) => ({
                    ...prev,
                    selectedCourse: matched.id
                }));
            }
        }
    }, [initialCourseId]);

    // Handle input changes
    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value
        }));
        if (errors[name]) {
            setErrors((prev) => ({ ...prev, [name]: "" }));
        }
    };

    // Step validation
    const validateStep = (step) => {
        const newErrors = {};

        if (step === 1) {
            if (!formData.firstName.trim()) newErrors.firstName = "First name is required";
            if (!formData.lastName.trim()) newErrors.lastName = "Last name is required";
            if (!formData.email.trim()) {
                newErrors.email = "Email address is required";
            } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
                newErrors.email = "Please enter a valid email address";
            }
            if (!formData.phone.trim()) newErrors.phone = "Phone number is required";
            if (!formData.country.trim()) newErrors.country = "Country is required";
        }

        if (step === 2) {
            if (!formData.selectedCourse) newErrors.selectedCourse = "Please select a course";
        }

        if (step === 3) {
            if (!formData.agreeTerms) {
                newErrors.agreeTerms = "Please agree to the terms to proceed";
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleNext = () => {
        if (validateStep(currentStep)) {
            setCurrentStep((prev) => Math.min(prev + 1, 3));
            window.scrollTo({ top: 150, behavior: "smooth" });
        }
    };

    const handlePrev = () => {
        setCurrentStep((prev) => Math.max(prev - 1, 1));
        window.scrollTo({ top: 150, behavior: "smooth" });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateStep(3)) return;

        setApiError("");
        setIsSubmitting(true);
        try {
            const res = await isseApi.submitApplication({
                ...formData,
                motivation: formData.motivation || (isAdmissionsOpen ? "Standard Cohort Application" : "Waitlist Priority Registration")
            });

            const refId = res?.data?.reference_id || ("ISSE-" + Math.floor(100000 + Math.random() * 900000));
            setRegistrationId(refId);
            setIsSubmitted(true);
            window.scrollTo({ top: 100, behavior: "smooth" });
        } catch (err) {
            console.error("Application submission failed:", err);
            setApiError(err.message || "Failed to submit application. Please check your connection and try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const selectedCourseDetails = allCourses.find((c) => c.id === formData.selectedCourse);

    return (
        <Layout>
            <section className="pt-28 sm:pt-36 pb-16 sm:pb-24 bg-slate-50 min-h-screen">
                <div className="container mx-auto px-4 sm:px-6 max-w-3xl">
                    
                    {/* Header */}
                    <div className="text-center mb-8 sm:mb-10">
                        {isAdmissionsOpen ? (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold uppercase tracking-wider mb-3 shadow-2xs">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                Admissions Open & Active
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold uppercase tracking-wider mb-3 shadow-2xs">
                                <span className="w-2 h-2 rounded-full bg-amber-500" />
                                Admissions Closed / Waitlist Priority
                            </span>
                        )}

                        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-primary tracking-tight">
                            {isAdmissionsOpen ? "Apply Online" : "Join Cohort Waitlist"}
                        </h1>
                        <p className="text-sm text-slate-500 font-medium mt-1.5 max-w-md mx-auto">
                            {isAdmissionsOpen
                                ? "Complete this quick registration to join upcoming ISSE cohorts."
                                : "The current cohort is full. Submit below to gain priority enrollment for the next cohort."}
                        </p>
                    </div>

                    {!isSubmitted ? (
                        <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-10 shadow-sm border border-slate-200/80">
                            
                            {!isAdmissionsOpen && (
                                <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs flex items-start gap-3">
                                    <HiOutlineInformationCircle className="text-amber-600 text-lg shrink-0 mt-0.5" />
                                    <div>
                                        <strong className="block font-bold mb-0.5">Admissions Notice:</strong>
                                        Active cohort enrollment is currently closed. All applications submitted now will be reserved on the official <strong>Priority Waitlist</strong> and evaluated first when the next cycle commences.
                                    </div>
                                </div>
                            )}
                            
                            {/* Stepper Progress Bar */}
                            <div className="mb-8">
                                {/* Mobile Step Text */}
                                <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-3 sm:hidden">
                                    <span className="text-primary">Step {currentStep} of 3</span>
                                    <span>{steps[currentStep - 1].label}</span>
                                </div>

                                {/* Progress Bar & Dots */}
                                <div className="relative flex items-center justify-between">
                                    {/* Background Track */}
                                    <div className="absolute left-0 top-1/2 -translate-y-1/2 h-1 w-full bg-slate-100 rounded-full z-0" />
                                    {/* Active Track */}
                                    <div
                                        className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-accent rounded-full transition-all duration-300 z-0"
                                        style={{ width: `${((currentStep - 1) / (steps.length - 1)) * 100}%` }}
                                    />

                                    {steps.map((step) => {
                                        const isCompleted = currentStep > step.number;
                                        const isActive = currentStep === step.number;

                                        return (
                                            <div
                                                key={step.number}
                                                className="relative z-10 flex flex-col items-center"
                                            >
                                                <button
                                                    type="button"
                                                    disabled={currentStep < step.number}
                                                    onClick={() => {
                                                        if (step.number < currentStep) setCurrentStep(step.number);
                                                    }}
                                                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                                                        isCompleted
                                                            ? "bg-accent text-primary cursor-pointer shadow-sm"
                                                            : isActive
                                                            ? "bg-primary text-white ring-4 ring-accent/20 shadow-sm"
                                                            : "bg-slate-100 text-slate-400 cursor-not-allowed"
                                                    }`}
                                                >
                                                    {isCompleted ? <HiOutlineCheck className="text-sm stroke-[3]" /> : step.number}
                                                </button>
                                                <span
                                                    className={`hidden sm:block text-xs font-bold mt-2 transition-colors ${
                                                        isActive ? "text-primary" : isCompleted ? "text-slate-700" : "text-slate-400"
                                                    }`}
                                                >
                                                    {step.label}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Form Content */}
                            <form onSubmit={handleSubmit} noValidate>
                                <AnimatePresence mode="wait">
                                    {/* STEP 1: Personal Info */}
                                    {currentStep === 1 && (
                                        <motion.div
                                            key="step1"
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -8 }}
                                            transition={{ duration: 0.2 }}
                                            className="space-y-4 sm:space-y-5"
                                        >
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        First Name <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="relative">
                                                        <HiOutlineUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                                        <input
                                                            type="text"
                                                            name="firstName"
                                                            value={formData.firstName}
                                                            onChange={handleChange}
                                                            placeholder="John"
                                                            className={`w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border ${
                                                                errors.firstName ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                                                            } focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all`}
                                                        />
                                                    </div>
                                                    {errors.firstName && (
                                                        <p className="text-rose-500 text-xs mt-1 font-semibold">{errors.firstName}</p>
                                                    )}
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Last Name <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="relative">
                                                        <HiOutlineUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                                        <input
                                                            type="text"
                                                            name="lastName"
                                                            value={formData.lastName}
                                                            onChange={handleChange}
                                                            placeholder="Doe"
                                                            className={`w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border ${
                                                                errors.lastName ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                                                            } focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all`}
                                                        />
                                                    </div>
                                                    {errors.lastName && (
                                                        <p className="text-rose-500 text-xs mt-1 font-semibold">{errors.lastName}</p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Email Address <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="relative">
                                                        <HiOutlineMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                                        <input
                                                            type="email"
                                                            name="email"
                                                            value={formData.email}
                                                            onChange={handleChange}
                                                            placeholder="john@example.com"
                                                            className={`w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border ${
                                                                errors.email ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                                                            } focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all`}
                                                        />
                                                    </div>
                                                    {errors.email && (
                                                        <p className="text-rose-500 text-xs mt-1 font-semibold">{errors.email}</p>
                                                    )}
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Phone Number <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="relative">
                                                        <HiOutlinePhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                                        <input
                                                            type="tel"
                                                            name="phone"
                                                            value={formData.phone}
                                                            onChange={handleChange}
                                                            placeholder="+1 (555) 000-0000"
                                                            className={`w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border ${
                                                                errors.phone ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                                                            } focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all`}
                                                        />
                                                    </div>
                                                    {errors.phone && (
                                                        <p className="text-rose-500 text-xs mt-1 font-semibold">{errors.phone}</p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Country of Residence <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="relative">
                                                        <HiOutlineGlobeAlt className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-base" />
                                                        <input
                                                            type="text"
                                                            name="country"
                                                            value={formData.country}
                                                            onChange={handleChange}
                                                            placeholder="e.g. Canada, Ghana, Nigeria, UK"
                                                            className={`w-full pl-10 pr-3.5 py-3 rounded-xl bg-slate-50 border ${
                                                                errors.country ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                                                            } focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all`}
                                                        />
                                                    </div>
                                                    {errors.country && (
                                                        <p className="text-rose-500 text-xs mt-1 font-semibold">{errors.country}</p>
                                                    )}
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        City / Region
                                                    </label>
                                                    <input
                                                        type="text"
                                                        name="city"
                                                        value={formData.city}
                                                        onChange={handleChange}
                                                        placeholder="e.g. Toronto / Accra"
                                                        className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                                    />
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {/* STEP 2: Course & Learning Format */}
                                    {currentStep === 2 && (
                                        <motion.div
                                            key="step2"
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -8 }}
                                            transition={{ duration: 0.2 }}
                                            className="space-y-4 sm:space-y-5"
                                        >
                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                    Select Course <span className="text-rose-500">*</span>
                                                </label>
                                                <select
                                                    name="selectedCourse"
                                                    value={formData.selectedCourse}
                                                    onChange={handleChange}
                                                    className={`w-full px-3.5 py-3 rounded-xl bg-slate-50 border ${
                                                        errors.selectedCourse ? "border-rose-500 bg-rose-50/20" : "border-slate-200"
                                                    } focus:bg-white focus:border-accent outline-none text-sm font-semibold text-primary transition-all cursor-pointer`}
                                                >
                                                    <option value="">-- Choose a course --</option>
                                                    {allCourses.map((c) => (
                                                        <option key={c.id} value={c.id}>
                                                            {c.title} ({c.category})
                                                        </option>
                                                    ))}
                                                </select>
                                                {errors.selectedCourse && (
                                                    <p className="text-rose-500 text-xs mt-1 font-semibold">{errors.selectedCourse}</p>
                                                )}
                                            </div>

                                            {/* Course Quick Summary Pill */}
                                            {selectedCourseDetails && (
                                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between flex-wrap gap-2 text-xs">
                                                    <div>
                                                        <span className="font-bold text-primary block">{selectedCourseDetails.title}</span>
                                                        <span className="text-slate-500 text-[11px]">{selectedCourseDetails.category}</span>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-slate-600 font-semibold text-[11px]">
                                                        <span className="flex items-center gap-1"><HiOutlineClock className="text-accent" /> {selectedCourseDetails.duration}</span>
                                                        <span className="flex items-center gap-1"><HiOutlineAcademicCap className="text-accent" /> {selectedCourseDetails.level}</span>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Learning Mode
                                                    </label>
                                                    <select
                                                        name="learningMode"
                                                        value={formData.learningMode}
                                                        onChange={handleChange}
                                                        className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                                    >
                                                        <option value="Online (Self-Paced + Live Mentorship)">Online (Self-Paced + Mentorship)</option>
                                                        <option value="Live Virtual Global Cohort">Live Virtual Cohort</option>
                                                        <option value="Hybrid (In-Person + Online)">Hybrid (In-Person + Online)</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Experience Level
                                                    </label>
                                                    <select
                                                        name="experienceLevel"
                                                        value={formData.experienceLevel}
                                                        onChange={handleChange}
                                                        className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                                    >
                                                        <option value="Beginner / Student">Beginner / Student</option>
                                                        <option value="Early-Career (1-3 yrs)">Early-Career (1-3 yrs)</option>
                                                        <option value="Mid-Level (4+ yrs)">Mid-Level (4+ yrs)</option>
                                                        <option value="Business Owner / Founder">Business Owner / Founder</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}

                                    {/* STEP 3: Review & Submit */}
                                    {currentStep === 3 && (
                                        <motion.div
                                            key="step3"
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -8 }}
                                            transition={{ duration: 0.2 }}
                                            className="space-y-4 sm:space-y-5"
                                        >
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Highest Qualification
                                                    </label>
                                                    <select
                                                        name="highestEducation"
                                                        value={formData.highestEducation}
                                                        onChange={handleChange}
                                                        className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                                    >
                                                        <option value="High School / Diploma">High School / Secondary Diploma</option>
                                                        <option value="Vocational / TVET">Vocational / TVET Diploma</option>
                                                        <option value="Bachelor's Degree">Bachelor's Degree</option>
                                                        <option value="Master's / Postgraduate">Master's / Postgraduate</option>
                                                    </select>
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                        Current Status
                                                    </label>
                                                    <select
                                                        name="currentStatus"
                                                        value={formData.currentStatus}
                                                        onChange={handleChange}
                                                        className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all"
                                                    >
                                                        <option value="Student">Student</option>
                                                        <option value="Graduate / Job Seeker">Graduate / Job Seeker</option>
                                                        <option value="Employed">Employed (Upskilling)</option>
                                                        <option value="Self-Employed">Self-Employed / Freelancer</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                                    Why are you applying? <span className="text-slate-400 font-normal">(Optional)</span>
                                                </label>
                                                <textarea
                                                    name="motivation"
                                                    rows="3"
                                                    value={formData.motivation}
                                                    onChange={handleChange}
                                                    placeholder="Briefly describe what you hope to achieve through this course..."
                                                    className="w-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-accent outline-none text-sm text-primary transition-all resize-none"
                                                />
                                            </div>

                                            {/* Summary Recap Box */}
                                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                                <span className="font-bold text-primary block mb-2">Application Summary</span>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-600">
                                                    <div><strong className="text-slate-900">Name:</strong> {formData.firstName} {formData.lastName}</div>
                                                    <div><strong className="text-slate-900">Email:</strong> {formData.email}</div>
                                                    <div><strong className="text-slate-900">Course:</strong> {selectedCourseDetails?.title || "Selected Course"}</div>
                                                    <div><strong className="text-slate-900">Mode:</strong> {formData.learningMode}</div>
                                                </div>
                                            </div>

                                            {/* Terms Checkbox */}
                                            <div>
                                                <label className="flex items-start gap-3 cursor-pointer select-none">
                                                    <input
                                                        type="checkbox"
                                                        name="agreeTerms"
                                                        checked={formData.agreeTerms}
                                                        onChange={handleChange}
                                                        className="mt-1 w-4 h-4 text-accent border-slate-300 rounded focus:ring-accent accent-accent"
                                                    />
                                                    <span className="text-xs text-slate-600 font-medium leading-relaxed">
                                                        I certify that the information provided is accurate and agree to ISSE's{" "}
                                                        <Link to="/terms-of-service" className="text-accent underline font-bold" target="_blank">
                                                            Terms of Service
                                                        </Link>{" "}
                                                        and{" "}
                                                        <Link to="/privacy-policy" className="text-accent underline font-bold" target="_blank">
                                                            Privacy Policy
                                                        </Link>
                                                        .
                                                    </span>
                                                </label>
                                                {errors.agreeTerms && (
                                                    <p className="text-rose-500 text-xs mt-1.5 font-bold">{errors.agreeTerms}</p>
                                                )}
                                            </div>

                                            {apiError && (
                                                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                                                    ⚠️ {apiError}
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {/* Action Buttons */}
                                <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between gap-3">
                                    {currentStep > 1 ? (
                                        <button
                                            type="button"
                                            onClick={handlePrev}
                                            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                                        >
                                            <HiOutlineArrowLeft className="text-sm" /> Back
                                        </button>
                                    ) : (
                                        <div />
                                    )}

                                    {currentStep < 3 ? (
                                        <button
                                            type="button"
                                            onClick={handleNext}
                                            className="btn-accent !py-2.5 !px-6 flex items-center gap-2 !text-xs font-bold"
                                        >
                                            Next Step <HiOutlineArrowRight className="text-sm" />
                                        </button>
                                    ) : (
                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="btn-accent !py-3 !px-8 flex items-center justify-center gap-2 !text-xs font-bold shadow-md"
                                        >
                                            {isSubmitting ? (
                                                <span className="flex items-center gap-2">
                                                    <span className="animate-spin w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full" />
                                                    Submitting...
                                                </span>
                                            ) : (
                                                <>
                                                    {isAdmissionsOpen ? "Submit Application" : "Join Priority Waitlist"} <HiOutlineCheckCircle className="text-base" />
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </form>
                        </div>
                    ) : (
                        /* SUCCESS SCREEN */
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-white rounded-2xl sm:rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-200 text-center max-w-lg mx-auto"
                        >
                            <div className="w-16 h-16 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center text-3xl mx-auto mb-4 border border-emerald-100">
                                <HiOutlineCheckCircle />
                            </div>

                            <span className="text-xs font-bold uppercase tracking-wider text-accent block mb-1">
                                Application Submitted
                            </span>
                            <h2 className="text-2xl font-black text-primary mb-2">
                                Thank You, {formData.firstName}!
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed mb-6">
                                Your application for <strong className="text-primary">{selectedCourseDetails?.title || "ISSE Course"}</strong> has been received.
                            </p>

                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 mb-6">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                                    Application Reference
                                </span>
                                <span className="text-xl font-black text-primary font-mono tracking-wide">
                                    {registrationId}
                                </span>
                            </div>

                            <div className="flex flex-col sm:flex-row justify-center gap-3">
                                <Link to="/courses" className="btn-accent !py-2.5 !px-6 text-xs text-center font-bold">
                                    Browse Courses
                                </Link>
                                <Link to="/" className="px-6 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-colors text-center">
                                    Return Home
                                </Link>
                            </div>
                        </motion.div>
                    )}
                </div>
            </section>
        </Layout>
    );
};

export default Apply;
