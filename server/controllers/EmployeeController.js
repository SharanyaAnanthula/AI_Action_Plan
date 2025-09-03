const Employee = require('../models/Employees');
const {DATA} = require('../instance');
const { getManagersDetails } = require("../utils/getManagerDetails");

const getManagersByFilters = async (req, res) => {
    try {
       
        const { locations, departments, ages, tenures, genders, surveyId, dateFilters } = req.body;
        const { startDate, endDate } = dateFilters || {};

        const survey_filters = {};
        
        // Add survey array only if surveyId is not 'all'
        if (surveyId && surveyId !== 'all') {
          survey_filters.survey = [surveyId];
        }
        
        if (startDate) {
          try {
            survey_filters.from_date = new Date(startDate).getTime();
            if (isNaN(survey_filters.from_date)) {
              throw new Error('Invalid start date format');
            }
          } catch (error) {
            console.error('Invalid start date:', startDate, error);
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
            console.error('Invalid end date:', endDate, error);
            return res.status(400).json({
              success: false,
              message: 'Invalid end date format',
              error: error.message
            });
          }
        }

        console.log("Survey filters:", survey_filters);
        
        if (!DATA || !DATA.URL || !DATA.COOKIE || !DATA.CSRF) {
            console.error("Missing required API credentials");
            return res.status(500).json({
                success: false,
                message: "Server configuration error",
                error: "Missing API credentials"
            });
        }
         let data;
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
            });
            
            if (!response.ok) {
                const statusCode = response.status;
                let errorMessage = `Failed to fetch survey data: ${statusCode}`;
                if (statusCode === 401 || statusCode === 403) {
                    errorMessage = "Authentication failed. Session may have expired.";
                } else if (statusCode === 404) {
                    errorMessage = "API endpoint not found.";
                } else if (statusCode >= 500) {
                    errorMessage = "Server error. Please try again later.";
                }
                
                throw new Error(errorMessage);
            }
            
           
            try {
                data = await response.json();
                console.log(data);
                
                if (!data || !Array.isArray(data)) {
                    throw new Error("Received invalid data format from API");
                }
            } catch (parseError) {
                console.error("Failed to parse response:", parseError);
                throw new Error(`Failed to parse API response: ${parseError.message}`);
            }
        } catch (apiError) {
            console.error("API request failed:", apiError);
            return res.status(500).json({
                success: false,
                message: "Failed to fetch data from API",
                error: apiError.message
            });
        }
        
        const survey_submission_details = data.map(submission => {
            if (!submission || !submission.user_details) {
                return { user_details: null };
            }
            return { user_details: submission.user_details };
        });
        
        const filteredResponses = survey_submission_details.filter(response => {
            const userDetails = response.user_details;
            if (!userDetails) return false;
            
            try {
                if (locations && Array.isArray(locations) && locations.length > 0 && !locations.includes('All')) {
                    if (!userDetails.office_location || !locations.includes(userDetails.office_location)) {
                        return false;
                    }
                }
                
                if (departments && Array.isArray(departments) && departments.length > 0 && !departments.includes('All')) {
                    if (!userDetails.department_hierarchy || !Array.isArray(userDetails.department_hierarchy) || 
                        userDetails.department_hierarchy.length === 0 || 
                        !departments.includes(userDetails.department_hierarchy[0])) {
                        return false;
                    }
                }
                
                if (ages && Array.isArray(ages) && ages.length > 0 && !ages.includes('All')) {
                    if (!userDetails.dob_key || !ages.includes(userDetails.dob_key)) {
                        return false;
                    }
                }
                
                if (tenures && Array.isArray(tenures) && tenures.length > 0 && !tenures.includes('All')) {
                    if (!userDetails.doj_key || !tenures.includes(userDetails.doj_key)) {
                        return false;
                    }
                }
                
                if (genders && Array.isArray(genders) && genders.length > 0 && !genders.includes('All')) {
                    if (!userDetails.gender || !genders.includes(userDetails.gender)) {
                        return false;
                    }
                }
                
                return true;
            } catch (error) {
                console.error("Error filtering response:", error);
                return false;
            }
        });
        
        console.log(`Filtered from ${survey_submission_details.length} to ${filteredResponses.length} responses`);
        
        let managerIds = [];
        try {
            managerIds = [...new Set(
                filteredResponses
                    .map(response => {
                        if (response && response.user_details && response.user_details.manager_id) {
                            const managerId = response.user_details.manager_id;
                            if ((typeof managerId === 'string' && managerId.trim().length > 0) || 
                                (typeof managerId === 'number' && !isNaN(managerId))) {
                                return managerId;
                            }
                        }
                        return null;
                    })
                    .filter(id => id !== null)
            )];
        } catch (error) {
            console.error("Error extracting manager IDs:", error);
            managerIds = [];
        }
        console.log(`Found ${managerIds.length} unique manager IDs`);

        if (managerIds.length === 0) {
            return res.status(200).json({
                success: true,
                data: [],
                total: 0,
                message: "No managers found matching these filters",
                filters: {
                    appliedLocations: Array.isArray(locations) ? locations : [],
                    appliedDepartments: Array.isArray(departments) ? departments : [],
                    appliedAges: Array.isArray(ages) ? ages : [],
                    appliedTenures: Array.isArray(tenures) ? tenures : [],
                    appliedGenders: Array.isArray(genders) ? genders : []
                }
            });
        }
        let managerDetails = [];
        try {
            managerDetails = await getManagersDetails(managerIds);
            
            if (!Array.isArray(managerDetails)) {
                console.error("getManagersDetails did not return an array:", managerDetails);
                managerDetails = [];
            }
        } catch (error) {
            console.error("Error fetching manager details:", error);
            return res.status(500).json({
                success: false,
                message: "Failed to retrieve manager details",
                error: error.message
            });
        }

        return res.status(200).json({
            success: true,
            data: managerDetails,
            total: managerDetails.length,
            message: managerDetails.length > 0 
                ? `Successfully retrieved ${managerDetails.length} managers` 
                : "No manager details found for the matched IDs",
            filters: {
                appliedLocations: Array.isArray(locations) ? locations : [],
                appliedDepartments: Array.isArray(departments) ? departments : [],
                appliedAges: Array.isArray(ages) ? ages : [],
                appliedTenures: Array.isArray(tenures) ? tenures : [],
                appliedGenders: Array.isArray(genders) ? genders : []
            }
        });

    } catch (error) {
        console.error('Error fetching managers by filters:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch managers',
            error: error.message
        });
    }
};

const getEmployees = async (req, res) => {
  try {
    const { surveyId = "all", dateFilters = {} } = req.body;
    const { startDate, endDate } = dateFilters;

    console.log("Fetching employees for survey:", surveyId);
    console.log("With date filters:", { startDate, endDate });

    const survey_filters = {};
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

    console.log("Fetching fresh survey data with filters:", survey_filters);
    if (!DATA || !DATA.URL || !DATA.COOKIE || !DATA.CSRF) {
      return res.status(500).json({
        success: false,
        message: "Server configuration error",
        error: "Missing API credentials"
      });
    }
    
    const header = new Headers();
    header.append("Cookie", DATA.COOKIE);
    
    let response;
    let data;
    try {
      response = await fetch(DATA.URL + '/EngagementAnalyser/rawData', {
        method: "POST",
        body: JSON.stringify({
          filters: survey_filters,
          pbqBeYWPUn: DATA.CSRF,
          for_engagement: true
        }),
        headers: header,
        timeout: 30000 // 30 second timeout
      });

      if (!response.ok) {
        const statusCode = response.status;
        let errorMessage = `Failed to fetch survey data: ${statusCode}`;
        
        if (statusCode === 401 || statusCode === 403) {
          errorMessage = "Authentication failed. Session may have expired.";
        } else if (statusCode === 404) {
          errorMessage = "API endpoint not found.";
        } else if (statusCode >= 500) {
          errorMessage = "Server error. Please try again later.";
        }
        
        throw new Error(errorMessage);
      }
      
      data = await response.json();
      
      if (!Array.isArray(data)) {
        throw new Error("API returned unexpected data format");
      }
      console.log(`Fetched ${data.length} survey responses`);
    } catch (fetchError) {
      return res.status(500).json({
        success: false,
        message: "Failed to fetch data from API",
        error: fetchError.message
      });
    }
    const managerIds = new Set();
    
    if (Array.isArray(data)) {
      data.forEach(submission => {
        try {
          if (!submission || !submission.user_details) return;
          
          const userData = submission.user_details;
          if (userData.manager_id) {
            const managerId = userData.manager_id;
            if ((typeof managerId === 'string' && managerId.trim().length > 0) || 
                (typeof managerId === 'number' && !isNaN(managerId))) {
              managerIds.add(managerId);
            }
          }
        } catch (error) {
          console.error("Error processing submission:", error);
        }
      });
    }

    const uniqueManagerIds = Array.from(managerIds);
    console.log(`Found ${uniqueManagerIds.length} unique manager IDs`);
    
    if (uniqueManagerIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        count: 0,
        message: "No managers found with the given filters"
      });
    }
    let managerDetails = [];
    try {
      managerDetails = await getManagersDetails(uniqueManagerIds);
      
      if (!Array.isArray(managerDetails)) {
        console.error("getManagersDetails returned non-array:", managerDetails);
        managerDetails = [];
      }
      
    } catch (managerError) {
      console.error("Error fetching manager details:", managerError);
      return res.status(500).json({
        success: false,
        message: "Failed to retrieve manager details",
        error: managerError.message
      });
    }

    console.log(`Retrieved details for ${managerDetails.length} managers`);

    return res.status(200).json({
      success: true,
      data: managerDetails,
      count: managerDetails.length,
      message: managerDetails.length > 0 
          ? `Successfully retrieved ${managerDetails.length} managers` 
          : "No manager details found for the matched IDs"
    });
    
  } catch (error) {
    console.error("Error fetching employees:", error);
    return res.status(500).json({ 
      success: false, 
      error: error.message,
      message: "Failed to fetch employee data"
    });
  }
};


// const getFilterOptions = async (req, res) => {
//   try {
//     const header = new Headers();
//     header.append("Cookie", DATA.COOKIE);
//     const response = await fetch(DATA.URL + '/SurveyAnalyser/getFilters', {
//       method: "POST",
//       body: JSON.stringify({
//         pbqBeYWPUn: DATA.CSRF,
//         for_engagement: true
//       }),
//       headers: header
//     });

//     const responseData = await response.json();
//     const filterOptions = {
//       surveys: [],
//       locations: [],
//       departments: [],
//       ages: [],
//       tenures: [],
//       genders: []
//     };

//     // Helper function to recursively process departments
//     const processDepartment = (dept) => {
//       if (dept.department_name_code) {
//         filterOptions.departments.push({
//           id: dept.id,
//           name: dept.department_name
//         });
//       }
//       // Process children if they exist
//       if (dept.children) {
//         Object.values(dept.children).forEach(processDepartment);
//       }
//     };

//     // Process hierarchy for departments
//     if (responseData && responseData.hierarchy) {
//       console.log("Processing hierarchy from response");
//       Object.values(responseData.hierarchy).forEach(company => {
//         console.log(`Processing company: ${company.company_name}`);
//         if (company.departments) {
//           Object.values(company.departments).forEach(processDepartment);
//         }
//       });
//     }

//     // Process other filter options if they exist in the response
//     if (responseData && responseData.data) {
//       responseData.data.forEach(item => {
//         switch (item.key) {
//           case 'location':
//             // Convert object to array of [key, value] pairs if needed
//             const locationEntries = Array.isArray(item.value) ? item.value : Object.entries(item.value);
//             filterOptions.locations = locationEntries.map(([key, value]) => ({
//               id: key,
//               name: value
//             }));
//             break;

//           case 'age':
//             const ageEntries = Array.isArray(item.value) ? item.value : Object.entries(item.value);
//             filterOptions.ages = ageEntries.map(([key, value]) => value);
//             break;

//           case 'tenure':
//             const tenureEntries = Array.isArray(item.value) ? item.value : Object.entries(item.value);
//             // Extract only the values from tenures array
//             filterOptions.tenures = tenureEntries.map(([key, value]) => value);
//             break;

//           case 'gender':
//             filterOptions.genders = Array.isArray(item.value) 
//               ? item.value 
//               : Object.values(item.value).filter(value => ['Male', 'Female', 'Other'].includes(value));
//             break;
//         }
//       });
//     }

//     // Sort departments by DEP code for consistency
//     filterOptions.departments.sort((a, b) => {
//       const getDepCode = (str) => {
//         const match = str.match(/\(DEP_(\d+)\)/);
//         return match ? parseInt(match[1]) : 0;
//       };
//       return getDepCode(a.name) - getDepCode(b.name);
//     });

//     // Sort locations by name
//     filterOptions.locations.sort((a, b) => a.name.localeCompare(b.name));

//     console.log(`Found ${filterOptions.departments.length} total departments`);
//     console.log(`Found ${filterOptions.locations.length} total locations`);

//     return res.status(200).json({
//       success: true,
//       data: filterOptions
//     });

//   } catch (error) {
//     console.error("Error fetching filter options:", error);
//     return res.status(500).json({ 
//       success: false, 
//       error: "Failed to fetch filter options" 
//     });
//   }
// };

module.exports = {
 
    getEmployees,
    getManagersByFilters,
};