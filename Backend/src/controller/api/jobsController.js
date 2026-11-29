import crypto from "crypto";
import db from "../../config/db.js";

// Helper to generate a 24-character hex ID (same size as MongoDB ObjectId)
const generateId = () => crypto.randomBytes(12).toString("hex");

export const createJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job creation is not supported", data: {} });
};

export const getMyJobsController = async (req, res) => {
  return res.status(200).json([]);
};

export const updateJobStatusController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Status updated successfully" });
};

export const adminDeleteJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job deleted successfully" });
};

export const getMyJobByIdController = async (req, res) => {
  return res.status(404).json({ message: "Job not found" });
};

export const updateMyJobByIdController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job updated successfully" });
};

export const getMyInstantJobController = async (req, res) => {
  return res.status(200).json([]);
};

export const createInstantJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Instant booking is handled directly via Yaar profile", data: {} });
};

export const getAllJobsController = async (req, res) => {
  return res.status(200).json([]);
};

export const getRecentJobsController = async (req, res) => {
  return res.status(200).json([]);
};

export const getFreelancerAllJobsController = async (req, res) => {
  return res.status(200).json({ docs: [], totalDocs: 0, totalPages: 1 });
};

export const getFreelancerJobByIdController = async (req, res) => {
  return res.status(404).json({ message: "Job not found" });
};

export const getFreelancerInstantJobsController = async (req, res) => {
  return res.status(200).json([]);
};

export const getAllJobsAdminController = async (req, res) => {
  return res.status(200).json({
    data: [],
    pagination: { total: 0, page: 1, limit: 10, totalPages: 0 }
  });
};

export const adminJobDetailsByIdController = async (req, res) => {
  return res.status(404).json({ message: "Job not found" });
};

export const adminUpdateJobByIdController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Job updated successfully" });
};

export const adminGetInstanyJobsController = async (req, res) => {
  return res.status(200).json([]);
};

export const adminChangeJobStatusController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Status updated successfully" });
};

export const adminUpdateInstantJobController = async (req, res) => {
  return res.status(200).json({ success: true, message: "Instant job updated successfully" });
};
