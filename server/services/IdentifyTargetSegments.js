const { spawn } = require("child_process");
const path = require("path");
const { createSubthemeMapping } = require("../utils/subthemeMapper");
const calculateScore = (answer, questionType) => {
  switch (questionType) {
    case "rating":
    case "scale-mapping":
      const parsedScore = parseInt(answer);
      return isNaN(parsedScore) ? null : parsedScore;
    default:
      if (typeof answer === "number") return answer;
      const defaultParsed = parseInt(answer);
      return isNaN(defaultParsed) ? null : defaultParsed;
  }
};

const processEmployeeResponses = (responses, questionSubthemeMap) => {
  return responses.map(response => {
    const employeeData = {
      employee_id: response.user_details?.user_id,
      employee_name: `${response.user_details?.firstname || ""} ${response.user_details?.lastname || ""}`.trim(),
      department: response.user_details?.department_hierarchy?.[0],
      location: response.user_details?.office_location,
      age: response.user_details?.dob_key,
      tenure: response.user_details?.doj_key,
      gender: response.user_details?.gender,
      manager: response.user_details?.manager_name,
      manager_email: response.user_details?.manager_email,
      subtheme_scores: {},
    };


    const subthemeAggregates = {};

    const formKeys = Object.keys(response.form_submission || {});
    const lastFormKey = formKeys[formKeys.length - 1];
    const lastForm = response.form_submission?.[lastFormKey];

    if (lastForm?.type === 'preconfigured_survey_theme' && lastForm.answer) {
      Object.entries(lastForm.answer).forEach(([subthemeId, questions]) => {
        Object.entries(questions).forEach(([qId, score]) => {
          const mappingKey = `${subthemeId}_${qId}`;
          const subthemeInfo = questionSubthemeMap[mappingKey];
          
          if (!subthemeInfo) return;

          const numericScore = calculateScore(score, subthemeInfo.question_type);
          if (numericScore === null || isNaN(numericScore)) return;

          const subtheme_id = subthemeInfo.subtheme_id;
          if (!subthemeAggregates[subtheme_id]) {
            subthemeAggregates[subtheme_id] = {
              name: subthemeInfo.subtheme_name,
              total_score: 0,
              count: 0,
            };
          }

          subthemeAggregates[subtheme_id].total_score += numericScore;
          subthemeAggregates[subtheme_id].count++;
        });
      });
    }

    // Calculate averages
    let sumOfSubthemeAverages = 0;
    let actualSubthemeCount = 0;

    for (const [subtheme_id, data] of Object.entries(subthemeAggregates)) {
      if (data.count > 0) {
        const subthemeAvg = parseFloat((data.total_score / data.count).toFixed(2));
        employeeData.subtheme_scores[subtheme_id] = {
          name: data.name,
          avgscore: subthemeAvg,
        };
        sumOfSubthemeAverages += subthemeAvg;
        actualSubthemeCount++;
      }
    }

    employeeData.overall_engagement_score = actualSubthemeCount > 0
      ? parseFloat((sumOfSubthemeAverages / actualSubthemeCount).toFixed(2))
      : 0;
    console.log("Processed employee data:", employeeData);
    return employeeData;
  });
};
const analyzeWithPythonScript = async (employeeResults) => {
  const pythonScriptPath = path.join(__dirname, "../scripts/target_segments.py");
  
  return new Promise((resolve, reject) => {
    const pythonProcess = spawn("python3", [pythonScriptPath], {
      stdio: ["pipe", "pipe", "pipe"]
    });

    let stdoutData = Buffer.from([]);
    let stderrData = "";
    
    pythonProcess.stdout.on("data", (data) => {
      stdoutData = Buffer.concat([stdoutData, data]);
    });

    pythonProcess.stderr.on("data", (data) => {
      stderrData += data;
    });

    pythonProcess.on("error", (error) => {
      reject(new Error(`Python process error: ${error.message}`));
    });

    pythonProcess.on("close", (code) => {
      if (code === 0) {
        try {
          const outputString = stdoutData.toString('utf8');
          const results = JSON.parse(outputString);
          resolve(results);
        } catch (err) {
          reject(new Error(`Failed to parse analysis results: ${err.message}`));
        }
      } else {
        reject(new Error(`Analysis failed with code ${code}\nError: ${stderrData}`));
      }
    });

    pythonProcess.stdin.write(JSON.stringify(employeeResults));
    pythonProcess.stdin.end();
  });
};



const findTargetSegments = async (allResponses) => {
  console.log(allResponses.length)
  try {
    // Get subtheme mapping from utility
    const questionSubthemeMap = await createSubthemeMapping();

   
      if (allResponses.length === 0) {
        throw new Error("No valid responses found in any survey");
      }


     
    const employeeResults = processEmployeeResponses(allResponses, questionSubthemeMap);
    console.log("Processed employee results:", employeeResults);
    

    const analysisResults = await analyzeWithPythonScript(employeeResults);
    console.log("Analysis results:", analysisResults);
    return analysisResults.target_segments;

  } catch (error) {
    throw new Error(`Failed to analyze target segments: ${error.message}`);
  }
};

module.exports = {
  findTargetSegments
};