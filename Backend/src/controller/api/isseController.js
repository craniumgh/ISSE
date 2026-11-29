import { isseModel } from "../../models/isseModel.js";
import { createAdminNotification } from "../admin/notificationController.js";

// 1. Submit Cohort Application
export async function submitApplication(req, res) {
  try {
    const fName = req.body.firstName || req.body.first_name;
    const lName = req.body.lastName || req.body.last_name;
    const email = req.body.email;
    const phone = req.body.phone;
    const country = req.body.country;
    const city = req.body.city;
    const gender = req.body.gender;
    const selectedProgram = req.body.selectedProgram || req.body.selected_program;
    const selectedCourse = req.body.selectedCourse || req.body.selected_course;
    const learningMode = req.body.learningMode || req.body.learning_mode;
    const experienceLevel = req.body.experienceLevel || req.body.experience_level;
    const highestEducation = req.body.highestEducation || req.body.highest_education;
    const currentStatus = req.body.currentStatus || req.body.current_status;
    const motivation = req.body.motivation;

    if (!fName || !lName || !email || !phone || !country || (!selectedCourse && !selectedProgram) || !motivation) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields (First Name, Last Name, Email, Phone, Country, Course, Motivation)",
      });
    }

    const application = await isseModel.createApplication({
      firstName: fName,
      first_name: fName,
      lastName: lName,
      last_name: lName,
      email,
      phone,
      country,
      city,
      gender,
      selectedProgram: selectedProgram || selectedCourse,
      selected_program: selectedProgram || selectedCourse,
      selectedCourse: selectedCourse || selectedProgram,
      selected_course: selectedCourse || selectedProgram,
      learningMode: learningMode || "Online",
      learning_mode: learningMode || "Online",
      experienceLevel,
      experience_level: experienceLevel,
      highestEducation,
      highest_education: highestEducation,
      currentStatus,
      current_status: currentStatus,
      motivation,
    });

    // Notify Admin
    createAdminNotification(
      "application",
      `🎓 New Application: ${fName} ${lName}`,
      `${fName} ${lName} applied for ${selectedCourse || selectedProgram || 'Cohort Program'} (${country}). Reference: ${application.reference_id}`,
      {
        application_id: application.id || application.insertId,
        reference_id: application.reference_id,
        email,
        phone,
        country,
        url: "/admin/applications"
      }
    ).catch(err => console.error("Notification creation error (application):", err));

    return res.status(201).json({
      success: true,
      message: "Application submitted successfully! Your reference ID is " + application.reference_id,
      data: application,
    });
  } catch (error) {
    console.error("Error submitting application:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while submitting your application. Please try again.",
      error: error.message,
    });
  }
}

// 2. Submit Partnership Inquiry
export async function submitPartnership(req, res) {
  try {
    const { name, email, org, organization, interest, interest_area, message } = req.body;
    const orgName = org || organization;
    const interestName = interest || interest_area || "General Collaboration";

    if (!name || !email || !orgName || !message) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields (Name, Email, Organization, Message)",
      });
    }

    const partnership = await isseModel.createPartnership({
      name,
      email,
      org: orgName,
      organization: orgName,
      interest: interestName,
      interest_area: interestName,
      message,
    });

    // Notify Admin
    createAdminNotification(
      "partnership",
      `🤝 New Partnership Proposal: ${orgName}`,
      `${name} from ${orgName} submitted an institutional partnership proposal (${interestName}).`,
      {
        partnership_id: partnership.id || partnership.insertId,
        name,
        email,
        org: orgName,
        url: "/admin/partnerships"
      }
    ).catch(err => console.error("Notification creation error (partnership):", err));

    return res.status(201).json({
      success: true,
      message: "Partnership proposal submitted successfully!",
      data: partnership,
    });
  } catch (error) {
    console.error("Error submitting partnership:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while submitting your proposal.",
      error: error.message,
    });
  }
}

// 3. Submit Contact Inquiry
export async function submitContact(req, res) {
  try {
    const firstName = req.body.firstName || req.body.first_name;
    const lastName = req.body.lastName || req.body.last_name;
    const email = req.body.email;
    const inquiryType = req.body.inquiryType || req.body.inquiry_type || "General Inquiries";
    const message = req.body.message;

    if (!firstName || !lastName || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields (First Name, Last Name, Email, Message)",
      });
    }

    const contact = await isseModel.createContact({
      firstName,
      first_name: firstName,
      lastName,
      last_name: lastName,
      email,
      inquiryType,
      inquiry_type: inquiryType,
      message,
    });

    // Notify Admin
    createAdminNotification(
      "contact",
      `✉️ New Contact Inquiry: ${firstName} ${lastName}`,
      `${firstName} ${lastName} (${email}) sent a message regarding "${inquiryType}".`,
      {
        contact_id: contact.id || contact.insertId,
        name: `${firstName} ${lastName}`,
        email,
        inquiryType,
        url: "/admin/inquiries"
      }
    ).catch(err => console.error("Notification creation error (contact):", err));

    return res.status(201).json({
      success: true,
      message: "Inquiry submitted successfully! Our regional desk will contact you shortly.",
      data: contact,
    });
  } catch (error) {
    console.error("Error submitting contact inquiry:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while submitting your inquiry.",
      error: error.message,
    });
  }
}

// 4. Newsletter Subscription
export async function subscribeNewsletter(req, res) {
  try {
    const { email, source } = req.body;

    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    const sub = await isseModel.subscribeNewsletter(email, source || "website");

    // Notify Admin
    createAdminNotification(
      "newsletter",
      `📬 New Newsletter Subscriber`,
      `${email} subscribed to ISSE Global updates from ${source || 'website footer'}.`,
      {
        subscriber_id: sub.id || sub.insertId,
        email,
        source: source || 'website',
        url: "/admin/newsletters"
      }
    ).catch(err => console.error("Notification creation error (newsletter):", err));

    return res.status(200).json({
      success: true,
      message: "Thank you for subscribing to ISSE Global newsletter!",
      data: sub,
    });
  } catch (error) {
    console.error("Error subscribing newsletter:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred during subscription.",
      error: error.message,
    });
  }
}

// 5. Get Public Settings & Social Links
export async function getPublicSettings(req, res) {
  try {
    const settings = await isseModel.getSettings();
    return res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("Error fetching settings:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load site settings.",
      error: error.message,
    });
  }
}

export async function verifyCertificate(req, res) {
  try {
    const certificateNo = String(req.params.certificateNo || "").trim();
    if (!certificateNo) {
      return res.status(400).json({ success: false, message: "Certificate number is required" });
    }
    const certificate = await isseModel.verifyCertificate(certificateNo);
    if (!certificate) {
      return res.status(404).json({ success: false, message: "No certificate was found with that number" });
    }
    return res.status(200).json({
      success: true,
      data: { ...certificate, valid: certificate.status === "Valid" },
    });
  } catch (error) {
    console.error("Error verifying certificate:", error);
    return res.status(500).json({ success: false, message: "Certificate verification is currently unavailable" });
  }
}
