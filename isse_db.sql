-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost
-- Generation Time: Nov 08, 2026 at 07:29 PM
-- Server version: 8.0.46-0ubuntu0.24.04.4
-- PHP Version: 8.3.6

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `isse_db`
--

-- --------------------------------------------------------

--
-- Table structure for table `isse_applications`
--

CREATE TABLE `isse_applications` (
  `id` int NOT NULL,
  `reference_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `first_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `country` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gender` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `selected_program` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `selected_course` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cohort` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'January 2026',
  `learning_mode` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `experience_level` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `highest_education` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `current_status` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `motivation` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('pending','under_review','approved','rejected','enrolled','completed') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `admin_notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `isse_applications`
--

INSERT INTO `isse_applications` (`id`, `reference_id`, `first_name`, `last_name`, `email`, `phone`, `country`, `city`, `gender`, `selected_program`, `selected_course`, `cohort`, `learning_mode`, `experience_level`, `highest_education`, `current_status`, `motivation`, `status`, `admin_notes`, `created_at`, `updated_at`) VALUES
(4, 'ISSE-808711', 'Amit', 'Carpenter', 'amitcarpenter199@gmail.com', '+919302394128', 'India', 'indore', NULL, 'General Program', 'construction-workplace-safety', 'January 2026', 'Online (Self-Paced + Live Mentorship)', 'Beginner / Student', 'Bachelor\'s Degree', 'Job Seeker / Graduate', 'i am applying for my self', 'enrolled', '', '2026-09-15 18:57:32', '2026-09-17 09:49:29'),
(5, 'ISSE-100201', 'John', 'Doe', 'john.doe@example.com', '+1 555 0192', 'United States', NULL, NULL, 'Professional Certificate in Leadership', 'Leadership & Executive Decision Making', 'January 2026', 'Online', NULL, NULL, NULL, 'Executive growth', 'completed', NULL, '2026-09-17 09:51:53', '2026-09-17 09:51:53'),
(6, 'ISSE-100202', 'Mary', 'Smith', 'mary.smith@example.com', '+44 7911 123456', 'United Kingdom', NULL, NULL, 'Professional Certificate in Leadership', 'Leadership & Executive Decision Making', 'January 2026', 'Online', NULL, NULL, NULL, 'Leadership development', 'completed', NULL, '2026-09-17 09:51:53', '2026-09-17 09:51:53'),
(7, 'ISSE-100203', 'Peter', 'Mensah', 'peter.mensah@example.com', '+233 24 123 4567', 'Ghana', NULL, NULL, 'Professional Certificate in Leadership', 'Strategic Leadership in Africa', 'January 2026', 'Hybrid', NULL, NULL, NULL, 'Executive management', 'completed', NULL, '2026-09-17 09:51:53', '2026-09-17 09:51:53'),
(8, 'ISSE-100204', 'Amina', 'Al-Mansoor', 'amina.m@example.com', '+971 50 123 4567', 'UAE', NULL, NULL, 'Executive Diploma in AI & Strategy', 'AI for Enterprise Transformation', 'January 2026', 'Online', NULL, NULL, NULL, 'AI transformation', 'completed', NULL, '2026-09-17 09:51:54', '2026-09-17 09:51:54'),
(9, 'ISSE-100205', 'Carlos', 'Rodriguez', 'carlos.r@example.com', '+34 600 123 456', 'Spain', NULL, NULL, 'Global Sustainability & ESG Management', 'Corporate Sustainability Standards', 'January 2026', 'Online', NULL, NULL, NULL, 'ESG compliance', 'completed', NULL, '2026-09-17 09:51:54', '2026-09-17 09:51:54'),
(10, 'ISSE-593679', 'AKOSUA', 'ADAYI', 'akosadayi@gmail.com', '+233244974345', 'Ghana', 'Accra', NULL, 'ict-global-workplaces', 'ict-global-workplaces', 'January 2026', 'Online (Self-Paced + Live Mentorship)', 'Business Owner / Founder', 'Master\'s / Postgraduate', 'Employed', 'Standard Cohort Application', 'pending', NULL, '2026-09-23 14:37:52', '2026-09-23 14:37:52'),
(11, 'ISSE-673115', 'Abdulfatah', 'Masud', 'fatah.masud2002@gmail.com', '+233548213379', 'Ghana', 'Darkuman', NULL, 'national-service-accelerator', 'national-service-accelerator', 'January 2026', 'Online (Self-Paced + Live Mentorship)', 'Beginner / Student', 'Bachelor\'s Degree', 'Job Seeker / Graduate', 'Standard Cohort Application', 'pending', NULL, '2026-09-30 23:28:06', '2026-09-30 23:28:06'),
(12, 'ISSE-771396', 'Khan', 'Farhana', 'kf131040@gmail.com', '+8801682684175', 'Bangladesh', 'Dhaka', NULL, 'workplace-communication', 'workplace-communication', 'January 2026', 'Online (Self-Paced + Live Mentorship)', 'Beginner / Student', 'Bachelor\'s Degree', 'Job Seeker / Graduate', 'Standard Cohort Application', 'pending', NULL, '2026-10-01 19:53:45', '2026-10-01 19:53:45');

-- --------------------------------------------------------

--
-- Table structure for table `isse_certificates`
--

CREATE TABLE `isse_certificates` (
  `id` int NOT NULL,
  `certificate_no` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `holder_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `holder_email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `program_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cohort_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `completion_date` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `issue_date` date DEFAULT NULL,
  `grade` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'Distinction',
  `status` enum('Valid','Revoked','Expired') COLLATE utf8mb4_unicode_ci DEFAULT 'Valid',
  `email_status` enum('pending','emailed','failed') COLLATE utf8mb4_unicode_ci DEFAULT 'pending',
  `metadata` json DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `isse_certificates`
--

INSERT INTO `isse_certificates` (`id`, `certificate_no`, `holder_name`, `holder_email`, `program_name`, `cohort_name`, `completion_date`, `issue_date`, `grade`, `status`, `email_status`, `metadata`, `created_at`, `updated_at`) VALUES
(1, 'ISSE-2026-PCL-JAN-00053', 'John Doe', 'john.doe@example.com', 'Professional Certificate in Leadership', 'January 2026', 'March 2026', NULL, 'Distinction', 'Valid', 'emailed', NULL, '2026-09-17 08:49:18', '2026-09-17 09:51:54'),
(2, 'ISSE-2026-AIX-JAN-00012', 'Sarah Jenkins', 'sarah.j@example.com', 'Executive Diploma in AI & Strategy', 'January 2026', 'March 2026', NULL, 'Distinction', 'Valid', 'emailed', NULL, '2026-09-17 08:49:18', '2026-09-17 09:51:54'),
(3, 'ISSE-2025-GLM-OCT-00088', 'Michael Chen', 'm.chen@example.com', 'Global Sustainability Management', 'October 2025', 'December 2025', NULL, 'Distinction', 'Valid', 'emailed', NULL, '2026-09-17 08:49:18', '2026-09-17 11:29:40'),
(9, 'ISSE-2026-ESG-JAN-00034', 'Carlos Rodriguez', 'carlos.r@example.com', 'Global Sustainability & ESG Management', 'January 2026', 'March 2026', NULL, 'Merit', 'Valid', 'emailed', NULL, '2026-09-17 09:51:54', '2026-09-17 11:29:40'),
(10, 'ISSE-2026-AIX-JAN-31925', 'Amina Al-Mansoor', 'amina.m@example.com', 'Executive Diploma in AI & Strategy', 'January 2026', 'March 2026', '2026-09-17', 'Distinction with Honors', 'Valid', 'pending', NULL, '2026-09-17 11:29:49', '2026-09-17 11:29:49'),
(11, 'ISSE-2026-PCL-JAN-74919', 'Mary Smith', 'mary.smith@example.com', 'Professional Certificate in Leadership', 'January 2026', 'March 2026', '2026-09-17', 'Distinction with Honors', 'Valid', 'pending', NULL, '2026-09-17 11:29:49', '2026-09-17 11:29:49'),
(12, 'ISSE-2026-PCL-JAN-67963', 'Peter Mensah', 'peter.mensah@example.com', 'Professional Certificate in Leadership', 'January 2026', 'March 2026', '2026-09-17', 'Distinction with Honors', 'Valid', 'pending', NULL, '2026-09-17 11:29:49', '2026-09-17 11:29:49');

-- --------------------------------------------------------

--
-- Table structure for table `isse_contacts`
--

CREATE TABLE `isse_contacts` (
  `id` int NOT NULL,
  `first_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `inquiry_type` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('new','in_progress','resolved','archived') COLLATE utf8mb4_unicode_ci DEFAULT 'new',
  `admin_notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `isse_contacts`
--

INSERT INTO `isse_contacts` (`id`, `first_name`, `last_name`, `email`, `inquiry_type`, `message`, `status`, `admin_notes`, `created_at`, `updated_at`) VALUES
(4, 'Nelle', 'Gordon', 'davigypuqe@mailinator.com', 'Research & Policy Insights', 'Eum do numquam esse', 'new', NULL, '2026-09-15 18:59:51', '2026-09-15 18:59:51'),
(5, 'Ashely', 'Cohen', 'jazyzuwor@mailinator.com', 'Institutional & University Partnership', 'Non do quasi archite', 'new', NULL, '2026-09-15 18:59:57', '2026-09-15 18:59:57'),
(6, 'Ashely', 'Cohen', 'jazyzuwor@mailinator.com', 'Institutional & University Partnership', 'Non do quasi archite', 'new', NULL, '2026-09-15 19:00:02', '2026-09-15 19:00:02');

-- --------------------------------------------------------

--
-- Table structure for table `isse_newsletters`
--

CREATE TABLE `isse_newsletters` (
  `id` int NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('subscribed','unsubscribed') COLLATE utf8mb4_unicode_ci DEFAULT 'subscribed',
  `source` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'website_footer',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `isse_partnerships`
--

CREATE TABLE `isse_partnerships` (
  `id` int NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `organization` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `interest_area` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('new','contacted','in_discussion','partnered','closed') COLLATE utf8mb4_unicode_ci DEFAULT 'new',
  `admin_notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `isse_partnerships`
--

INSERT INTO `isse_partnerships` (`id`, `name`, `email`, `organization`, `interest_area`, `message`, `status`, `admin_notes`, `created_at`, `updated_at`) VALUES
(4, 'Debra Rodriquez', 'zaxisabis@mailinator.com', 'Ut illum dolorem pe', 'Curriculum Development', 'Excepteur quidem qui', 'new', NULL, '2026-09-15 18:59:12', '2026-09-15 18:59:12');

-- --------------------------------------------------------

--
-- Table structure for table `isse_settings`
--

CREATE TABLE `isse_settings` (
  `id` int NOT NULL,
  `setting_key` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `setting_value` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `isse_settings`
--

INSERT INTO `isse_settings` (`id`, `setting_key`, `setting_value`, `created_at`, `updated_at`) VALUES
(1, 'whatsapp_number', '+919876543210', '2026-09-15 18:05:34', '2026-09-15 18:22:17'),
(2, 'whatsapp_default_message', 'Hello ISSE Global, I would like to inquire about upcoming cohort admissions and certification programs.', '2026-09-15 18:05:34', '2026-09-15 18:22:17'),
(3, 'contact_email', 'info@isse-global.org', '2026-09-15 18:05:34', '2026-09-15 18:22:17'),
(4, 'support_phone', '+91 11 4567 8901', '2026-09-15 18:05:34', '2026-09-15 18:33:54'),
(5, 'headquarters_address', 'ISSE Global Secretariat & Innovation Center, Knowledge Corridor, New Delhi NCR, India (International Desk: Toronto, Canada)', '2026-09-15 18:05:35', '2026-09-15 18:22:17'),
(6, 'social_linkedin', 'https://www.linkedin.com/company/isse-global', '2026-09-15 18:05:35', '2026-09-15 18:22:17'),
(7, 'social_twitter', 'https://twitter.com/ISSE_Global', '2026-09-15 18:05:35', '2026-09-15 18:22:17'),
(8, 'social_instagram', 'https://www.instagram.com/isse_global', '2026-09-15 18:05:35', '2026-09-15 18:22:17'),
(9, 'social_facebook', 'https://www.facebook.com/isseglobal', '2026-09-15 18:05:35', '2026-09-15 18:22:17'),
(10, 'admissions_open', 'true', '2026-09-15 18:05:35', '2026-09-15 18:33:41'),
(20, 'social_youtube', 'https://www.youtube.com/@isseglobal', '2026-09-15 18:14:30', '2026-09-15 18:22:17');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_admin`
--

CREATE TABLE `tbl_admin` (
  `admin_id` int NOT NULL,
  `full_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT 'Amit Carpenter',
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'super_admin',
  `permissions` text COLLATE utf8mb4_unicode_ci,
  `is_active` tinyint(1) DEFAULT '1',
  `last_login` datetime DEFAULT NULL,
  `current_token_hash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `tbl_admin`
--

INSERT INTO `tbl_admin` (`admin_id`, `full_name`, `email`, `password_hash`, `role`, `permissions`, `is_active`, `last_login`, `current_token_hash`, `created_at`, `updated_at`) VALUES
(1, 'ISSE Admin', 'amitcarpenter198@gmail.com', '$2b$10$ho.nXh/NmqiXTdVNz8mTm.vdBUvWX/fqhdlcqMhQvJRdTfKlzvtbO', 'super_admin', '{\"view_dashboard\":true,\"manage_applications\":true,\"manage_partnerships\":true,\"manage_inquiries\":true,\"manage_newsletters\":true,\"manage_settings\":true,\"view_reports\":true,\"manage_admins\":true,\"all\":true}', 1, '2026-10-04 03:01:22', '473056e10609bdeecaaee916001464a6790d26819d34126725fb729b4c173e9a', '2026-09-15 18:23:43', '2026-10-03 21:31:22');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_admin_notifications`
--

CREATE TABLE `tbl_admin_notifications` (
  `notification_id` int NOT NULL,
  `admin_id` int DEFAULT NULL,
  `type` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'general',
  `title` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `data` longtext COLLATE utf8mb4_unicode_ci,
  `is_read` tinyint(1) DEFAULT '0',
  `read_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `tbl_admin_notifications`
--

INSERT INTO `tbl_admin_notifications` (`notification_id`, `admin_id`, `type`, `title`, `message`, `data`, `is_read`, `read_at`, `created_at`, `updated_at`) VALUES
(1, NULL, 'application', '🎓 Test Notification: John Doe', 'John Doe submitted an application for Executive Leadership Program.', '{\"reference_id\":\"ISSE-APP-TEST-001\",\"url\":\"/admin/applications\"}', 1, '2026-09-16 00:00:16', '2026-09-15 18:30:05', '2026-09-15 18:30:16'),
(2, NULL, 'application', '🎓 New Application: Emily Watson', 'Emily Watson applied for Leadership & High-Impact Communication (Canada). Reference: ISSE-973864', '{\"reference_id\":\"ISSE-973864\",\"url\":\"/admin/applications\"}', 1, '2026-09-16 00:16:51', '2026-09-15 18:36:51', '2026-09-15 18:46:51'),
(3, NULL, 'partnership', '🤝 New Partnership Proposal: Oxford Technical Academy', 'Dr. Arthur Pendelton from Oxford Technical Academy submitted a proposal (TVET / Trade Skills Integration).', '{\"url\":\"/admin/partnerships\"}', 1, '2026-09-16 00:16:51', '2026-09-15 18:36:51', '2026-09-15 18:46:51'),
(4, NULL, 'contact', '✉️ New Contact Inquiry: Michael Chang', 'Michael Chang sent an inquiry: \"National Office / Government TVET\".', '{\"url\":\"/admin/contacts\"}', 1, '2026-09-16 00:16:51', '2026-09-15 18:36:51', '2026-09-15 18:46:51'),
(5, NULL, 'newsletter', '📬 New Newsletter Subscriber', 'subscriber.test@worldskills.org subscribed to ISSE Global updates.', '{\"url\":\"/admin/newsletters\"}', 1, '2026-09-16 00:16:51', '2026-09-15 18:36:52', '2026-09-15 18:46:51'),
(6, NULL, 'newsletter', '📬 New Newsletter Subscriber', 'amitcarpenter199@gmail.com subscribed to ISSE Global updates from website_footer.', '{\"email\":\"amitcarpenter199@gmail.com\",\"source\":\"website_footer\",\"url\":\"/admin/newsletters\"}', 1, '2026-09-16 00:16:51', '2026-09-15 18:46:24', '2026-09-15 18:46:51'),
(7, NULL, 'application', '🎓 New Application: Amit Carpenter', 'Amit Carpenter applied for construction-workplace-safety (India). Reference: ISSE-808711', '{\"application_id\":4,\"reference_id\":\"ISSE-808711\",\"email\":\"amitcarpenter199@gmail.com\",\"phone\":\"+919302394128\",\"country\":\"India\",\"url\":\"/admin/applications\"}', 0, NULL, '2026-09-15 18:57:32', '2026-09-15 18:57:32'),
(8, NULL, 'partnership', '🤝 New Partnership Proposal: Ut illum dolorem pe', 'Debra Rodriquez from Ut illum dolorem pe submitted an institutional partnership proposal (Curriculum Development).', '{\"partnership_id\":4,\"name\":\"Debra Rodriquez\",\"email\":\"zaxisabis@mailinator.com\",\"org\":\"Ut illum dolorem pe\",\"url\":\"/admin/partnerships\"}', 1, '2026-09-17 05:02:03', '2026-09-15 18:59:12', '2026-09-16 23:32:03'),
(9, NULL, 'contact', '✉️ New Contact Inquiry: Nelle Gordon', 'Nelle Gordon (davigypuqe@mailinator.com) sent a message regarding \"Research & Policy Insights\".', '{\"contact_id\":4,\"name\":\"Nelle Gordon\",\"email\":\"davigypuqe@mailinator.com\",\"inquiryType\":\"Research & Policy Insights\",\"url\":\"/admin/inquiries\"}', 0, NULL, '2026-09-15 18:59:51', '2026-09-15 18:59:51'),
(10, NULL, 'contact', '✉️ New Contact Inquiry: Ashely Cohen', 'Ashely Cohen (jazyzuwor@mailinator.com) sent a message regarding \"Institutional & University Partnership\".', '{\"contact_id\":5,\"name\":\"Ashely Cohen\",\"email\":\"jazyzuwor@mailinator.com\",\"inquiryType\":\"Institutional & University Partnership\",\"url\":\"/admin/inquiries\"}', 0, NULL, '2026-09-15 18:59:57', '2026-09-15 18:59:57'),
(11, NULL, 'contact', '✉️ New Contact Inquiry: Ashely Cohen', 'Ashely Cohen (jazyzuwor@mailinator.com) sent a message regarding \"Institutional & University Partnership\".', '{\"contact_id\":6,\"name\":\"Ashely Cohen\",\"email\":\"jazyzuwor@mailinator.com\",\"inquiryType\":\"Institutional & University Partnership\",\"url\":\"/admin/inquiries\"}', 1, '2026-09-16 04:34:39', '2026-09-15 19:00:02', '2026-09-15 23:04:39'),
(12, NULL, 'application', '🎓 New Application: AKOSUA ADAYI', 'AKOSUA ADAYI applied for ict-global-workplaces (Ghana). Reference: ISSE-593679', '{\"application_id\":10,\"reference_id\":\"ISSE-593679\",\"email\":\"akosadayi@gmail.com\",\"phone\":\"+233244974345\",\"country\":\"Ghana\",\"url\":\"/admin/applications\"}', 0, NULL, '2026-09-23 14:37:52', '2026-09-23 14:37:52'),
(13, NULL, 'application', '🎓 New Application: Abdulfatah Masud', 'Abdulfatah Masud applied for national-service-accelerator (Ghana). Reference: ISSE-673115', '{\"application_id\":11,\"reference_id\":\"ISSE-673115\",\"email\":\"fatah.masud2002@gmail.com\",\"phone\":\"+233548213379\",\"country\":\"Ghana\",\"url\":\"/admin/applications\"}', 0, NULL, '2026-09-30 23:28:06', '2026-09-30 23:28:06'),
(14, NULL, 'application', '🎓 New Application: Khan Farhana', 'Khan Farhana applied for workplace-communication (Bangladesh). Reference: ISSE-771396', '{\"application_id\":12,\"reference_id\":\"ISSE-771396\",\"email\":\"kf131040@gmail.com\",\"phone\":\"+8801682684175\",\"country\":\"Bangladesh\",\"url\":\"/admin/applications\"}', 1, '2026-10-04 02:46:49', '2026-10-01 19:53:46', '2026-10-03 21:16:49');

-- --------------------------------------------------------

--
-- Table structure for table `tbl_client_reviews`
--

CREATE TABLE `tbl_client_reviews` (
  `_id` varchar(24) NOT NULL,
  `sourceType` enum('service','job','direct') NOT NULL DEFAULT 'direct',
  `bookingId` varchar(50) DEFAULT NULL,
  `applicationId` varchar(50) DEFAULT NULL,
  `clientId` varchar(50) NOT NULL,
  `freelancerId` varchar(50) NOT NULL,
  `rating` int NOT NULL,
  `review` text,
  `tags` text,
  `reviewerRole` enum('client','yaar') DEFAULT 'client',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `isse_applications`
--
ALTER TABLE `isse_applications`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `reference_id` (`reference_id`),
  ADD KEY `idx_status` (`status`),
  ADD KEY `idx_email` (`email`),
  ADD KEY `idx_reference` (`reference_id`),
  ADD KEY `idx_created` (`created_at`);

--
-- Indexes for table `isse_certificates`
--
ALTER TABLE `isse_certificates`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `certificate_no` (`certificate_no`),
  ADD KEY `idx_cert_no` (`certificate_no`),
  ADD KEY `idx_holder_email` (`holder_email`),
  ADD KEY `idx_program` (`program_name`),
  ADD KEY `idx_cohort` (`cohort_name`),
  ADD KEY `idx_status` (`status`);

--
-- Indexes for table `isse_contacts`
--
ALTER TABLE `isse_contacts`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_status` (`status`),
  ADD KEY `idx_email` (`email`),
  ADD KEY `idx_created` (`created_at`);

--
-- Indexes for table `isse_newsletters`
--
ALTER TABLE `isse_newsletters`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `idx_email` (`email`);

--
-- Indexes for table `isse_partnerships`
--
ALTER TABLE `isse_partnerships`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_status` (`status`),
  ADD KEY `idx_email` (`email`),
  ADD KEY `idx_created` (`created_at`);

--
-- Indexes for table `isse_settings`
--
ALTER TABLE `isse_settings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `setting_key` (`setting_key`),
  ADD KEY `idx_key` (`setting_key`);

--
-- Indexes for table `tbl_admin`
--
ALTER TABLE `tbl_admin`
  ADD PRIMARY KEY (`admin_id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `idx_admin_email` (`email`);

--
-- Indexes for table `tbl_admin_notifications`
--
ALTER TABLE `tbl_admin_notifications`
  ADD PRIMARY KEY (`notification_id`),
  ADD KEY `idx_admin_notif_read` (`is_read`),
  ADD KEY `idx_admin_notif_created` (`created_at`);

--
-- Indexes for table `tbl_client_reviews`
--
ALTER TABLE `tbl_client_reviews`
  ADD PRIMARY KEY (`_id`),
  ADD UNIQUE KEY `uniq_service_review_per_role` (`bookingId`,`reviewerRole`),
  ADD UNIQUE KEY `uniq_job_review_per_role` (`applicationId`,`reviewerRole`),
  ADD KEY `idx_client_rating_client` (`clientId`),
  ADD KEY `idx_client_rating_freelancer` (`freelancerId`),
  ADD KEY `idx_client_rating_booking` (`bookingId`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `isse_applications`
--
ALTER TABLE `isse_applications`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT for table `isse_certificates`
--
ALTER TABLE `isse_certificates`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=13;

--
-- AUTO_INCREMENT for table `isse_contacts`
--
ALTER TABLE `isse_contacts`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `isse_newsletters`
--
ALTER TABLE `isse_newsletters`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `isse_partnerships`
--
ALTER TABLE `isse_partnerships`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `isse_settings`
--
ALTER TABLE `isse_settings`
  MODIFY `id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=86;

--
-- AUTO_INCREMENT for table `tbl_admin`
--
ALTER TABLE `tbl_admin`
  MODIFY `admin_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `tbl_admin_notifications`
--
ALTER TABLE `tbl_admin_notifications`
  MODIFY `notification_id` int NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
