// Custom Web Vitals Implementation
// Function to send metrics to analytics
function sendToAnalytics(metric) {
    // You can send to Google Analytics, your own analytics, or console for now
    console.log('Web Vital:', metric.name, metric.value, metric.id);

    // Example: Send to Google Analytics 4
    if (window.gtag) {
        window.gtag('event', metric.name, {
            event_category: 'Web Vitals',
            event_label: metric.id,
            value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value),
            non_interaction: true,
        });
    }

    // Example: Send to your own analytics endpoint
    // fetch('/api/analytics/web-vitals', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(metric)
    // });
}

// Function to get metric rating
function getMetricRating(metric) {
    const { name, value } = metric;

    switch (name) {
        case 'CLS':
            return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
        case 'FID':
            return value <= 100 ? 'good' : value <= 300 ? 'needs-improvement' : 'poor';
        case 'FCP':
            return value <= 1800 ? 'good' : value <= 3000 ? 'needs-improvement' : 'poor';
        case 'LCP':
            return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
        case 'TTFB':
            return value <= 800 ? 'good' : value <= 1800 ? 'needs-improvement' : 'poor';
        default:
            return 'unknown';
    }
}

// Enhanced metric reporting with ratings
function reportWebVitals(metric) {
    const rating = getMetricRating(metric);
    const color = rating === 'good' ? '🟢' : rating === 'needs-improvement' ? '🟡' : '🔴';

    console.group(`${color} Web Vital: ${metric.name}`);
    console.log('Value:', metric.value);
    console.log('Rating:', rating);
    console.log('ID:', metric.id);
    console.log('Navigation Type:', metric.navigationType);
    console.groupEnd();

    // Send to analytics
    sendToAnalytics(metric);

    // Store in localStorage for debugging
    const storedMetrics = JSON.parse(localStorage.getItem('webVitals') || '{}');
    storedMetrics[metric.name] = {
        value: metric.value,
        rating,
        timestamp: Date.now(),
        id: metric.id
    };
    localStorage.setItem('webVitals', JSON.stringify(storedMetrics));
}

// Custom Web Vitals Implementation
function getCLS(callback) {
    let clsValue = 0;
    let clsEntries = [];
    let sessionEntries = [];
    let sessionId = Date.now();
    let sessionValue = 0;

    function updateCLS() {
        const firstEntry = clsEntries[0];
        const lastEntry = clsEntries[clsEntries.length - 1];

        if (firstEntry && lastEntry) {
            clsValue = lastEntry.value - firstEntry.value;
            callback({
                name: 'CLS',
                value: clsValue,
                id: sessionId,
                navigationType: 'navigate'
            });
        }
    }

    function handleLayoutShift(entry) {
        if (!entry.hadRecentInput) {
            clsEntries.push(entry);
            sessionEntries.push(entry);
            sessionValue += entry.value;
            updateCLS();
        }
    }

    if ('PerformanceObserver' in window) {
        try {
            const observer = new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    handleLayoutShift(entry);
                }
            });
            observer.observe({ entryTypes: ['layout-shift'] });
        } catch (e) {
            console.warn('CLS monitoring not supported');
        }
    }
}

function getFID(callback) {
    function handleFirstInput(entry) {
        callback({
            name: 'FID',
            value: entry.processingStart - entry.startTime,
            id: entry.id,
            navigationType: 'navigate'
        });
    }

    if ('PerformanceObserver' in window) {
        try {
            const observer = new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    handleFirstInput(entry);
                }
            });
            observer.observe({ entryTypes: ['first-input'] });
        } catch (e) {
            console.warn('FID monitoring not supported');
        }
    }
}

function getFCP(callback) {
    function handleFirstContentfulPaint(entry) {
        callback({
            name: 'FCP',
            value: entry.startTime,
            id: entry.id,
            navigationType: 'navigate'
        });
    }

    if ('PerformanceObserver' in window) {
        try {
            const observer = new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    handleFirstContentfulPaint(entry);
                }
            });
            observer.observe({ entryTypes: ['first-contentful-paint'] });
        } catch (e) {
            console.warn('FCP monitoring not supported');
        }
    }
}

function getLCP(callback) {
    let lcpValue = 0;
    let lcpEntry = null;

    function updateLCP() {
        if (lcpEntry) {
            callback({
                name: 'LCP',
                value: lcpEntry.startTime,
                id: lcpEntry.id,
                navigationType: 'navigate'
            });
        }
    }

    function handleLargestContentfulPaint(entry) {
        if (entry.startTime > lcpValue) {
            lcpValue = entry.startTime;
            lcpEntry = entry;
            updateLCP();
        }
    }

    if ('PerformanceObserver' in window) {
        try {
            const observer = new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    handleLargestContentfulPaint(entry);
                }
            });
            observer.observe({ entryTypes: ['largest-contentful-paint'] });
        } catch (e) {
            console.warn('LCP monitoring not supported');
        }
    }
}

function getTTFB(callback) {
    const navigationEntry = performance.getEntriesByType('navigation')[0];
    if (navigationEntry) {
        callback({
            name: 'TTFB',
            value: navigationEntry.responseStart - navigationEntry.requestStart,
            id: navigationEntry.id,
            navigationType: navigationEntry.type
        });
    }
}

// Initialize Web Vitals tracking
export function initWebVitals() {
    // Report all Web Vitals
    getCLS(reportWebVitals);
    getFID(reportWebVitals);
    getFCP(reportWebVitals);
    getLCP(reportWebVitals);
    getTTFB(reportWebVitals);

    console.log('🌐 Web Vitals tracking initialized');
}

// Function to get stored metrics
export function getStoredWebVitals() {
    return JSON.parse(localStorage.getItem('webVitals') || '{}');
}

// Function to clear stored metrics
export function clearStoredWebVitals() {
    localStorage.removeItem('webVitals');
}

// Performance monitoring utilities
export function monitorPerformance() {
    // Monitor long tasks
    if ('PerformanceObserver' in window) {
        const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
                if (entry.duration > 100) {
                    console.warn('⚠️ Long task detected:', {
                        duration: entry.duration,
                        startTime: entry.startTime,
                        name: entry.name
                    });
                }
            }
        });

        try {
            observer.observe({ entryTypes: ['longtask'] });
        } catch (e) {
            console.warn('Long task monitoring not supported');
        }
    }

    // Monitor memory usage (if available)
    if ('memory' in performance) {
        setInterval(() => {
            const memory = performance.memory;
            if (memory.usedJSHeapSize > memory.jsHeapSizeLimit * 0.8) {
                console.warn('⚠️ High memory usage detected:', {
                    used: Math.round(memory.usedJSHeapSize / 1024 / 1024) + 'MB',
                    limit: Math.round(memory.jsHeapSizeLimit / 1024 / 1024) + 'MB'
                });
            }
        }, 30000); // Check every 30 seconds
    }
} 
