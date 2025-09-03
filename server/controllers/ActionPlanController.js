const { sendEmailToSQS } = require("../utils/sqs");
const { ActionPlan } = require("../models/actionPlan");

async function triggerEmails(title, description, employeeEmails, planData) {
  employeeEmails = ["bojjasravya123@gmail.com", "asharanya2004@gmail.com"];
  // Input validation
  if (!title || !employeeEmails || !planData || !planData.steps) {
    throw new Error(
      "Missing required parameters: title, employeeEmails, or plan steps"
    );
  }

  if (!Array.isArray(employeeEmails)) {
    throw new Error("employeeEmails must be an array");
  }

  try {
    // Filter out invalid emails and deduplicate
    const validEmails = [
      ...new Set(
        employeeEmails.filter(
          (email) => email && typeof email === "string" && email.includes("@")
        )
      ),
    ];

    if (validEmails.length === 0) {
      throw new Error("No valid email addresses provided");
    }

    // Track email sending results
    const emailResults = await Promise.allSettled(
      validEmails.map(async (email) => {
        try {
          const emailSubject = `Action Plan: ${title} - Next Steps Required`;
          const emailBody = `
Dear Team Member,

An action plan has been launched that requires your attention and implementation.

Action Plan Details:
-------------------
Title: ${title}
${description ? `Description: ${description}\n` : ""}

Key Steps to Implement:
${planData.steps
  .map(
    (step, index) => `
${index + 1}. ${step.title}
   ${step.description}`
  )
  .join("\n")}

Please review these steps and begin implementation according to the outlined plan. Regular updates on progress will be required.

Best regards,
HR Team`;

          const result = await sendEmailToSQS(email, emailSubject, emailBody);
          return { email, status: "success", messageId: result.MessageId };
        } catch (error) {
          console.error(`Failed to queue email for ${email}:`, error);
          return { email, status: "failed", error: error.message };
        }
      })
    );

    // Process results
    const succeeded = emailResults.filter(
      (result) => result.status === "fulfilled"
    );
    const failed = emailResults.filter(
      (result) => result.status === "rejected"
    );

    return {
      success: succeeded.length > 0,
      totalAttempted: validEmails.length,
      successCount: succeeded.length,
      failureCount: failed.length,
      failedEmails: failed
        .map((result) => result.reason?.email)
        .filter(Boolean),
    };
  } catch (error) {
    console.error("Email trigger error:", error);
    throw new Error(`Failed to trigger emails: ${error.message}`);
  }
}

// Action plan controller methods
const saveActionPlan = async (req, res) => {
  try {
    const planData = req.body;
    console.log(planData);

    // Validate required fields
    if (!planData.title || !planData.steps || planData.steps.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields (title or steps)",
      });
    }

    // Create new action plan document
    const newActionPlan = new ActionPlan({
      title: planData.title,
      Description: planData.Description || "",
      Objective: planData.Objective,
      surveyId: planData.surveyId,
      SegmentCharacteristics: planData.SegmentCharacteristics,
      Tags: planData.Tags,
      Segment: planData.Segment || "All",
      assignedTo: planData.assignedTo || [], 
      SegmentFilters: planData.SegmentFilters,
      steps: planData.steps.map((step) => ({
        title: step.title || "",
        description: step.description || "",
      })),
    });

    // Save to MongoDB
    const savedPlan = await newActionPlan.save();
    console.log("Action plan saved to MongoDB:", savedPlan._id);

    // Handle email notifications
    if (savedPlan) {
      try {
        // Validate required fields for email
        if (!savedPlan.title || !savedPlan.assignedTo) {
          throw new Error("Missing required fields for email notification");
        }

        // Validate assignedTo array
        if (
          !Array.isArray(savedPlan.assignedTo) ||
          savedPlan.assignedTo.length === 0
        ) {
          console.warn("No recipients specified for email notification");
          return res.json({
            success: true,
            message:
              "Action plan saved successfully (no email notifications sent)",
            data: savedPlan,
          });
        }

        // Send emails and track results
        const emailResult = await triggerEmails(
          savedPlan.title,
          savedPlan.Description,
          savedPlan.assignedTo,
          {
            steps: savedPlan.steps,
          }
        );

        return res.json({
          success: true,
          message: "Action plan saved and notifications sent successfully",
          data: savedPlan,
          emailStatus: emailResult,
        });
      } catch (emailError) {
        console.error("Error sending notifications:", emailError);
        // Return success for plan save but indicate email failure
        return res.json({
          success: true,
          message: "Action plan saved but email notifications failed",
          data: savedPlan,
          emailError: emailError.message,
        });
      }
    }

    res.json({
      success: true,
      message: "Action plan saved successfully",
      data: savedPlan,
    });
  } catch (error) {
    console.error("Error saving action plan:", error);
    res.status(500).json({
      success: false,
      message: "Failed to save action plan",
      error: error.message,
    });
  }
};


const getAllPlans = async (req, res) => {
  try {
    const plans = await ActionPlan.find().sort({ createdAt: -1 });
    res.json({
      success: true,
      data: plans,
    });
  } catch (error) {
    console.error("Error fetching action plans:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch action plans",
      error: error.message,
    });
  }
};



module.exports = {
  saveActionPlan,

  getAllPlans,
};
