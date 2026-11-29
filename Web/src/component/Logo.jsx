import React from "react";
import { Link } from "react-router-dom";

const Logo = ({
    isScrolled = false,
    isDark = false,
    size = "md",
    className = "",
    onClick
}) => {
    // If isDark is true, or navbar is NOT scrolled (transparent over dark hero), it's on a dark background.
    const onDarkBackground = isDark || !isScrolled;

    // Extra prominent size variants
    const sizeConfig = {
        sm: "h-14 sm:h-16",
        md: "h-16 sm:h-20 md:h-24",
        lg: "h-24 sm:h-28 md:h-36"
    };

    const currentHeight = sizeConfig[size] || sizeConfig.md;

    return (
        <Link
            to="/"
            onClick={onClick}
            className={`inline-flex items-center group transition-all select-none ${className}`}
            aria-label="ISSE Global Home"
        >
            <div className="relative flex items-center justify-center">
                <img
                    src="/ISSE-removebg-preview.png"
                    alt="ISSE Logo"
                    className={`${currentHeight} w-auto object-contain transition-all duration-300 group-hover:scale-105 ${
                        onDarkBackground
                            ? "brightness-0 invert opacity-95 group-hover:opacity-100 drop-shadow-[0_2px_16px_rgba(255,255,255,0.3)]"
                            : "brightness-0 contrast-200 opacity-95 group-hover:opacity-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.15)]"
                    }`}
                />
            </div>
        </Link>
    );
};

export default Logo;
