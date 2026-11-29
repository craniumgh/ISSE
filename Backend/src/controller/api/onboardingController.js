import * as onboardingService from "../../services/onboardingService.js";

export const getOnboardingStateController = async (req, res, next) => {
  try {
    const isYaar = Boolean(req.freelancer || req.userType === "Yaar");
    const userId = req.userId;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const state = isYaar
      ? await onboardingService.getYaarOnboardingState(userId)
      : await onboardingService.getClientOnboardingState(userId);

    return res.status(200).json({
      success: true,
      data: state,
    });
  } catch (error) {
    console.error("getOnboardingStateController error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to get onboarding state",
    });
  }
};

export const updateOnboardingStepController = async (req, res, next) => {
  try {
    const isYaar = Boolean(req.freelancer || req.userType === "Yaar");
    const userId = req.userId;
    const { step, data } = req.body;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (!step) {
      return res.status(400).json({ success: false, message: "Step identifier is required" });
    }

    const updatedState = isYaar
      ? await onboardingService.updateYaarOnboardingStep(userId, { step, data })
      : await onboardingService.updateClientOnboardingStep(userId, { step, data });

    return res.status(200).json({
      success: true,
      data: updatedState,
    });
  } catch (error) {
    console.error("updateOnboardingStepController error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update onboarding step",
    });
  }
};

