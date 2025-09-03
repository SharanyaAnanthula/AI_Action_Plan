const Employees = require("../models/Employees");

const ActionPlanGeneratorService = require("../services/ActionPlanGeneratorService");
const { findTargetSegments } = require("../services/IdentifyTargetSegments");
const { analyzePainPointsForSegment } = require("../services/identifyingPainPoints");
const { checkCache, saveToCache } = require("../utils/redisCache");
const { DATA } = require("../instance");



const getSurveys = async (req, res) => {
  console.log("Received request to get all surveys");

  try {
    if (!DATA || !DATA.URL || !DATA.COOKIE || !DATA.CSRF) {
      return res.status(500).json({
        success: false,
        message: "Server configuration error",
        error: "Missing API credentials"
      });
    }

    // Add abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    try {
      const header = new Headers();
      header.append("Cookie", DATA.COOKIE);

      const response = await fetch(DATA.URL + '/SurveyAnalyser/getFilters', {
        method: "POST",
        body: JSON.stringify({
          pbqBeYWPUn: DATA.CSRF,
          for_engagement: true
        }),
        headers: header,
        timeout: 30000,
        signal: controller.signal
      });

      // Clear timeout since request completed
      clearTimeout(timeoutId);


      if (!response.ok) {
        const statusCode = response.status;
        let errorMessage = `API request failed with status: ${statusCode}`;

        if (statusCode === 401 || statusCode === 403) {
          errorMessage = "Authentication failed. API credentials may have expired.";
        } else if (statusCode === 404) {
          errorMessage = "API endpoint not found. The service may have changed.";
        } else if (statusCode >= 500) {
          errorMessage = "Server error from upstream API. Please try again later.";
        }

        throw new Error(errorMessage);
      }


      let responseData;
      try {
        responseData = await response.json();
      } catch (parseError) {
        throw new Error(`Failed to parse API response: ${parseError.message}`);
      }


      if (!responseData || !responseData.data || !Array.isArray(responseData.data)) {
        throw new Error("Invalid API response format: Missing or malformed data");
      }

      console.log(`Retrieved ${responseData.data.length} survey data entries`);

      const finalSurveys = [];
      responseData.data.forEach(eachdata => {
        if (eachdata && eachdata.key === "survey" && eachdata.value && typeof eachdata.value === 'object') {
          Object.entries(eachdata.value).forEach(([id, name]) => {
            if (id && name) {
              finalSurveys.push({
                survey_id: id,
                survey_name: name
              });
            }
          });
        }
      });


      if (finalSurveys.length === 0) {
        console.warn("No surveys found in API response");
        return res.status(404).json({
          success: false,
          message: "No surveys found",
          data: []
        });
      }

      console.log(`Successfully processed ${finalSurveys.length} surveys`);
      return res.status(200).json({
        success: true,
        message: "Surveys retrieved successfully",
        count: finalSurveys.length,
        data: finalSurveys
      });

    } catch (apiError) {
      console.error("API request error:", apiError);
      return res.status(503).json({
        success: false,
        message: "Failed to fetch surveys from API",
        error: apiError.message
      });
    }
  } catch (error) {
    console.error("Error fetching surveys:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while fetching surveys",
      error: error.message
    });
  }
};



const analyzeSurveyResponses = async (req, res) => {
  let data;
  try {
    if (!req.body) {
      return res.status(400).json({
        success: false,
        message: 'Request body is required',
        error: 'Bad Request'
      });
    }

    if (!req.params.survey_id) {
      return res.status(400).json({
        success: false,
        message: 'Survey ID is required',
        error: 'Validation Error'
      });
    }

    const surveyId = req.params.survey_id.trim();
    if (surveyId !== 'all' && surveyId.length < 1) {
      return res.status(400).json({
        success: false,
        message: 'Invalid survey ID format',
        error: 'Validation Error'
      });
    }

    const { dateFilters = {} } = req.body;
    const { startDate, endDate } = dateFilters;

    if (startDate) {
      try {
        const parsedStartDate = new Date(startDate);
        if (isNaN(parsedStartDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid start date format',
            error: 'Validation Error'
          });
        }
      } catch (dateError) {
        return res.status(400).json({
          success: false,
          message: 'Invalid start date format',
          error: dateError.message
        });
      }
    }

    if (endDate) {
      try {
        const parsedEndDate = new Date(endDate);
        if (isNaN(parsedEndDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: 'Invalid end date format',
            error: 'Validation Error'
          });
        }
      } catch (dateError) {
        return res.status(400).json({
          success: false,
          message: 'Invalid end date format',
          error: dateError.message
        });
      }
    }

    if (startDate && endDate) {
      const start = new Date(startDate).getTime();
      const end = new Date(endDate).getTime();

      if (start > end) {
        return res.status(400).json({
          success: false,
          message: 'Start date must be before end date',
          error: 'Validation Error'
        });
      }
    }

    console.log("Analyzing survey responses for surveyId:", surveyId);
    console.log("Date range from body:", { startDate, endDate });

    // Create a cache key that includes the surveyid and date range
    const cacheKey = `survey_analysis:${surveyId}:${startDate || 'all'}:${endDate || 'all'}`;

    try {
      const cachedResult = await checkCache(cacheKey);
      if (cachedResult) {
        console.log("Cache hit for:", cacheKey);
        return res.status(200).json({
          ...cachedResult,
          source: 'cache'
        });
      }
      console.log("Cache miss for:", cacheKey);
    } catch (cacheError) {
      console.error("Cache access error:", cacheError);
    }

    if (!DATA || !DATA.URL || !DATA.COOKIE || !DATA.CSRF) {
      return res.status(500).json({
        success: false,
        message: 'Server configuration error',
        error: 'Missing API credentials'
      });
    }

    const survey_filters = {};
    // Add survey array only if surveyId is not 'all'
    if (surveyId !== 'all') {
      survey_filters.survey = [surveyId];
    }

    if (startDate) {
      try {
        survey_filters.from_date = new Date(startDate).getTime();
        if (isNaN(survey_filters.from_date)) {
          throw new Error('Invalid start date format');
        }
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: 'Invalid start date format',
          error: error.message
        });
      }
    }

    if (endDate) {
      try {
        survey_filters.to_date = new Date(endDate).getTime();
        if (isNaN(survey_filters.to_date)) {
          throw new Error('Invalid end date format');
        }
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: 'Invalid end date format',
          error: error.message
        });
      }
    }

    console.log("Survey filters:", survey_filters);

    // Add timeout to API request
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    try {
      const header = new Headers();
      header.append("Cookie", DATA.COOKIE);

      const response = await fetch(DATA.URL + '/EngagementAnalyser/rawData', {
        method: "POST",
        body: JSON.stringify({
          filters: survey_filters,
          pbqBeYWPUn: DATA.CSRF,
          for_engagement: true
        }),
        headers: header,
        signal: controller.signal
      });

      // Clear timeout since request completed
      clearTimeout(timeoutId);

      if (!response.ok) {
        const statusCode = response.status;
        let errorMessage = `API request failed with status: ${statusCode}`;

        if (statusCode === 401 || statusCode === 403) {
          errorMessage = "Authentication failed. API credentials may have expired.";
        } else if (statusCode === 404) {
          errorMessage = "API endpoint not found. The service may have changed.";
        } else if (statusCode >= 500) {
          errorMessage = "Server error from upstream API. Please try again later.";
        }

        throw new Error(errorMessage);
      }

      try {
        data = await response.json();
      } catch (parseError) {
        throw new Error(`Failed to parse API response: ${parseError.message}`);
      }

    } catch (error) {
      console.error("Error fetching survey responses:", error);
      res.status(500).json({ error: "Failed to fetch survey responses" });
    }

    if (!data || !Array.isArray(data)) {
      throw new Error('Invalid API response: Expected array of survey data');
    }

    if (data.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No survey responses found for the given criteria',
        filters: {
          surveyId,
          dateRange: {
            startDate: startDate || 'all',
            endDate: endDate || 'all'
          }
        }
      });
    }

    console.log(`Processing ${data.length} survey responses...`);

    let allResponses = [];
    try {
      const survey_submission_details = data
        .filter(submission => submission !== null && typeof submission === 'object')
        .map(submission => {
          const hasFormData = submission.form_submission !== undefined;
          const hasUserDetails = submission.user_details !== undefined;

          if (!hasFormData && !hasUserDetails) {
            console.warn('Skipping invalid submission, missing both form_submission and user_details');
            return null;
          }

          return {
            form_submission: submission.form_submission || {},
            user_details: submission.user_details || {}
          };
        })
        .filter(item => item !== null); // Remove invalid entries

      if (survey_submission_details.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'No valid survey responses found after data validation',
          originalCount: data.length,
          validCount: 0
        });
      }


      if (survey_submission_details.length < data.length) {
        console.log(`Data quality warning: ${data.length - survey_submission_details.length} invalid submissions filtered out`);
      }

      allResponses = survey_submission_details;
    } catch (processingError) {
      console.error('Error processing survey responses:', processingError);
      return res.status(500).json({
        success: false,
        message: 'Failed to process survey responses',
        error: processingError.message
      });
    }

    // Find target segments with error handling
    let targetSegments = [];
    try {
      targetSegments = await findTargetSegments(allResponses);

      if (!targetSegments || !Array.isArray(targetSegments) || targetSegments.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'No target segments identified from the survey responses',
          responseCount: allResponses.length
        });
      }

      console.log(`Identified ${targetSegments.length} target segments for analysis`);
    } catch (segmentError) {
      console.error('Error finding target segments:', segmentError);
      return res.status(500).json({
        success: false,
        message: 'Failed to identify target segments',
        error: segmentError.message
      });
    }


    const locations = new Set();
    const departments = new Set();
    const ages = new Set();
    const tenures = new Set();
    const genders = new Set();

    try {
      allResponses.forEach(response => {
        if (response && response.user_details) {
          const userDetails = response.user_details;


          if (userDetails.office_location) {
            locations.add(userDetails.office_location);
          }

          if (userDetails.department_hierarchy && Array.isArray(userDetails.department_hierarchy) &&
            userDetails.department_hierarchy.length > 0) {
            departments.add(userDetails.department_hierarchy[0]);
          }

          if (userDetails.dob_key) {
            ages.add(userDetails.dob_key);
          }

          if (userDetails.doj_key) {
            tenures.add(userDetails.doj_key);
          }

          if (userDetails.gender) {
            genders.add(userDetails.gender);
          }
        }
      });
    } catch (filterError) {
      console.error('Error extracting filter values:', filterError);
    }

    console.log(`Extracted filters:
      - Locations: ${locations.size}
      - Departments: ${departments.size}
      - Ages: ${ages.size}
      - Tenures: ${tenures.size}
      - Genders: ${genders.size}
    `);

    const segmentResults = [];
    let processedSegments = 0;
    const totalSegments = targetSegments.length;

    // Process each segment with timeout protection and better error handling
    for (const segment of targetSegments) {
      try {
        processedSegments++;
        console.log(`Processing segment ${processedSegments}/${totalSegments}: ${JSON.stringify(segment)}`);
        const result = await analyzePainPointsForSegment(allResponses, segment);

        if (result.success && result.data) {
          if (result.data.painPoints &&
            result.data.painPoints.questions &&
            Array.isArray(result.data.painPoints.questions)) {

            console.log(`Segment analysis successful with ${result.data.painPoints.questions.length} pain points identified`);
            segmentResults.push(result.data);
          } else {
            console.warn(`Segment analysis succeeded but returned invalid pain points format for segment:`, segment);
          }
        } else {
          console.warn(`Segment analysis failed or returned no data for segment:`, segment);
          if (result.error) {
            console.error(`Error details:`, result.error);
          }
        }
      } catch (segmentError) {
        console.error(`Error analyzing segment ${JSON.stringify(segment)}:`, segmentError);
      }
    }


    if (segmentResults.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No valid segment analysis results were found",
        totalSegments: targetSegments.length,
        validSegments: 0
      });
    }

    try {
      console.log(`Generating action plans from ${segmentResults.length} segment results...`);


      

      const actionPlans = await generateActionPlansFromAnalysis(segmentResults);

      if (!actionPlans) {
        throw new Error('Action plan generation returned null or undefined');
      }

      const filtersData = {
        locations: Array.from(locations),
        departments: Array.from(departments),
        ages: Array.from(ages),
        tenures: Array.from(tenures),
        genders: Array.from(genders)
      };
      console.log("Filters data:", filtersData);

      // Cache the result with the date-specific cache key
      try {
        const cacheKey = `survey_analysis:${surveyId}:${startDate || 'all'}:${endDate || 'all'}`;
        await saveToCache(cacheKey, {
          actionPlans,
          filters: filtersData,
          timestamp: new Date().toISOString()
        });
        console.log("Results cached successfully with key:", cacheKey);
      } catch (cacheError) {
        console.error("Failed to cache results:", cacheError);
      }


      return res.status(200).json({
        success: true,
        data: {
          actionPlans,
        },
        filters: filtersData,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error generating action plans:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to generate action plans",
        error: error.message,
        segmentResults: segmentResults.length > 0 ?
          { count: segmentResults.length, totalSegments: targetSegments.length } :
          "No segment results available"
      });
    }
  } catch (error) {
    console.error("Error analyzing survey responses:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

async function generateActionPlansFromAnalysis(segmentResults) {
  if (!segmentResults || !Array.isArray(segmentResults)) {
    throw new Error("Invalid segment results: Expected an array");
  }

  if (segmentResults.length === 0) {
    throw new Error("Empty segment results: Cannot generate action plans");
  }

  console.log(`Generating action plans from ${segmentResults.length} segment results`);

  segmentResults.forEach((segment, index) => {
    if (!segment) {
      throw new Error(`Invalid segment at index ${index}: Segment is null or undefined`);
    }

    if (!segment.painPoints || !segment.painPoints.questions) {
      throw new Error(`Invalid segment at index ${index}: Missing painPoints or questions`);
    }

    if (!Array.isArray(segment.painPoints.questions)) {
      throw new Error(`Invalid segment at index ${index}: questions is not an array`);
    }
  });

  try {
    const startTime = Date.now();
    const actionPlans = await ActionPlanGeneratorService.generateActionPlans(segmentResults);
    const duration = Date.now() - startTime;

    if (!actionPlans) {
      throw new Error("Action plan generator returned null or undefined");
    }
    console.log(`Successfully generated action plans:
      - Segments processed: ${segmentResults.length}
      - Time taken: ${(duration / 1000).toFixed(2)} seconds
    `);
    return actionPlans;
  } catch (error) {
    console.error("Error generating action plans:", error);

    throw new Error(`Failed to generate action plans: ${error.message}`);
  }
}

module.exports = {
  getSurveys,
  analyzeSurveyResponses,
  generateActionPlansFromAnalysis,
};


