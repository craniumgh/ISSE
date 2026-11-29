import React from 'react';

// ISSE Pages
import Homepage from '../pages/Homepage';
import AboutISSE from '../pages/AboutISSE';
import Programs from '../pages/Programs';
import Countries from '../pages/Countries';
import Courses from '../pages/Courses';
import Partnerships from '../pages/Partnerships';
import ResearchPolicy from '../pages/ResearchPolicy';
import Contact from '../pages/Contact';
import Gallery from '../pages/Gallery';
import Stories from '../pages/Stories';
import PrivacyPolicy from '../pages/PrivacyPolicy';
import TermsOfService from '../pages/TermsOfService';
import Apply from '../pages/Apply';
import VerifyCertificate from '../pages/VerifyCertificate';
import NotFound from '../pages/NotFound';

export const pageRoutes = {
  home: '/',
  about: '/about-isse',
  programs: '/programs',
  countries: '/countries',
  courses: '/courses',
  gallery: '/gallery',
  stories: '/stories',
  partnerships: '/partnerships',
  researchPolicy: '/research-policy',
  contact: '/contact-us',
  apply: '/apply',
  register: '/register',
  privacyPolicy: '/privacy-policy',
  termsOfService: '/terms-of-service',
  verifyCertificate: '/verify-certificate',
};

export const publicRoutes = [
  { path: pageRoutes.home, element: <Homepage /> },
  { path: pageRoutes.about, element: <AboutISSE /> },
  { path: pageRoutes.programs, element: <Programs /> },
  { path: pageRoutes.countries, element: <Countries /> },
  { path: pageRoutes.courses, element: <Courses /> },
  { path: pageRoutes.gallery, element: <Gallery /> },
  { path: pageRoutes.stories, element: <Stories /> },
  { path: pageRoutes.partnerships, element: <Partnerships /> },
  { path: pageRoutes.researchPolicy, element: <ResearchPolicy /> },
  { path: pageRoutes.contact, element: <Contact /> },
  { path: pageRoutes.apply, element: <Apply /> },
  { path: pageRoutes.register, element: <Apply /> },
  { path: pageRoutes.privacyPolicy, element: <PrivacyPolicy /> },
  { path: pageRoutes.termsOfService, element: <TermsOfService /> },
  { path: pageRoutes.verifyCertificate, element: <VerifyCertificate /> },
  // 404 handler
  { path: '*', element: <NotFound /> },
];
