import React from "react";

// Crisp vector flags for ISSE member nations
export const FlagCanada = ({ className = "w-6 h-4" }) => (
    <svg viewBox="0 0 640 320" className={className} xmlns="http://www.w3.org/2000/svg">
        <rect width="640" height="320" fill="#FF0000" />
        <rect x="160" width="320" height="320" fill="#FFFFFF" />
        <path
            fill="#FF0000"
            d="M320 60l14 42 36-20-14 38 46 8-36 28 26 36-40-6-12 36-14-36-40 6 26-36-36-28 46-8-14-38 36 20z M312 222h16v40h-16z"
        />
    </svg>
);

export const FlagGhana = ({ className = "w-6 h-4" }) => (
    <svg viewBox="0 0 640 426.7" className={className} xmlns="http://www.w3.org/2000/svg">
        <rect width="640" height="142.2" fill="#E71D2F" />
        <rect y="142.2" width="640" height="142.2" fill="#FCD116" />
        <rect y="284.4" width="640" height="142.2" fill="#006B3F" />
        <polygon
            fill="#000000"
            points="320,154.2 338.8,212.1 399.7,212.1 350.4,247.9 369.3,305.8 320,270 270.7,305.8 289.6,247.9 240.3,212.1 301.2,212.1"
        />
    </svg>
);

export const FlagCameroon = ({ className = "w-6 h-4" }) => (
    <svg viewBox="0 0 640 426.7" className={className} xmlns="http://www.w3.org/2000/svg">
        <rect width="213.3" height="426.7" fill="#007A5E" />
        <rect x="213.3" width="213.3" height="426.7" fill="#CE1126" />
        <rect x="426.7" width="213.3" height="426.7" fill="#FCD116" />
        <polygon
            fill="#FCD116"
            points="320,173.3 332.6,212 373.2,212 340.3,235.9 352.9,274.6 320,250.7 287.1,274.6 299.7,235.9 266.8,212 307.4,212"
        />
    </svg>
);

export const FlagNigeria = ({ className = "w-6 h-4" }) => (
    <svg viewBox="0 0 640 320" className={className} xmlns="http://www.w3.org/2000/svg">
        <rect width="213.3" height="320" fill="#008751" />
        <rect x="213.3" width="213.3" height="320" fill="#FFFFFF" />
        <rect x="426.7" width="213.3" height="320" fill="#008751" />
    </svg>
);

export const FlagUK = ({ className = "w-6 h-4" }) => (
    <svg viewBox="0 0 640 320" className={className} xmlns="http://www.w3.org/2000/svg">
        <clipPath id="uk-clip">
            <rect width="640" height="320" />
        </clipPath>
        <g clipPath="url(#uk-clip)">
            <rect width="640" height="320" fill="#012169" />
            <path d="M0 0L640 320M640 0L0 320" stroke="#FFFFFF" strokeWidth="60" />
            <path d="M0 0L640 320M640 0L0 320" stroke="#C8102E" strokeWidth="20" />
            <path d="M320 0v320M0 160h640" stroke="#FFFFFF" strokeWidth="100" />
            <path d="M320 0v320M0 160h640" stroke="#C8102E" strokeWidth="60" />
        </g>
    </svg>
);

export const FlagKenya = ({ className = "w-6 h-4" }) => (
    <svg viewBox="0 0 640 426.7" className={className} xmlns="http://www.w3.org/2000/svg">
        <rect width="640" height="128" fill="#000000" />
        <rect y="128" width="640" height="21.3" fill="#FFFFFF" />
        <rect y="149.3" width="640" height="128" fill="#BB0000" />
        <rect y="277.3" width="640" height="21.3" fill="#FFFFFF" />
        <rect y="298.7" width="640" height="128" fill="#006600" />
        <ellipse cx="320" cy="213.3" rx="40" ry="80" fill="#BB0000" stroke="#FFFFFF" strokeWidth="6" />
        <ellipse cx="320" cy="213.3" rx="15" ry="50" fill="#000000" />
        <circle cx="320" cy="213.3" r="8" fill="#FFFFFF" />
    </svg>
);

export const FlagGlobal = ({ className = "w-6 h-4" }) => (
    <div className={`flex items-center justify-center bg-gradient-to-br from-primary to-slate-900 text-accent rounded overflow-hidden shadow-inner ${className}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4/5 h-4/5 text-accent">
            <circle cx="12" cy="12" r="10" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
    </div>
);

// Unified Country Logo / Flag Component
export const CountryFlag = ({ country, size = "md", showBorder = true, className = "" }) => {
    const sizeClasses = {
        sm: "w-5 h-3.5",
        md: "w-7 h-5",
        lg: "w-10 h-7",
        xl: "w-14 h-9.5",
        avatar: "w-10 h-10 rounded-full"
    };

    const cLower = (country || "").toLowerCase();

    let FlagComponent = FlagGlobal;
    if (cLower.includes("canada")) FlagComponent = FlagCanada;
    else if (cLower.includes("ghana")) FlagComponent = FlagGhana;
    else if (cLower.includes("cameroon")) FlagComponent = FlagCameroon;
    else if (cLower.includes("nigeria")) FlagComponent = FlagNigeria;
    else if (cLower.includes("united kingdom") || cLower.includes("uk") || cLower.includes("manchester")) FlagComponent = FlagUK;
    else if (cLower.includes("kenya") || cLower.includes("nairobi")) FlagComponent = FlagKenya;

    const baseClass = `${sizeClasses[size] || sizeClasses.md} ${showBorder ? "border border-slate-200/80 shadow-sm rounded overflow-hidden inline-block shrink-0 align-middle" : "inline-block shrink-0 align-middle"} ${className}`;

    return <FlagComponent className={baseClass} />;
};

export default CountryFlag;
