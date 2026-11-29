// Page-wise Titles and Descriptions for ISSE Project
// Optimized according to Google SEO Guidelines
// Title: 50-60 characters | Description: 150-160 characters

export const pageMetadata = {
    // Public Pages
    home: {
        title: "ISSE | Redefining Employability & Workforce Skills",
        description: "Institute of Soft Skills & Employability (ISSE) bridges the gap between education and employment with innovative global workforce programs."
    },

    about: {
        title: "About ISSE | Bridging Education and Employment",
        description: "Learn about ISSE's mission to professionalise workforce readiness training and our vision for a globally competent, ethical workforce."
    },

    programs: {
        title: "ISSE Programs | Innovative Workforce Skills",
        description: "Explore ISSE's 5 main program categories: Global Employability, Human Capital, Trade Skills, TVET Pathways, and Research Innovation."
    },

    countries: {
        title: "Global Presence | ISSE National Offices Worldwide",
        description: "ISSE operates globally with offices in Canada, Ghana, Cameroon, Nigeria, UK, and more. Explore our growing global network."
    },

    courses: {
        title: "Pilot Courses | Practical Workforce Training",
        description: "Enroll in ISSE pilot courses: Soft Skills, Leadership, Trade, and TVET. First-of-their-kind programs for the modern workplace."
    },

    gallery: {
        title: "Visual Journey | ISSE Impact Gallery",
        description: "Explore the visual story of ISSE's global impact, training sessions, and institutional growth through our official media gallery."
    },

    stories: {
        title: "Success Stories | ISSE Impact & Testimonials",
        description: "Read inspiring stories from our graduates and partners about how ISSE programs are transforming careers and institutions globally."
    },

    partnerships: {
        title: "Partner With ISSE | Global Workforce Collaboration",
        description: "Join our network of partners. We work with governments, universities, and employers to expand workforce readiness initiatives globally."
    },

    researchPolicy: {
        title: "Research & Policy | Shaping the Future of Work",
        description: "ISSE conducts research on skills development and workforce integration to supported policymakers and employer-aligned training."
    },

    contact: {
        title: "Contact ISSE | Connect With Our Global Team",
        description: "Have questions about ISSE? Reach out to our team for information on programs, pilot courses, or global partnerships."
    },

    apply: {
        title: "Apply Online | People & Program Registration - ISSE",
        description: "Register and apply for ISSE workforce readiness programs and courses. Transform your career with practical global skills."
    },

    notFound: {
        title: "404 - Page Not Found | ISSE",
        description: "The page you are looking for does not exist. Return to ISSE Home to explore our global workforce programs."
    }
};

// Helper function to get metadata for a specific page
export const getPageMetadata = (pageKey) => {
    return pageMetadata[pageKey] || {
        title: "ISSE - Institute of Soft Skills & Employability",
        description: "Professionalising workforce readiness and employability training globally."
    };
};

export const getPageTitle = (pageKey) => {
    const metadata = getPageMetadata(pageKey);
    return metadata.title;
};

export const getPageDescription = (pageKey) => {
    const metadata = getPageMetadata(pageKey);
    return metadata.description;
};

export const pageKeywords = {
    home: "ISSE, Soft Skills, Employability, Workforce Readiness, Global Training, Education to Employment",
    about: "ISSE mission, workforce readiness history, human capital development, global non-profit",
    programs: "workforce skills, employability framework, leadership training, trade skills, TVET pathways",
    countries: "ISSE Canada, ISSE Ghana, ISSE Nigeria, global offices, workforce development network",
    courses: "pilot courses, workplace communication, ethical leadership, export readiness, ICT training",
    gallery: "ISSE gallery, impact photos, training session images, global workforce visuals",
    stories: "ISSE testimonials, student success, career transformation, partnership impact",
    partnerships: "ISSE partners, corporate social responsibility, government education partners, TVET collaboration"
};

export const getPageKeywords = (pageKey) => {
    return pageKeywords[pageKey] || "ISSE, soft skills, employability, global workforce, training innovation";
};
