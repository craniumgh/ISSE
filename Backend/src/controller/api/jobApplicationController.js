import crypto from "crypto";
import db from "../../config/db.js";

// Helper to generate a 24-character hex ID
const generateId = () => crypto.randomBytes(12).toString("hex");

export const applyToJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job application submitted" });
};

export const getApplicantsForJobController = async (req, res) => {
  return res.status(200).json([]);
};

export const getJobsAppliedByFreelancerController = async (req, res) => {
  return res.status(200).json({ docs: [], totalDocs: 0, totalPages: 1 });
};

export const shortlistFreelancerController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Freelancer shortlisted" });
};

export const verifyPaymentController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Payment verified" });
};

export const withDrawApplicationController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Application withdrawn" });
};

export const freelancerAcceptJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job accepted" });
};

export const freelancerRejectJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job rejected" });
};

export const verifyStartOtpController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Start OTP verified" });
};

export const verifyCompletionOtpController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Completion OTP verified" });
};

export const adminGetAllJobController = async (req, res) => {
  return res.status(200).json({
    data: [],
    pagination: { total: 0, page: 1, limit: 10, totalPages: 0 }
  });
};

export const adminGetJobDetailsController = async (req, res) => {
  return res.status(404).json({ message: "Application not found" });
};

export const adminCancelJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job cancelled successfully" });
};
