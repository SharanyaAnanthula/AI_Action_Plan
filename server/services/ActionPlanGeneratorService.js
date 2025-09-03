require("dotenv").config();
const { OpenAI } = require("openai");
const pLimit = require("p-limit").default;

class ActionPlanGeneratorService {
  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not set in environment variables");
    }
    this.openai = new OpenAI({ apiKey });

    this.limit = pLimit(5);
  }

  async generateActionPlans(segmentResults) {
    try {
      const allPromises = [];

      for (const segment of segmentResults) {
        const questions = segment.painPoints?.questions || [];

        for (const question of questions) {
          const safeQuestionData = {
            ...this.prepareQuestionData(question),
            segmentCharacteristics: segment.segmentCharacteristics,
          };

          const prompt = this.createSingleQuestionPrompt(safeQuestionData);

          const promise = this.limit(async () => {
            const gptResponse = await this.generatePlanFromGPT(prompt);

            let parsed;
            try {
              const jsonMatch = gptResponse.match(/\[\s*{[\s\S]*}\s*\]/);
              if (jsonMatch) {
                parsed = JSON.parse(jsonMatch[0]);
              } else {
                throw new Error("No valid JSON array found in response");
              }
            } catch (err) {
              console.error(
                "JSON parsing failed for question:",
                question.questionId,
                err
              );
              parsed = { error: "Invalid JSON", raw: gptResponse };
            }

            if (Array.isArray(parsed)) {
              for (const plan of parsed) {
                const managerObjects = [];
                const seenEmails = new Set();

                (question.employees || []).forEach((emp) => {
                  if (emp.manager_email && !seenEmails.has(emp.manager_email)) {
                    seenEmails.add(emp.manager_email);
                    managerObjects.push({
                      id: emp.manager_id || emp.manager_email || "",
                      name: emp.manager_name,
                      email: emp.manager_email,
                    });
                  }
                });

                if (plan.actionPlans && plan.actionPlans[0]) {
                  plan.actionPlans[0].assignedTo = managerObjects;
                  plan.actionPlans[0].segmentCharacteristics =
                    segment.segmentCharacteristics;
                }
              }
            }

            return { parsed };
          });

          allPromises.push(promise);
        }
      }

      const formattedBatches = await Promise.all(allPromises);

      return {
        formattedBatches,
      };
    } catch (err) {
      console.error("Action plan generation failed:", err);
      throw err;
    }
  }

  prepareQuestionData(questionData) {
    let comments = questionData.comments;
    return {
      ...questionData,
      comments,
    };
  }

  createSingleQuestionPrompt(question) {
    let segmentString = "Segment Characteristics:\n";
    if (
      question.segmentCharacteristics &&
      typeof question.segmentCharacteristics === "object"
    ) {
      for (const [key, value] of Object.entries(
        question.segmentCharacteristics
      )) {
        const label = key
          .replace(/_/g, " ")
          .replace(/^\w/, (c) => c.toUpperCase());
        segmentString += `${label}: ${value}\n`;
      }
    }

    const safeComments = question.comments
      ? question.comments
          .filter((comment) => comment)
          .map((comment) =>
            comment
              .replace(/[\n\r\t\b\f\v]/g, " ")
              .replace(/"/g, '\\"')
              .trim()
          )
          .join(" | ")
      : "No comments available";

    return `
You are an expert HR action planner.

Analyze the following employee feedback question and generate a clear, specific action plan that includes:
- Target Segment
- Issue Summary
- Employee Sentiment
- Action Plan Title (concise and descriptive)
- Action Plan Description (summary of what the plan aims to fix)
- Action Items (3-4 concrete steps)
  - Each step must include:
    - title
    - description
  - Steps must be realistic and practical to implement and consider employee comments for steps
- Expected Outcome (what success looks like)
- Tags (based on segment details)

Return a valid JSON array of 1 object in the following format:
[
  {
    "question": "<The question text>",
    "subtheme": "<Subtheme Name>",
    "segment": {
      "<only actual keys present in this segment>"
    },
    "actionPlans": [
      {
        "planTitle": "<A short, descriptive title for the action plan. Should reflect the core solution being proposed. Example: 'Manager Communication Training' or 'Revamped Growth Opportunities'>",
        "targetSegment": "<Reiterate the same segment as above but in natural language. Example: 'Engineering employees with 1–3 years of experience in Bangalore'>",
        "Segment":"Only the values of segment just like keywords but meaningful like male employees, 1-3 years experience, etc.",
        "Description": "<what is the issue>",
        "Objective": "<Define what this plan is trying to fix or improve.'>",
        "Tags":[ list of tags based on segment details ],
        "employeeSentiment": "<Summarize how employees feel about the issue. Use phrases or keywords from the actual comments where relevant. This should be an emotional and qualitative summary. Example: 'Employees feel overlooked, unrecognized, and unsure about their growth here.'>",
        "actionItems": [
          {
            "title": "<Concise name of the action step. Example: 'Introduce Career Growth Workshops'>",
            "description": "<Detailed explanation of what the step is, how it will be implemented>"
          },
          {
            "title": "<Next actionable step title>",
            "description": "<Description for that step>"
          }
        ],
        "expectedOutcome": "<Define how you will know the plan worked. Be specific about metrics or behaviors. Example: 'Increased internal mobility applications; improved engagement score on growth-related questions'>"
      }
    ]
  }
]
Question:
Text: ${question.questionText}
Theme: ${question.subtheme}
${segmentString}
Employee Comments:
${safeComments}
    `;
  }

  async generatePlanFromGPT(prompt) {
    try {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4",
        messages: [
          {
            role: "system",
            content:
              "You are an expert HR action planner.Analyse the feedback from employees and generates action plan with actionable items. Respond only in valid JSON.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.5,
        max_tokens: 2500,
      });

      return response.choices[0].message.content;
    } catch (error) {
      console.error("GPT API Error:", error);
      throw new Error("Failed to generate plan: " + error.message);
    }
  }
}

module.exports = new ActionPlanGeneratorService();
