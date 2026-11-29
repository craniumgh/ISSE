# ISSE - Institute of Soft Skills & Employability

Official web platform for the **Institute of Soft Skills & Employability (ISSE)** — a global non-profit institute dedicated to professionalising workforce readiness, TVET pathways, leadership, and employability training worldwide.

🌐 **Website**: [https://isse-global.org](https://isse-global.org)

---

## 📖 Table of Contents

- [About ISSE](#about-isse)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Scripts](#scripts)
- [Sitemap & SEO](#sitemap--seo)
- [License](#license)

---

## 🏛️ About ISSE

The Institute of Soft Skills & Employability (ISSE) bridges the critical gap between academic education and modern global employment demands. ISSE operates internationally across multiple countries (Canada, Ghana, Nigeria, Cameroon, UK, and more) to deliver competency-based frameworks, pilot courses, and human capital development initiatives.

### Core Program Pillars:
1. **Global Employability & Work Readiness**
2. **Human Capital & Leadership Development**
3. **Trade Skills & Apprenticeship**
4. **TVET Pathways & Vocational Integration**
5. **Research, Policy & Industry Innovation**

---

## 🚀 Key Features

- **Modern Responsive Design**: Built with React 18, Tailwind CSS, and Framer Motion for smooth micro-animations.
- **Dynamic SEO & Metadata Management**: Custom `usePageMetadata` hook ensuring 100% adherence to Google SEO Guidelines.
- **Dynamic Sitemap Generation**: Pre-build and automated sitemap generators for complete indexation across all static and dynamic routes.
- **Pilot Course Directory & Application Portal**: Interactive course catalog with real-time category filtering and online registration form.
- **Global Presence & Network Map**: Interactive exploration of ISSE national offices and partner institutions.
- **Web Vitals & Performance Monitoring**: Built-in Core Web Vitals telemetry tracking.

---

## 🛠️ Tech Stack

- **Framework**: React 18 + Vite 5
- **Routing**: React Router DOM v6
- **Styling**: Tailwind CSS + Vanilla CSS + PostCSS
- **Animations**: Framer Motion
- **Icons**: React Icons (Lucide, Feather, FontAwesome)
- **Data Management**: TanStack React Query v4
- **Notifications**: React Toastify

---

## 📁 Project Structure

```
├── docs/                 # Project documentation & guides
├── public/               # Public static assets & generated sitemap.xml
├── scripts/              # Build & cron automation scripts
│   ├── auto-sitemap-updater.js
│   └── generate-sitemap.js
├── src/
│   ├── component/        # Reusable UI components (Navbar, Footer, Modals, etc.)
│   ├── data/             # Static datasets (courses, programs, metadata, etc.)
│   ├── hooks/            # Custom React hooks (usePageMetadata, etc.)
│   ├── pages/            # Main application pages
│   ├── routes/           # Routing configuration
│   ├── utils/            # Utilities (sitemapGenerator, webVitals, etc.)
│   ├── App.jsx           # Main App component
│   ├── index.css         # Global stylesheets & design system
│   └── main.jsx          # App entrypoint
├── index.html            # HTML template with SEO tags & fonts
├── package.json          # Dependencies and scripts
├── tailwind.config.js    # Tailwind configuration & color themes
└── vite.config.js        # Vite configuration
```

---

## 💻 Getting Started

### Prerequisites
- Node.js (v18 or higher recommended)
- npm (v9 or higher)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/your-org/isse-website.git
cd isse-website
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open your browser at `http://localhost:5173`

---

## 📜 Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite local development server |
| `npm run build` | Builds production bundle |
| `npm run preview` | Previews the production build locally |
| `npm run build:sitemap` | Generates a fresh `public/sitemap.xml` |
| `npm run sitemap:update`| Runs the automated sitemap updater |
| `npm run sitemap:health`| Checks the validity and health of `sitemap.xml` |
| `npm run lint` | Runs ESLint checks across the codebase |

---

## 🔍 Sitemap & SEO

ISSE utilizes automated dynamic sitemap generation mapped to `https://isse-global.org`.

To update the sitemap manually:
```bash
npm run build:sitemap
```

To run a health check:
```bash
npm run sitemap:health
```

---

## 📄 License

All rights reserved © ISSE - Institute of Soft Skills & Employability.
