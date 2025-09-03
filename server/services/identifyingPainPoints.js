const { createSubthemeMapping } = require("../utils/subthemeMapper");
const { getManager} = require("../utils/getManagerDetails");

const KEY_MAPPING = {
  'location': 'office_location',
  'tenure_category': 'doj_key',
   'department': 'department_hierarchy',
  'age_category': 'dob_key',
  'gender': 'gender'
};

const analyzePainPointsForSegment = async (responses, targetSegment) => {
  try {
    if (!Array.isArray(responses)) {
      throw new Error('responses parameter must be an array');
    }
    // Filter responses for employees matching the segment characteristics
    const segmentResponses = responses.filter(response => {
      const userDetails = response.user_details;
      if (!userDetails) return false;

return Object.entries(targetSegment.characteristics).every(([segmentKey, segmentValue]) => {
  const userDetailKey = KEY_MAPPING[segmentKey] || segmentKey;
  
  if (segmentKey === 'department') {
    return userDetails[userDetailKey]?.[0] === segmentValue;
  }
  
  return userDetails[userDetailKey] === segmentValue;
});

    })

    if (segmentResponses.length === 0) {
      return {
        success: false,
        message: "No responses found for the given segment characteristics"
      };
    }
    console.log(`Found ${segmentResponses.length} responses for the segment:`, targetSegment.characteristics);  

const questionMappings = new Set();
segmentResponses.forEach(response => {
  if (!response.form_submission) return;

  const formKeys = Object.keys(response.form_submission);
  let lastFormKey = formKeys[formKeys.length - 1];
  if(lastFormKey=="allSmartTags")  lastFormKey = formKeys[formKeys.length - 2];
  const lastForm = response.form_submission[lastFormKey];


  if (lastForm?.type === 'preconfigured_survey_theme' && lastForm.answer) {
    // Process each subtheme group's questions
    Object.entries(lastForm.answer).forEach(([subthemeId, questions]) => {
      // Create a unique key for each subtheme-question pair
      Object.keys(questions).forEach(qId => {
        const mappingKey = `${subthemeId}:${qId}`;
        questionMappings.add(mappingKey);
      });
    });
  }
});
console.log(questionMappings, "questionMappings");

const questionIds = Array.from(questionMappings).map(mapping => {
  const [subthemeId, questionId] = mapping.split(':');
  return { subthemeId, questionId };
});

console.log("Question mappings:", questionIds);


    const analysisResults = {
      segmentCharacteristics: targetSegment.characteristics,
      totalResponses: segmentResponses.length,
      painPoints: {
        questions: [],
      }
    };

const questionSubthemeMap = await createSubthemeMapping();

for (const {subthemeId, questionId} of questionIds) {
  let totalScore = 0;
  let count = 0;
  const comments = [];
  const employeeDetails = [];

  const mappingKey = `${subthemeId}_${questionId}`;
  const questionInfo = questionSubthemeMap[mappingKey];
  
  if (!questionInfo) {
    console.log(`No mapping found for question: ${mappingKey}`);
    continue;
  }

  for (const response of segmentResponses) {
    if (!response.form_submission || !response.user_details) continue;
    if (!response.user_details.manager_id) continue;
    const userDetails = response.user_details;

  try {
  const managerInfo = await getManager(response.user_details.manager_id);
  if (managerInfo && Array.isArray(managerInfo) && managerInfo.length > 0) {
    const manager = managerInfo[0];
    userDetails.managerName = manager.name;
    userDetails.managerEmail = manager.email;
  } else {
    userDetails.managerName = response.user_details.manager_name || "testmanager";
    userDetails.managerEmail = "test@gmail.com";
  }
} catch (error) {
  console.error(`Failed to get manager details for ID: ${response.user_details.manager_id}`, error);
  userDetails.managerName = response.user_details.manager_name || "testmanager";
  userDetails.managerEmail = "test@gmail.com";
}
    const formKeys = Object.keys(response.form_submission);
    let  lastFormKey = formKeys[formKeys.length - 1];
    if(lastFormKey === "allSmartTags") {
      lastFormKey = formKeys[formKeys.length - 2]; // Adjust for allSmartTags
    }
    const lastForm = response.form_submission[lastFormKey];

    if (lastForm?.type === 'preconfigured_survey_theme' && lastForm.answer) {
      const subthemeAnswers = lastForm.answer[subthemeId];
      if (!subthemeAnswers || !subthemeAnswers[questionId]) continue;

      const score = parseInt(subthemeAnswers[questionId]);
      if (isNaN(score)) continue;

      totalScore += score;
      count++;

      if (score <=3) {
        const commentText = lastForm.comment?.[subthemeId]?.[questionId] || null;
        if (commentText) {
          comments.push(commentText);
        }
        employeeDetails.push({
          managerId: userDetails.manager_id,
          manager_name: userDetails.managerName || "testmanager",
          manager_email: userDetails.managerEmail || "test@gmail.com",
        });
      }
    }
  }

  const avgScore = count > 0 ? totalScore / count : 0;
  console.log(`Avg score for question ${questionId} in subtheme ${subthemeId}:`, avgScore);
  if (avgScore <=2) {
    console.log(comments, "comments");
    analysisResults.painPoints.questions.push({
      questionText: questionInfo.question_text || "Question text not found",
      subtheme: questionInfo.subtheme_name || "No subtheme",
      totalResponses: count,
      negativeFeedbackCount: employeeDetails.length,
      commentCount: comments.length,
      comments,
      employees: employeeDetails,
      segment: targetSegment.characteristics,
    });
  }
}

if (analysisResults.painPoints.questions.length === 0) {
  return {
    success: true,
    message: "No pain points found for this segment"
  };
}

return {
  success: true,
  data: analysisResults
};

  } catch (error) {
    console.error("Error analyzing painpoints for segment:", error);
    return {
      success: false,
      message: "Failed to analyze painpoints",
      error: error.message
    };
  }
};

module.exports = {
  analyzePainPointsForSegment
};