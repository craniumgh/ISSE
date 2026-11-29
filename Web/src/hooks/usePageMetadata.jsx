import { useEffect } from 'react';
import { getPageMetadata, getPageKeywords } from '../data/pageMetadata';

/**
 * Custom hook to set comprehensive page metadata for SEO
 * Optimized according to Google SEO Guidelines
 * Title: 50-60 characters | Description: 150-160 characters | Keywords: 200-250 characters
 * @param {string} pageKey - The key of the page from pageMetadata
 * @param {string} customTitle - Optional custom title to override default (50-60 chars)
 * @param {string} customDescription - Optional custom description to override default (150-160 chars)
 * @param {string} customKeywords - Optional custom keywords to override default (200-250 chars)
 */
export const usePageMetadata = (pageKey, customTitle = null, customDescription = null, customKeywords = null) => {
    useEffect(() => {
        const metadata = getPageMetadata(pageKey);

        // Helper function to validate character limits
        const validateLength = (text, maxLength, type) => {
            if (text && text.length > maxLength) {
                console.warn(`Warning: ${type} exceeds recommended length of ${maxLength} characters. Current: ${text.length} chars`);
            }
            return text;
        };

        // Set page title (50-60 characters recommended)
        const title = validateLength(customTitle || metadata.title, 60, 'Title');
        document.title = title;

        // Set meta description (150-160 characters recommended)
        const description = validateLength(customDescription || metadata.description, 160, 'Description');
        let metaDescription = document.querySelector('meta[name="description"]');

        if (!metaDescription) {
            metaDescription = document.createElement('meta');
            metaDescription.name = 'description';
            document.head.appendChild(metaDescription);
        }
        metaDescription.content = description;

        // Set keywords (200-250 characters recommended)
        const keywords = validateLength(customKeywords || getPageKeywords(pageKey), 250, 'Keywords');
        let metaKeywords = document.querySelector('meta[name="keywords"]');

        if (!metaKeywords) {
            metaKeywords = document.createElement('meta');
            metaKeywords.name = 'keywords';
            document.head.appendChild(metaKeywords);
        }
        metaKeywords.content = keywords;

        // Set author
        let metaAuthor = document.querySelector('meta[name="author"]');
        if (!metaAuthor) {
            metaAuthor = document.createElement('meta');
            metaAuthor.name = 'author';
            document.head.appendChild(metaAuthor);
        }
        metaAuthor.content = 'ISSE';

        // Set Open Graph meta tags
        let ogTitle = document.querySelector('meta[property="og:title"]');
        if (!ogTitle) {
            ogTitle = document.createElement('meta');
            ogTitle.setAttribute('property', 'og:title');
            document.head.appendChild(ogTitle);
        }
        ogTitle.content = title;

        let ogDescription = document.querySelector('meta[property="og:description"]');
        if (!ogDescription) {
            ogDescription = document.createElement('meta');
            ogDescription.setAttribute('property', 'og:description');
            document.head.appendChild(ogDescription);
        }
        ogDescription.content = description;

        let ogUrl = document.querySelector('meta[property="og:url"]');
        if (!ogUrl) {
            ogUrl = document.createElement('meta');
            ogUrl.setAttribute('property', 'og:url');
            document.head.appendChild(ogUrl);
        }
        ogUrl.content = window.location.href;

        let ogType = document.querySelector('meta[property="og:type"]');
        if (!ogType) {
            ogType = document.createElement('meta');
            ogType.setAttribute('property', 'og:type');
            document.head.appendChild(ogType);
        }
        ogType.content = 'website';

        let ogSiteName = document.querySelector('meta[property="og:site_name"]');
        if (!ogSiteName) {
            ogSiteName = document.createElement('meta');
            ogSiteName.setAttribute('property', 'og:site_name');
            document.head.appendChild(ogSiteName);
        }
        ogSiteName.content = 'ISSE';

        // Set Twitter Card meta tags
        let twitterCard = document.querySelector('meta[name="twitter:card"]');
        if (!twitterCard) {
            twitterCard = document.createElement('meta');
            twitterCard.name = 'twitter:card';
            document.head.appendChild(twitterCard);
        }
        twitterCard.content = 'summary_large_image';

        let twitterTitle = document.querySelector('meta[name="twitter:title"]');
        if (!twitterTitle) {
            twitterTitle = document.createElement('meta');
            twitterTitle.name = 'twitter:title';
            document.head.appendChild(twitterTitle);
        }
        twitterTitle.content = title;

        let twitterDescription = document.querySelector('meta[name="twitter:description"]');
        if (!twitterDescription) {
            twitterDescription = document.createElement('meta');
            twitterDescription.name = 'twitter:description';
            document.head.appendChild(twitterDescription);
        }
        twitterDescription.content = description;

        let twitterSite = document.querySelector('meta[name="twitter:site"]');
        if (!twitterSite) {
            twitterSite = document.createElement('meta');
            twitterSite.name = 'twitter:site';
            document.head.appendChild(twitterSite);
        }
        twitterSite.content = '@ISSEGlobal';

        let twitterCreator = document.querySelector('meta[name="twitter:creator"]');
        if (!twitterCreator) {
            twitterCreator = document.createElement('meta');
            twitterCreator.name = 'twitter:creator';
            document.head.appendChild(twitterCreator);
        }
        twitterCreator.content = '@ISSEGlobal';

        // Set additional SEO meta tags
        let robots = document.querySelector('meta[name="robots"]');
        if (!robots) {
            robots = document.createElement('meta');
            robots.name = 'robots';
            document.head.appendChild(robots);
        }
        robots.content = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

        let language = document.querySelector('meta[name="language"]');
        if (!language) {
            language = document.createElement('meta');
            language.name = 'language';
            document.head.appendChild(language);
        }
        language.content = 'English';

        let revisitAfter = document.querySelector('meta[name="revisit-after"]');
        if (!revisitAfter) {
            revisitAfter = document.createElement('meta');
            revisitAfter.name = 'revisit-after';
            document.head.appendChild(revisitAfter);
        }
        revisitAfter.content = '7 days';

        // Set canonical URL
        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
            canonical = document.createElement('link');
            canonical.rel = 'canonical';
            document.head.appendChild(canonical);
        }
        canonical.href = window.location.href;

        // Set theme color
        let themeColor = document.querySelector('meta[name="theme-color"]');
        if (!themeColor) {
            themeColor = document.createElement('meta');
            themeColor.name = 'theme-color';
            document.head.appendChild(themeColor);
        }
        themeColor.content = '#0f172a';

        // Set application name
        let appName = document.querySelector('meta[name="application-name"]');
        if (!appName) {
            appName = document.createElement('meta');
            appName.name = 'application-name';
            document.head.appendChild(appName);
        }
        appName.content = 'ISSE';

        // Set MS application tile color
        let msTileColor = document.querySelector('meta[name="msapplication-TileColor"]');
        if (!msTileColor) {
            msTileColor = document.createElement('meta');
            msTileColor.name = 'msapplication-TileColor';
            document.head.appendChild(msTileColor);
        }
        msTileColor.content = '#0f172a';

    }, [pageKey, customTitle, customDescription, customKeywords]);
};

/**
 * Component wrapper for setting page metadata
 * @param {Object} props - Component props
 * @param {string} props.pageKey - The key of the page from pageMetadata
 * @param {string} props.customTitle - Optional custom title
 * @param {string} props.customDescription - Optional custom description
 * @param {string} props.customKeywords - Optional custom keywords
 * @param {React.ReactNode} props.children - Child components
 */
export const PageMetadata = ({ pageKey, customTitle, customDescription, customKeywords, children }) => {
    usePageMetadata(pageKey, customTitle, customDescription, customKeywords);
    return children;
};

export default usePageMetadata; 
