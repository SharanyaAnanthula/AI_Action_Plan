import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ToastManager } from "../components/Toast";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "../assests/styles.css";

// Lifted constant for new action step template
const newActionTemplate = {
  title: "",
  description: "",
  priority: "medium",
  status: "not_started",
  owner: "",
};

export default function ActionPlans({
  mode = "generate",
  initialData = null,
  onTemplateCreated,
  navigateToUseTemplateForPlan,
  initialEditMode = false,
  onRegenerateTemplate, // Add new prop for template regeneration
}) {
  const navigate = useNavigate();
  const locationPath = useLocation();
  const [source, setSource] = useState("survey");
  const [survey, setSurvey] = useState("all"); // Changed default to "all"
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [actionPlan, setActionPlan] = useState(null);
  const [selectedTheme, setSelectedTheme] = useState(0);
  const [savingPlan, setSavingPlan] = useState(false);

  // Initialize isEditMode based on the initialEditMode prop
  const [isEditMode, setIsEditMode] = useState(initialEditMode);

  // Add new state to track if a plan was just generated
  const [isNewlyGenerated, setIsNewlyGenerated] = useState(false);

  // Add surveys state
  const [surveys, setSurveys] = useState([]);
  const [surveysLoading, setSurveysLoading] = useState(false);
  const [surveysError, setSurveysError] = useState(null);

  // Add theme state
  const [themes, setThemes] = useState([]);
  const [themesLoading, setThemesLoading] = useState(false);
  const [themesError, setThemesError] = useState(null);

  // New states for plan options and action items
  const [planOptions, setPlanOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);

  // New state for saved action plans
  const [savedActionPlans, setSavedActionPlans] = useState([]);
  const [savedPlansLoading, setSavedPlansLoading] = useState(false);
  const [savedPlansError, setSavedPlansError] = useState(null);

  // Additional states to match the server model
  const [objective, setObjective] = useState("");
  const [department, setDepartment] = useState("");
  const [locationValue, setLocationValue] = useState(""); // Renamed from location to locationValue
  const [category, setCategory] = useState("engagement"); // Default category

  // Add new state to track when Create Plan button is clicked
  const [createPlanClicked, setCreatePlanClicked] = useState(false);

  // New state for employee data
  const [employees, setEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState(null);
  const [assigneeInput, setAssigneeInput] = useState("");
  const [showAssigneeSuggestions, setShowAssigneeSuggestions] = useState(false);

  // Add state for date filters at the top with other state declarations
  // Initialize dates - start date as 1 year ago, end date as today
  const today = new Date().toISOString().split("T")[0];
  const oneYearAgo = new Date(
    new Date().setFullYear(new Date().getFullYear() - 1)
  )
    .toISOString()
    .split("T")[0];
  const [startDate, setStartDate] = useState(oneYearAgo);
  const [endDate, setEndDate] = useState(today);

  // New state variables for filter options
  const [locationFilter, setLocationFilter] = useState(["All"]);
  const [departmentFilter, setDepartmentFilter] = useState(["All"]);
  const [tenureFilter, setTenureFilter] = useState(["All"]);
  const [ageFilter, setAgeFilter] = useState(["All"]);
  const [genderFilter, setGenderFilter] = useState(["All"]);

  // New state for dropdown visibility
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [showDepartmentDropdown, setShowDepartmentDropdown] = useState(false);
  const [showTenureDropdown, setShowTenureDropdown] = useState(false);
  const [showAgeDropdown, setShowAgeDropdown] = useState(false);
  const [showGenderDropdown, setShowGenderDropdown] = useState(false);

  // Refs for dropdowns to handle clicks outside
  const locationRef = useRef(null);
  const departmentRef = useRef(null);
  const tenureRef = useRef(null);
  const ageRef = useRef(null);
  const genderRef = useRef(null);

  // We now use direct state initialization for filter options instead of a predefined constant

  // Check if we're on the view route
  const isViewRoute = locationPath.pathname.includes("/view/");

  // Check if we're on the create route
  const isCreateRoute = locationPath.pathname.includes("/create");

  // Set sensors for drag-and-drop
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Set read-only mode if we're viewing a plan
  useEffect(() => {
    console.log("initialData in useEffect:", initialData);
    if (isViewRoute && initialData) {
      // console.log("initialData",initialData)
      // Make sure initialData is marked as read-only
      setActionPlan({ ...initialData, readOnly: true });
    }
  }, [isViewRoute, initialData]);

  // Fetch surveys when component mounts
  useEffect(() => {
    const fetchSurveys = async () => {
      try {
        setSurveysLoading(true);
        const response = await fetch("http://localhost:8005/api/getSurveys");
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        if (data && data.success && Array.isArray(data.data)) {
          setSurveys(data.data);
        } else {
          console.error("Unexpected API response format:", data);
          throw new Error("API returned data in an unexpected format");
        }
        setSurveysError(null);
      } catch (error) {
        console.error("Error fetching surveys:", error);
        setSurveysError("Failed to load surveys. Please try again later.");
      } finally {
        setSurveysLoading(false);
      }
    };

    if (source === "survey") {
      fetchSurveys();
    }
  }, [source]);

  useEffect(() => {
    console.log("Mode changed to:", mode, "Initial data:", initialData);

    if (mode === "viewPlan" && initialData) {
      // Log what's received in the plan data
      console.log("Initial data for view:", initialData);
      console.log("Target segment in initial data:", initialData.targetSegment);

      // Set the action plan with special attention to the segment
      setActionPlan({
        ...initialData,
        // Ensure targetSegment is kept exactly as received
        // targetSegment: initialData.targetSegment,
        readOnly: true,
      });

      setMessage("");
      return;
    }
    if (mode === "viewTemplate" && initialData) {
      setActionPlan(initialData);
      setSource("template");
      setMessage(
        "Viewing template. You can customize and save as a new plan or template."
      );
    } else if (mode === "createTemplate") {
      setActionPlan({
        plan_name: "New Template",
        plan_description: "",
        assignedTo: [], // Add array for assigned emails
        themes: [
          {
            name: "Default Theme",
            actions: [
              {
                ...newActionTemplate,
                title: "Enter your first action step",
                description: "Describe what needs to be done",
              },
            ],
          },
        ],
      });
      setSource("template");
      setMessage("Creating a new template. Fill in the details and save.");
    } else if (mode === "useTemplateForPlan" && initialData) {
      // Ensure we have the proper structure when using a template
      console.log("Template data received:", initialData);

      // Create a properly structured action plan from template
      const formattedPlan = {
        plan_name: initialData.name || initialData.plan_name || "New Plan",
        plan_description:
          initialData.Description || initialData.plan_description || "",
        plan_objective: initialData.Objective || "",
        assignedTo: initialData.assignedTo || [],
        targetSegment: initialData.targetSegment || "ALL",
        SegmentCharacteristics: initialData.SegmentCharacteristics || "",
        themes: initialData.themes || [
          {
            name: "Default Theme",
            actions: (initialData.steps || []).map((step) => ({
              title: step.title || "",
              description: step.description || "",
            })),
          },
        ],
      };

      setActionPlan(formattedPlan);
      // Set edit mode to true when using a template
      setIsEditMode(true);
      setSource("template");
      setMessage(
        "Using template to create a new action plan. Customize as needed."
      );
    } else {
      setActionPlan(null);
      setSource("survey");
      setMessage("");
    }
  }, [mode, initialData, initialEditMode]);

  // Add a useEffect to fetch employees when component mounts
  // Update the fetchEmployees function to include surveyId and dateFilters
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        setEmployeesLoading(true);

        // Prepare the request body with survey ID and date filters
        const requestBody = {
          surveyId: survey || "all",
          dateFilters: {
            ...(startDate && { startDate }),
            ...(endDate && { endDate }),
          },
        };

        console.log("Fetching employees with filters:", requestBody);

        const response = await fetch("http://localhost:8005/api/employees", {
          method: "post", // Change to POST to send data in body
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        if (data.success && Array.isArray(data.data)) {
          setEmployees(data.data);
          setEmployeesError(null);
        } else {
          throw new Error("Invalid employee data format");
        }
      } catch (error) {
        console.error("Error fetching employees:", error);
        setEmployeesError("Failed to load employee data");
      } finally {
        setEmployeesLoading(false);
      }
    };

    // Only fetch when survey or dates change
    fetchEmployees();
  }, [survey, startDate, endDate]); // Add dependencies so it refreshes when these values change
  // Fetch saved action plans when component mounts
  useEffect(() => {
    const fetchSavedActionPlans = async () => {
      try {
        setSavedPlansLoading(true);
        const response = await fetch("http://localhost:8005/api/getAllplans");

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (data.success && Array.isArray(data.data)) {
          setSavedActionPlans(data.data);
          setSavedPlansError(null);
          console.log("Loaded saved action plans:", data.data);
        } else {
          throw new Error("Invalid response format");
        }
      } catch (error) {
        console.error("Error fetching saved action plans:", error);
        setSavedPlansError("Failed to load your saved action plans");
      } finally {
        setSavedPlansLoading(false);
      }
    };

    // Only fetch saved plans in certain modes
    if (mode === "viewPlan" || mode === "generate") {
      fetchSavedActionPlans();
    }
  }, [mode]);

  // Modify handleGeneratePlan to handle cache checking
  const handleGeneratePlan = async () => {
    // Set the create plan clicked state to true
    setCreatePlanClicked(true);
    setMessage("");
    if (source === "survey" && !survey) {
      setMessage("Please select a survey to generate an action plan");
      toast.warning("Please select a survey to generate an action plan");
      return;
    }

    try {
      setIsLoading(true);

      // First check if we have a cached version of this plan
      const cacheKey = `${survey}-${startDate}-${endDate}`;
      const cachedPlan = sessionStorage.getItem(`actionPlan-${cacheKey}`);

      if (cachedPlan) {
        // We found a cached plan, use it instead of making API call
        console.log("Found cached plan:", cacheKey);
        const parsedPlan = JSON.parse(cachedPlan);

        // Process the cached data exactly as if it came from the API
        if (parsedPlan.filters) {
          // Extract filter options and ensure they're properly loaded with exact same values
          const newFilterOptions = {
            locations: [
              "All",
              ...Array.from(new Set(parsedPlan.filters.locations || [])),
            ],
            departments: [
              "All",
              ...Array.from(new Set(parsedPlan.filters.departments || [])),
            ],
            ages: [
              "All",
              ...Array.from(new Set(parsedPlan.filters.ages || [])),
            ],
            tenures: [
              "All",
              ...Array.from(new Set(parsedPlan.filters.tenures || [])),
            ],
            genders: [
              "All",
              ...Array.from(new Set(parsedPlan.filters.genders || [])),
            ],
          };

          console.log(
            "Setting exact filter options from cache:",
            newFilterOptions
          );
          setFilterOptions(newFilterOptions);
          filterOptionsRef.current = newFilterOptions;
        }

        if (parsedPlan.planOptions && parsedPlan.planOptions.length > 0) {
          // Set plan options from cache
          setPlanOptions(parsedPlan.planOptions);
          setSelectedOption(parsedPlan.planOptions[0]);

          // Create action plan from the first option
          const firstPlan = parsedPlan.planOptions[0];
          const segmentFilters = firstPlan.SegmentFilters || {};

          // Update filter selections based on segment filters
          setLocationFilter(
            segmentFilters.location ? [segmentFilters.location] : ["All"]
          );
          setDepartmentFilter(
            segmentFilters.department ? [segmentFilters.department] : ["All"]
          );
          setTenureFilter(
            segmentFilters.tenure_category
              ? [segmentFilters.tenure_category]
              : ["All"]
          );
          setAgeFilter(
            segmentFilters.age_category
              ? [segmentFilters.age_category]
              : ["All"]
          );
          setGenderFilter(
            segmentFilters.gender ? [segmentFilters.gender] : ["All"]
          );

          // Create action plan from the first option
          const newActionPlan = {
            plan_name: firstPlan.planTitle,
            plan_description: firstPlan.description,
            plan_objective: firstPlan.objective,
            targetSegment: firstPlan.targetSegment,
            segemnt_tags: firstPlan.segment_tags,
            plan_segmentCharacteristics: firstPlan.SegmentCharacteristics || "",
            plan_tags: firstPlan.Tags,
            segmentFilters: {
              locations: segmentFilters.location
                ? [segmentFilters.location]
                : ["All"],
              departments: segmentFilters.department
                ? [segmentFilters.department]
                : ["All"],
              tenures: segmentFilters.tenure_category
                ? [segmentFilters.tenure_category]
                : ["All"],
              ages: segmentFilters.age_category
                ? [segmentFilters.age_category]
                : ["All"],
              genders: segmentFilters.gender
                ? [segmentFilters.gender]
                : ["All"],
            },
            assignedTo: firstPlan.assignedTo || [],
            themes: [
              {
                name: firstPlan.targetSegment || "Default Theme",
                actions: firstPlan.actionItems.map((item) => ({
                  title: item.title || "",
                  description: item.description || "",
                })),
              },
            ],
          };

          setActionPlan(newActionPlan);

          // Update filter dropdowns with plan's specific values
          setLocationFilter(
            segmentFilters.location ? [segmentFilters.location] : ["All"]
          );
          setDepartmentFilter(
            segmentFilters.department ? [segmentFilters.department] : ["All"]
          );
          setTenureFilter(
            segmentFilters.tenure_category
              ? [segmentFilters.tenure_category]
              : ["All"]
          );
          setAgeFilter(
            segmentFilters.age_category
              ? [segmentFilters.age_category]
              : ["All"]
          );
          setGenderFilter(
            segmentFilters.gender ? [segmentFilters.gender] : ["All"]
          );

          setMessage("Action plans loaded from cache successfully!");
          toast.success("Action plans loaded from cache successfully!");
          setIsNewlyGenerated(true);
          setIsEditMode(false);

          setIsLoading(false);
          return; // Exit early since we used cached data
        }
      }

      // Continue with API call if no cache or cache is invalid
      // Send date filters in request body
      const endpoint =
        survey === "all"
          ? "http://localhost:8005/api/survey-analysis/all"
          : `http://localhost:8005/api/survey-analysis/${survey}`;

      const body = {
        dateFilters: {
          ...(startDate && { startDate }),
          ...(endDate && { endDate }),
        },
      };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log("Analyze Response:", data);

      // Update filter options with survey-specific values if available
      if (data.success && data.filters) {
        console.log("Survey-specific filters received:", data.filters);

        // Store new filter options in a variable for immediate use
        // Make sure to deduplicate values with Set
        const newFilterOptions = {
          locations: [
            "All",
            ...Array.from(new Set(data.filters.locations || [])),
          ],
          departments:
            data.filters.departments?.length > 0
              ? ["All", ...Array.from(new Set(data.filters.departments))]
              : ["All"],
          ages: ["All", ...Array.from(new Set(data.filters.ages || []))],
          tenures: ["All", ...Array.from(new Set(data.filters.tenures || []))],
          genders: ["All", ...Array.from(new Set(data.filters.genders || []))],
        };

        // Log the new filter options before updating state
        console.log("New filter options to be set:", newFilterOptions);

        // Update both the state and the ref
        setFilterOptions(newFilterOptions);
        filterOptionsRef.current = newFilterOptions;
      }

      if (
        data.success &&
        data.data?.actionPlans?.formattedBatches?.length > 0
      ) {
        // Flatten all action plans from all batches into a single array
        const allPlans = data.data.actionPlans.formattedBatches
          .filter((batch) => !batch.parsed.error) // Filter out batches with parsing errors
          .flatMap((batch) =>
            batch.parsed.flatMap((item) => {
              console.log("Parsed item:", item);
              return (item.actionPlans || []).map((plan) => {
                // Log the raw plan data to verify targetSegment
                console.log(
                  "Processing plan with targetSegment:",
                  plan.targetSegment
                );

                return {
                  planTitle: plan.planTitle || "Untitled Plan",
                  // Use the exact targetSegment from the API
                  targetSegment: plan.targetSegment || "",
                  objective: plan.Objective || "",
                  description: plan.Description || "",
                  segment_tags: plan.Segment,
                  SegmentCharacteristics: plan.Segment || "",
                  SegmentFilters: plan.segmentCharacteristics,
                  Tags: plan.Tags || [],
                  employeeSentiment: plan.employeeSentiment || "",
                  actionItems: (plan.actionItems || []).map((item) => ({
                    title: item.title || "",
                    description: item.description || "",
                  })),
                  assignedTo: plan.assignedTo || [],
                };
              });
            })
          );

        if (allPlans.length === 0) {
          setMessage("No valid action plans were generated. Please try again.");
          toast.warning(
            "No valid action plans were generated. Please try again."
          );
          return;
        }

        // Save plan data to cache for future use
        const cacheData = {
          planOptions: allPlans,
          filters: data.filters,
        };
        sessionStorage.setItem(
          `actionPlan-${cacheKey}`,
          JSON.stringify(cacheData)
        );

        setPlanOptions(allPlans);
        // Automatically select the first plan
        setSelectedOption(allPlans[0]);

        // Create an action plan from the first option, preserving original segment format
        const firstPlan = allPlans[0];
        const segmentFilters = firstPlan.SegmentFilters || {};

        const newActionPlan = {
          plan_name: firstPlan.planTitle,
          plan_description: firstPlan.description,
          plan_objective: firstPlan.objective,
          targetSegment: firstPlan.targetSegment,
          segemnt_tags: firstPlan.segment_tags,
          plan_segmentCharacteristics: firstPlan.SegmentCharacteristics || "",
          plan_tags: firstPlan.Tags,
          segmentFilters: {
            locations: segmentFilters.location
              ? [segmentFilters.location]
              : ["All"],
            departments: segmentFilters.department
              ? [segmentFilters.department]
              : ["All"],
            tenures: segmentFilters.tenure_category
              ? [segmentFilters.tenure_category]
              : ["All"],
            ages: segmentFilters.age_category
              ? [segmentFilters.age_category]
              : ["All"],
            genders: segmentFilters.gender ? [segmentFilters.gender] : ["All"],
          },
          assignedTo: firstPlan.assignedTo || [],
          themes: [
            {
              // Use the exact same targetSegment for the theme name
              name: firstPlan.targetSegment || "Default Theme",
              actions: firstPlan.actionItems.map((item) => ({
                title: item.title || "",
                description: item.description || "",
              })),
            },
          ],
        };

        console.log(
          "Generated action plan with segment:",
          newActionPlan.targetSegment
        );
        console.log(newActionPlan);
        setActionPlan(newActionPlan);
        // console.log(newactionPlan);

        // Update filter dropdowns with the plan's specific segment values
        const filters = firstPlan.SegmentFilters || {};
        setLocationFilter(filters.location ? [filters.location] : ["All"]);
        setDepartmentFilter(
          filters.department ? [filters.department] : ["All"]
        );
        setTenureFilter(
          filters.tenure_category ? [filters.tenure_category] : ["All"]
        );
        setAgeFilter(filters.age_category ? [filters.age_category] : ["All"]);
        setGenderFilter(filters.gender ? [filters.gender] : ["All"]);

        setMessage("Action plans generated successfully!");
        toast.success("Action plans generated successfully!");

        // Set newly generated flag to true to make it read-only by default
        setIsNewlyGenerated(true);
        // Set edit mode to false by default for newly generated plans
        setIsEditMode(false);
      } else {
        // setMessage("No SIgnificant pain points found.");
        toast.success("No Significant pain points found.");
      }
    } catch (error) {
      console.error("Error generating action plans:", error);
      setMessage("Failed to generate action plans. Please try again.");
      toast.error("Failed to generate action plans. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle option selection
  const handleSelectOption = (optionIndex) => {
    // Get the selected plan from the plan options
    const selectedPlan = planOptions[optionIndex];
    setSelectedOption(selectedPlan);

    // Extract segment filters from the plan's characteristics
    const segmentFilters = selectedPlan.SegmentFilters || {};

    // Create an action plan from the selected option with segment-specific filters
    const newActionPlan = {
      plan_name: selectedPlan.planTitle,
      targetSegment: selectedPlan.targetSegment || "ALL",
      segemnt_tags: selectedPlan.segemnt_tags,
      // Ensure we properly store both objective fields to avoid losing data
      plan_objective:
        selectedPlan.objective || selectedPlan.plan_objective || "",
      objective: selectedPlan.objective || "",
      plan_description: selectedPlan.description,
      plan_tags: selectedPlan.Tags,
      plan_segmentCharacteristics: selectedPlan.SegmentCharacteristics || "",
      // Set specific filter values from the plan's segment filters
      segmentFilters: {
        locations: segmentFilters.location
          ? [segmentFilters.location]
          : ["All"],
        departments: segmentFilters.department
          ? [segmentFilters.department]
          : ["All"],
        tenures: segmentFilters.tenure_category
          ? [segmentFilters.tenure_category]
          : ["All"],
        ages: segmentFilters.age_category
          ? [segmentFilters.age_category]
          : ["All"],
        genders: segmentFilters.gender ? [segmentFilters.gender] : ["All"],
      },
      assignedTo: selectedPlan.assignedTo || [],
      themes: [
        {
          // Use exact same name for theme
          name: selectedPlan.targetSegment || "ALL",
          actions: selectedPlan.actionItems.map((item) => ({
            title: item.title || "",
            description: item.description || "",
          })),
        },
      ],
    };

    // Log the action plan to verify objective is included
    console.log(
      "New action plan with objective:",
      newActionPlan.plan_objective
    );

    // Update the action plan state
    setActionPlan(newActionPlan);

    // Update filter dropdowns with the plan's specific segment values
    const filters = {
      locations: segmentFilters.location ? [segmentFilters.location] : ["All"],
      departments: segmentFilters.department
        ? [segmentFilters.department]
        : ["All"],
      tenures: segmentFilters.tenure_category
        ? [segmentFilters.tenure_category]
        : ["All"],
      ages: segmentFilters.age_category
        ? [segmentFilters.age_category]
        : ["All"],
      genders: segmentFilters.gender ? [segmentFilters.gender] : ["All"],
    };

    // Set the filter states, using the specific values or empty arrays (which will show All)
    setLocationFilter(
      filters.locations.length > 0 ? filters.locations : ["All"]
    );
    setDepartmentFilter(
      filters.departments.length > 0 ? filters.departments : ["All"]
    );
    setTenureFilter(filters.tenures.length > 0 ? filters.tenures : ["All"]);
    setAgeFilter(filters.ages.length > 0 ? filters.ages : ["All"]);
    setGenderFilter(filters.genders.length > 0 ? filters.genders : ["All"]);

    console.log("Selected plan with segment:", actionPlan);

    // Set newly generated flag to true to make it read-only by default
    setIsNewlyGenerated(true);
    // Set edit mode to false by default for newly selected plans
    setIsEditMode(false);

    // Add a small delay to ensure the right panel has been updated with the new content
    setTimeout(() => {
      // Find the action steps section and scroll it into view
      const actionStepsHeading = document.querySelector(
        ".action-steps-heading"
      );
      if (actionStepsHeading) {
        actionStepsHeading.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    }, 100);
  };

  // Action steps handlers
  const handleAddActionStep = () => {
    if (!actionPlan || !actionPlan.themes || actionPlan.themes.length === 0) {
      return;
    }

    const updatedPlan = { ...actionPlan };
    updatedPlan.themes[selectedTheme].actions.push({ ...newActionTemplate });
    setActionPlan(updatedPlan);
  };

  const handleDeleteActionStep = (actionIndex) => {
    if (!actionPlan || !actionPlan.themes || actionPlan.themes.length === 0) {
      return;
    }

    const updatedPlan = { ...actionPlan };
    updatedPlan.themes[selectedTheme].actions.splice(actionIndex, 1);
    setActionPlan(updatedPlan);
  };

  const handleActionStepChange = (actionIndex, field, value) => {
    if (!actionPlan || !actionPlan.themes || actionPlan.themes.length === 0) {
      return;
    }

    const updatedPlan = { ...actionPlan };
    updatedPlan.themes[selectedTheme].actions[actionIndex][field] = value;
    setActionPlan(updatedPlan);
  };

  const handleSaveAsActionPlan = async () => {
    if (!actionPlan) return;

    try {
      setSavingPlan(true);

      // Use the exact targetSegment without modification
      const targetSegment = actionPlan.targetSegment;

      // Make sure we have the most up-to-date objective value
      const objective = actionPlan.plan_objective || actionPlan.objective || "";

      console.log("Saving action plan with objective:", objective);

      // Get the current filter values directly from state variables
      // instead of from actionPlan.segmentFilters which might be stale
      const updatedSegmentFilters = {
        locations: locationFilter,
        departments: departmentFilter,
        tenures: tenureFilter,
        ages: ageFilter,
        genders: genderFilter,
      };

      console.log(
        "Saving action plan with updated segment filters:",
        updatedSegmentFilters
      );

      // Format the action plan data
      const planPayload = {
        title: actionPlan.plan_name,
        // Ensure objective is properly included in the payload
        Objective: actionPlan.plan_objective || objective,
        Description: actionPlan.plan_description || "",
        // Save the segment exactly as it was received
        Segment: targetSegment,
        Tags: actionPlan.plan_tags,
        SegmentCharacteristics: actionPlan.plan_segmentCharacteristics || "",
        // Use the updated filter values from current state
        SegmentFilters: updatedSegmentFilters,
        // Send the full assignedTo objects instead of just emails
        assignedTo: Array.isArray(actionPlan.assignedTo)
          ? actionPlan.assignedTo
          : [],
        steps: actionPlan.themes[selectedTheme].actions.map((action) => ({
          title: action.title || "",
          description: action.description || "",
        })),
      };

      console.log("Sending action plan payload:", planPayload);

      const response = await fetch("http://localhost:8005/api/saveActionPlan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(planPayload),
      });

      const responseText = await response.text();
      console.log("Raw API response:", responseText);

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (e) {
        console.error("Failed to parse response as JSON:", e);
        throw new Error("Server returned invalid JSON");
      }

      if (!response.ok) {
        throw new Error(
          `HTTP error! status: ${response.status}, message: ${
            result.message || responseText
          }`
        );
      }

      // Show success message with toast
      setMessage("Action plan Launched successfully!");
      toast.success("Action plan saved successfully!");

      // Add success info with plan ID
      if (result.data && result.data._id) {
        console.log("Plan saved with ID:", result.data._id);
      }
    } catch (error) {
      console.error("Error saving action plan:", error);
      setMessage(`Failed to save action plan: ${error.message}`);
      toast.error(`Failed to save action plan: ${error.message}`);
    } finally {
      setSavingPlan(false);
    }
  };

  const handleSaveAsTemplate = async () => {
    if (!actionPlan) return;

    try {
      setSavingPlan(true);
      // Format the template data - simplified to match backend expectations
      const templatePayload = {
        name: actionPlan.plan_name || "",
        Description: actionPlan.plan_description || "",
        Objective: actionPlan.plan_objective || "",
        Segment: actionPlan.targetSegment || "",
        // Send the full assignedTo objects
        assignedTo: Array.isArray(actionPlan.assignedTo)
          ? actionPlan.assignedTo
          : [],
        steps: actionPlan.themes[selectedTheme].actions.map((action) => ({
          title: action.title || "",
          description: action.description || "",
        })),
      };

      console.log("Sending template payload:", templatePayload);

      const response = await fetch("http://localhost:8005/api/saveTemplate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(templatePayload),
      });

      const responseText = await response.text();
      console.log("Raw API response:", responseText);

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (e) {
        console.error("Failed to parse response as JSON:", e);
        throw new Error("Server returned invalid JSON");
      }

      if (!response.ok) {
        throw new Error(
          `HTTP error! status: ${response.status}, message: ${
            result.message || responseText
          }`
        );
      }

      // Show success message with toast
      setMessage("Template saved successfully!");
      toast.success("Template saved successfully!");

      // Call the onTemplateCreated callback with the saved template data
      if (onTemplateCreated) {
        onTemplateCreated(result.data);
      }
    } catch (error) {
      console.error("Error saving template:", error);
      setMessage(`Failed to save template: ${error.message}`);
      toast.error(`Failed to save template: ${error.message}`);
    } finally {
      setSavingPlan(false);
    }
  };

  // Handle plan regeneration
  const handleRegeneratePlan = async () => {
    if (source !== "survey" || !survey) {
      setMessage("Cannot regenerate plan. Select a survey first.");
      toast.warning("Cannot regenerate plan. Select a survey first.");
      return;
    }

    // Clear all current selections and data
    setSelectedOption(null);
    setActionPlan(null);
    setPlanOptions([]); // Clear all plan options/target segments
    setIsNewlyGenerated(false); // Reset the newly generated flag
    setMessage("Regenerating plan..."); // Show regeneration message
    toast.info("Regenerating plan..."); // Show toast

    // Show loader
    setIsLoading(true);

    try {
      // Trigger the generate plan process with a small delay to ensure UI updates
      setTimeout(async () => {
        await handleGeneratePlan();
      }, 100);
    } catch (error) {
      console.error("Error in plan regeneration:", error);
      setMessage("Failed to regenerate plan. Please try again.");
      toast.error("Failed to regenerate plan. Please try again.");
      setIsLoading(false);
    }
  };

  // Handle adding an assignee
  const handleAddAssignee = (email) => {
    if (!actionPlan) return;

    const updatedPlan = { ...actionPlan };

    // Find employee info to create a manager object
    const employee = employees.find((emp) => emp.email === email);
    const managerObj = {
      id: employee?.id || email || "",
      name: employee?.name || (email ? email.split("@")[0] : "Unknown"),
      email: email || "",
    };

    // Check if this manager is already in the list
    const isDuplicate = updatedPlan.assignedTo.some(
      (m) => (typeof m === "object" && m.email === email) || m === email
    );

    // Avoid duplicates
    if (!isDuplicate) {
      updatedPlan.assignedTo = [...updatedPlan.assignedTo, managerObj];
      setActionPlan(updatedPlan);
    }

    setAssigneeInput("");
    setShowAssigneeSuggestions(false);
  };

  // Handle removing an assignee
  const handleRemoveAssignee = (emailOrId) => {
    if (!actionPlan) return;

    const updatedPlan = { ...actionPlan };
    updatedPlan.assignedTo = updatedPlan.assignedTo.filter((manager) => {
      if (typeof manager === "object") {
        // If manager is an object, compare by email or id
        return manager.email !== emailOrId && manager.id !== emailOrId;
      } else {
        // If manager is a string (email), compare directly
        return manager !== emailOrId;
      }
    });

    setActionPlan(updatedPlan);
  };

  // Filter employees based on input for suggestions
  const filteredEmployees = employees.filter((emp) => {
    const searchTerm = assigneeInput.toLowerCase();
    return (
      (emp.name ? emp.name.toLowerCase() : "").includes(searchTerm) ||
      (emp.email ? emp.email.toLowerCase() : "").includes(searchTerm) ||
      (emp.department ? emp.department.toLowerCase() : "").includes(
        searchTerm
      ) ||
      (emp.designation ? emp.designation.toLowerCase() : "").includes(
        searchTerm
      )
    );
  });

  // Check if we're in read-only mode
  const isReadOnly = () => {
    return (
      initialData?.readOnly ||
      (isViewRoute && !isEditMode) ||
      (isNewlyGenerated && !isEditMode)
    );
  };

  // Make sure the newly generated plans always show save buttons, regardless of read-only state
  const shouldShowSaveButtons = () => {
    // Always show save buttons for newly generated plans or when in edit mode
    return !initialData?.readOnly && (isNewlyGenerated || !isReadOnly());
  };

  // Replace handleDragEnd function with dnd-kit version
  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (!over || isReadOnly()) return;

    if (active.id !== over.id) {
      const oldIndex = parseInt(active.id.split("-")[1]);
      const newIndex = parseInt(over.id.split("-")[1]);

      // Create a new action plan with reordered steps
      const updatedPlan = { ...actionPlan };

      // Use arrayMove from dnd-kit to reorder actions
      updatedPlan.themes[selectedTheme].actions = arrayMove(
        updatedPlan.themes[selectedTheme].actions,
        oldIndex,
        newIndex
      );

      setActionPlan(updatedPlan);
    }
  };

  // Create a SortableItem component for drag and drop
  const SortableItem = ({ action, index }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: `step-${index}` });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.8 : 1,
      zIndex: isDragging ? 1000 : 1,
    };

    return (
      <div
        ref={setNodeRef}
        style={style}
        className={`mb-3 ${isDragging ? "dragging" : ""}`}
      >
        <div className="card bg-white border-0 shadow-sm">
          <div className="card-body">
            <div className="d-flex">
              <div
                {...attributes}
                {...listeners}
                className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center me-3"
                style={{
                  width: "32px",
                  height: "32px",
                  flexShrink: 0,
                  cursor: "grab",
                }}
              >
                {index + 1}
              </div>
              <div className="flex-grow-1">
                <div className="d-flex align-items-start justify-content-between">
                  <div className="flex-grow-1">
                    <input
                      type="text"
                      className="form-control mb-2"
                      placeholder="Action step title"
                      value={action.title || ""}
                      onChange={(e) =>
                        handleActionStepChange(index, "title", e.target.value)
                      }
                    />
                    <textarea
                      className="form-control mb-3"
                      rows="2"
                      placeholder="Action step description"
                      value={action.description || ""}
                      onChange={(e) =>
                        handleActionStepChange(
                          index,
                          "description",
                          e.target.value
                        )
                      }
                    />
                  </div>
                  <button
                    className="btn btn-outline-danger btn-sm ms-3"
                    onClick={() => handleDeleteActionStep(index)}
                    title="Delete step"
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Modified renderActionStepsList function - no hooks inside
  function renderActionStepsList() {
    if (isReadOnly()) {
      // If read-only, just render the action steps normally
      return (
        <>
          {actionPlan?.themes[selectedTheme]?.actions.map((action, index) =>
            renderActionStep(action, index)
          )}
        </>
      );
    }

    // Return sortable list - use sensors defined at component level
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={
            actionPlan?.themes[selectedTheme]?.actions.map(
              (_, index) => `step-${index}`
            ) || []
          }
          strategy={verticalListSortingStrategy}
        >
          {actionPlan?.themes[selectedTheme]?.actions.map((action, index) => (
            <SortableItem key={`step-${index}`} action={action} index={index} />
          ))}
        </SortableContext>
      </DndContext>
    );
  }

  // Modify the action step component to use the isReadOnly function
  function renderActionStep(action, index) {
    return (
      <div key={index} className="card bg-white border-0 shadow-sm mb-3">
        <div className="card-body">
          <div className="d-flex">
            <div
              className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center me-3"
              style={{
                width: "32px",
                height: "32px",
                flexShrink: 0,
              }}
            >
              {index + 1}
            </div>
            <div className="flex-grow-1">
              <div className="d-flex align-items-start justify-content-between">
                <div className="flex-grow-1">
                  {isReadOnly() ? (
                    <h5 className="fw-bold fs-5 mb-2">{action.title || ""}</h5>
                  ) : (
                    <input
                      type="text"
                      className="form-control mb-2"
                      placeholder="Action step title"
                      value={action.title || ""}
                      onChange={(e) =>
                        handleActionStepChange(index, "title", e.target.value)
                      }
                    />
                  )}

                  {isReadOnly() ? (
                    <p className="mb-3">{action.description || ""}</p>
                  ) : (
                    <textarea
                      className="form-control mb-3"
                      rows="2"
                      placeholder="Action step description"
                      value={action.description || ""}
                      onChange={(e) =>
                        handleActionStepChange(
                          index,
                          "description",
                          e.target.value
                        )
                      }
                    />
                  )}
                </div>
                {!isReadOnly() && (
                  <button
                    className="btn btn-outline-danger btn-sm ms-3"
                    onClick={() => handleDeleteActionStep(index)}
                    title="Delete step"
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Update the handleViewPlan function to properly handle segments
  const handleViewPlan = (plan) => {
    // Make sure we're using the exact segment string directly from the server data
    console.log("Original plan data for view:", plan);

    // Don't modify or sanitize the segment at all - keep it exactly as returned from server
    const targetSegment = plan.Segment;

    console.log("Using target segment for view:", targetSegment);

    // Format the plan data for passing to the detail view
    const formattedPlan = {
      plan_name: plan.title,
      // Use the exact segment value without any default value that might override it
      targetSegment: targetSegment,
      objective: plan.Objective || "",
      plan_description: plan.Description || "",
      plan_objective: plan.Objective || "",
      assignedTo: Array.isArray(plan.assignedTo)
        ? plan.assignedTo
        : plan.createdBy
        ? [plan.createdBy]
        : [],
      themes: [
        {
          name: "Default Theme", // Use a fixed name for theme
          actions: (plan.steps || []).map((step) => ({
            title: step.title,
            description: step.description,
            status: step.status || "not_started",
          })),
        },
      ],
      readOnly: true,
    };

    // Show toast notification
    toast.info(`Viewing plan: ${plan.title}`);

    // Navigate to a dedicated view page
    navigate(`/action-plans/view/${plan._id}`, {
      state: { planData: formattedPlan },
    });
  };

  const handleBackNavigation = () => {
    if (
      mode === "viewTemplate" ||
      mode === "useTemplateForPlan" ||
      mode === "createTemplate"
    ) {
      // If we're viewing or using a template, navigate back to templates
      navigate("/templates");
    } else {
      // For regular action plans, go back to the action plans list
      navigate("/action-plans");
    }
  };

  // Fix the renderActionControls function
  const renderActionControls = () => {
    // When using a template mode, show regenerate button
    if (mode === "useTemplateForPlan" && onRegenerateTemplate) {
      return (
        <div className="mb-3 d-flex justify-content-end">
          <button
            className="btn btn-outline-primary"
            onClick={async () => {
              // Show loading state
              setIsLoading(true);

              try {
                // Call the regenerate function with original data and template ID
                const originalData = await onRegenerateTemplate(
                  initialData,
                  initialData?._id
                );

                if (originalData) {
                  // Format the restored data properly
                  const formattedPlan = {
                    plan_name:
                      originalData.name || originalData.plan_name || "New Plan",
                    plan_description:
                      originalData.Description ||
                      originalData.plan_description ||
                      "",
                    plan_objective: originalData.Objective || "",
                    assignedTo: originalData.assignedTo || [],
                    targetSegment: originalData.targetSegment || "ALL",
                    SegmentCharacteristics:
                      originalData.SegmentCharacteristics || "",
                    themes: originalData.themes || [
                      {
                        name: "Default Theme",
                        actions: (originalData.steps || []).map((step) => ({
                          title: step.title || "",
                          description: step.description || "",
                          status: "not_started",
                        })),
                      },
                    ],
                  };

                  // Reset the action plan to the original state
                  setActionPlan(formattedPlan);
                  setMessage("Template has been reset to original state");
                  toast.success("Template has been reset to original state");
                }
              } catch (error) {
                console.error("Error resetting template:", error);
                setMessage("Failed to reset template: " + error.message);
                toast.error("Failed to reset template: " + error.message);
              } finally {
                setIsLoading(false);
              }
            }}
          >
            <i className="bi bi-arrow-repeat me-1"></i>
            Reset Template
          </button>
        </div>
      );
    }

    // Remove the regenerate button for survey-based plans since it's now in the left panel
    return null;
  };

  const getPageTitle = () => {
    if (mode === "viewPlan") return "View Action Plan";
    if (mode === "createTemplate") return "Create New Template";
    if (mode === "viewTemplate") return "View & Use Template";
    if (mode === "useTemplateForPlan")
      return "Create Action Plan from Template";
    return "Generate Action Plan";
  };

  const getPageDescription = () => {
    if (mode === "viewPlan") return "Review this action plan.";
    if (mode === "createTemplate")
      return "Define the structure and content for a new reusable template.";
    if (mode === "viewTemplate")
      return "Review this template. You can use it to create a new action plan or save it as a new template.";
    if (mode === "useTemplateForPlan")
      return "Customize the details of this template to create a new action plan.";
    return "Create a data-driven action plan to improve employee engagement.";
  };

  // Filter selection handlers
  const handleFilterChange = async (filterType, value) => {
    let updatedFilter;
    let updatedFilters = {
      locations: locationFilter,
      departments: departmentFilter,
      ages: ageFilter,
      tenures: tenureFilter,
      genders: genderFilter,
    };

    // Make sure we have the latest filter options from our ref
    const currentFilterOptions = filterOptionsRef.current;

    switch (filterType) {
      case "location":
        updatedFilter = locationFilter.includes(value)
          ? locationFilter.filter((item) => item !== value && item !== "All")
          : value === "All"
          ? ["All"]
          : [...locationFilter.filter((item) => item !== "All"), value];
        updatedFilter = updatedFilter.length === 0 ? ["All"] : updatedFilter;
        setLocationFilter(updatedFilter);
        updatedFilters.locations = updatedFilter;
        break;

      case "department":
        updatedFilter = departmentFilter.includes(value)
          ? departmentFilter.filter((item) => item !== value && item !== "All")
          : value === "All"
          ? ["All"]
          : [...departmentFilter.filter((item) => item !== "All"), value];
        updatedFilter = updatedFilter.length === 0 ? ["All"] : updatedFilter;
        setDepartmentFilter(updatedFilter);
        updatedFilters.departments = updatedFilter;
        break;

      case "tenure":
        updatedFilter = tenureFilter.includes(value)
          ? tenureFilter.filter((item) => item !== value && item !== "All")
          : value === "All"
          ? ["All"]
          : [...tenureFilter.filter((item) => item !== "All"), value];
        updatedFilter = updatedFilter.length === 0 ? ["All"] : updatedFilter;
        setTenureFilter(updatedFilter);
        updatedFilters.tenures = updatedFilter;
        break;

      case "age":
        updatedFilter = ageFilter.includes(value)
          ? ageFilter.filter((item) => item !== value && item !== "All")
          : value === "All"
          ? ["All"]
          : [...ageFilter.filter((item) => item !== "All"), value];
        updatedFilter = updatedFilter.length === 0 ? ["All"] : updatedFilter;
        setAgeFilter(updatedFilter);
        updatedFilters.ages = updatedFilter;
        break;

      case "gender":
        updatedFilter = genderFilter.includes(value)
          ? genderFilter.filter((item) => item !== value && item !== "All")
          : value === "All"
          ? ["All"]
          : [...genderFilter.filter((item) => item !== "All"), value];
        updatedFilter = updatedFilter.length === 0 ? ["All"] : updatedFilter;
        setGenderFilter(updatedFilter);
        updatedFilters.genders = updatedFilter;
        break;

      default:
        break;
    }

    // Update the action plan segmentFilters with the current filter values
    if (actionPlan) {
      setActionPlan({
        ...actionPlan,
        segmentFilters: {
          locations: updatedFilters.locations,
          departments: updatedFilters.departments,
          tenures: updatedFilters.tenures,
          ages: updatedFilters.ages,
          genders: updatedFilters.genders,
        },
      });
    }

    // After updating any filter, fetch filtered managers
    try {
      await fetchManagersByFilters(updatedFilters);
    } catch (error) {
      console.error("Error fetching managers after filter change:", error);
      toast.error("Failed to update managers list");
    }
  };

  // Hook to handle clicks outside of the filter dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (locationRef.current && !locationRef.current.contains(event.target)) {
        setShowLocationDropdown(false);
      }
      if (
        departmentRef.current &&
        !departmentRef.current.contains(event.target)
      ) {
        setShowDepartmentDropdown(false);
      }
      if (tenureRef.current && !tenureRef.current.contains(event.target)) {
        setShowTenureDropdown(false);
      }
      if (ageRef.current && !ageRef.current.contains(event.target)) {
        setShowAgeDropdown(false);
      }
      if (genderRef.current && !genderRef.current.contains(event.target)) {
        setShowGenderDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Custom Multi-select Component
  const MultiSelectDropdown = ({
    label,
    options,
    selectedValues,
    onValueChange,
    showDropdown,
    toggleDropdown,
    reference,
    readOnly = false,
  }) => (
    <div
      className="multi-select-dropdown"
      ref={reference}
      style={{ position: "relative" }}
    >
      <label className="form-label">{label}</label>
      {readOnly ? (
        // Read-only mode - shows selected values but with similar visual appearance to edit mode
        <div
          className="dropdown-toggle form-control d-flex align-items-center flex-wrap bg-light"
          style={{
            cursor: "default",
            minHeight: "38px",
            pointerEvents: "none",
          }}
        >
          {selectedValues.length === 0 || selectedValues.includes("All") ? (
            <span className="text-muted">All</span>
          ) : (
            selectedValues.map((value) => (
              <span
                key={value}
                className="badge bg-light text-dark me-1 mb-1 d-flex align-items-center"
              >
                {value}
              </span>
            ))
          )}
        </div>
      ) : (
        // Edit mode - shows interactive dropdown
        <>
          <div
            className="dropdown-toggle form-control d-flex align-items-center flex-wrap"
            onClick={toggleDropdown}
            style={{ cursor: "pointer", minHeight: "38px" }}
          >
            {selectedValues.length === 0 ||
            selectedValues.includes("All") ||
            selectedValues[0] === "" ? (
              <span className="text-muted">All</span>
            ) : (
              selectedValues.map((value) => (
                <span
                  key={value}
                  className="badge bg-light text-dark me-1 mb-1 d-flex align-items-center"
                >
                  {value}
                  <button
                    type="button"
                    className="btn-close ms-1"
                    aria-label="Remove"
                    onClick={(e) => {
                      e.stopPropagation();
                      onValueChange(value);
                    }}
                    style={{ fontSize: "0.5rem" }}
                  ></button>
                </span>
              ))
            )}
          </div>
          {showDropdown && (
            <div
              className="dropdown-menu shadow-sm"
              style={{
                display: "block",
                position: "absolute",
                zIndex: 9999,
                maxHeight: "250px",
                overflowY: "auto",
                width: "100%",
                marginTop: "0",
                left: 0,
                right: 0,
              }}
            >
              {options.map((option) => (
                <div
                  key={option}
                  className="dropdown-item d-flex align-items-center"
                >
                  <input
                    type="checkbox"
                    className="form-check-input me-2"
                    id={`${label}-${option}`}
                    checked={selectedValues.includes(option)}
                    onChange={() => onValueChange(option)}
                  />
                  <label
                    className="form-check-label"
                    htmlFor={`${label}-${option}`}
                  >
                    {option}
                  </label>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );

  // Initialize filter options with default values
  const [filterOptions, setFilterOptions] = useState({
    locations: ["All"],
    departments: ["All"],
    tenures: ["All"],
    ages: ["All"],
    genders: ["All", "Male", "Female", "Other"],
  });

  // Add a ref to hold the current filter options for immediate access
  const filterOptionsRef = useRef({
    locations: ["All"],
    departments: ["All"],
    tenures: ["All"],
    ages: ["All"],
    genders: ["All", "Male", "Female", "Other"],
  });

  // Add new loading states
  const [filterOptionsLoading, setFilterOptionsLoading] = useState({
    locations: false,
    departments: false,
    tenures: false,
    ages: false,
    genders: false,
  });

  // Keep filterOptionsRef in sync with filterOptions state
  useEffect(() => {
    // When filterOptions state changes, update the ref
    filterOptionsRef.current = filterOptions;
    console.log(
      "Filter options state changed, updated ref:",
      filterOptionsRef.current
    );
  }, [filterOptions]);

  // Add useEffect to fetch initial filter options
  // Initialize filter options once on component mount
  useEffect(() => {
    const initializeFilterOptions = async () => {
      setFilterOptionsLoading({
        locations: true,
        departments: true,
        tenures: true,
        ages: true,
        genders: true,
      });

      try {
        // Set default minimal filter options
        // Survey-specific ones will be loaded when Generate Plan is clicked
        const defaultOptions = {
          locations: ["All"],
          departments: ["All"],
          ages: ["All"],
          tenures: ["All"],
          genders: ["All", "Male", "Female", "Other"],
        };

        // Update both state and ref with the default options
        setFilterOptions(defaultOptions);
        filterOptionsRef.current = defaultOptions;

        console.log("Initialized default filter options:", defaultOptions);
      } catch (error) {
        console.error("Error initializing filter options:", error);
        // If there's an error, still ensure we have some basic filter options
        const fallbackOptions = {
          locations: ["All"],
          departments: ["All"],
          ages: ["All"],
          tenures: ["All"],
          genders: ["All", "Male", "Female", "Other"],
        };
        setFilterOptions(fallbackOptions);
        filterOptionsRef.current = fallbackOptions;
      } finally {
        setFilterOptionsLoading({
          locations: false,
          departments: false,
          tenures: false,
          ages: false,
          genders: false,
        });
      }
    };

    initializeFilterOptions();
  }, []); // Empty dependency array means this runs once on component mount

  const fetchManagersByFilters = async (filters) => {
    try {
      setIsLoading(true);
      const response = await fetch(
        "http://localhost:8005/api/managers-by-filters",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            // Include survey ID - use "all" if all surveys selected
            surveyId: survey || "all",

            // Include date filters
            dateFilters: {
              ...(startDate && { startDate }),
              ...(endDate && { endDate }),
            },

            locations: filters.locations.includes("All")
              ? []
              : filters.locations,
            departments: filters.departments.includes("All")
              ? []
              : filters.departments,
            ages: filters.ages.includes("All") ? [] : filters.ages,
            tenures: filters.tenures.includes("All") ? [] : filters.tenures,
            genders: filters.genders.includes("All") ? [] : filters.genders,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (data.success && Array.isArray(data.data)) {
        // Now data.data contains objects with id, name, email
        console.log("Received manager data:", data.data);

        if (actionPlan) {
          setActionPlan((prev) => ({
            ...prev,
            assignedTo: data.data, // Store the full manager objects
          }));
        }
      }

      return data.data;
    } catch (error) {
      console.error("Error fetching managers:", error);
      toast.error("Failed to update managers list");
      return [];
    } finally {
      setIsLoading(false);
    }
  };

  // New state and effect hook to store employee names mapped to their emails
  const [employeeNames, setEmployeeNames] = useState({});
  const [employeesLoaded, setEmployeesLoaded] = useState(false);

  // Load employee names when component mounts
  // useEffect(() => {
  //   const loadEmployeeNames = async () => {
  //     try {
  //       const response = await fetch("http://localhost:8005/api/employees");
  //       const data = await response.json();

  //       // Create a map of email to full name
  //       const namesMap = data.reduce((acc, emp) => {
  //         acc[emp.email] = `${emp.firstName} ${emp.lastName}`;
  //         return acc;
  //       }, {});

  //       setEmployeeNames(namesMap);
  //       setEmployeesLoaded(true);
  //     } catch (error) {
  //       console.error("Error loading employee names:", error);
  //     }
  //   };

  //   loadEmployeeNames();
  // }, []);

  // Function to get employee name from the cache
  const getEmployeeNameFromCache = (email) => {
    return employeeNames[email] || email;
  };

  // Add useEffect to ensure filter options are always available when editing
  useEffect(() => {
    if (isEditMode && actionPlan) {
      console.log(
        "Edit mode activated, ensuring complete filter options are available"
      );

      // Get current filter options
      const currentOptions = filterOptionsRef.current;

      // Check if we need to load comprehensive options
      if (
        !currentOptions ||
        Object.values(currentOptions).some((arr) => arr.length <= 1) ||
        currentOptions.locations.length <= 1
      ) {
        console.log("Filter options missing or incomplete, loading from cache");

        // Initialize with minimal options (just "All")
        const newOptions = {
          locations: ["All"],
          departments: ["All"],
          ages: ["All"],
          tenures: ["All"],
          genders: ["All"],
        };

        // First try to get filter options from the cache if available
        try {
          // Check for any cached plans that might have filter options
          const cacheKeys = Object.keys(sessionStorage).filter((key) =>
            key.startsWith("actionPlan-")
          );

          if (cacheKeys.length > 0) {
            console.log("Found cached plans, checking for filter options");

            // Check each cache entry for filter options
            for (const key of cacheKeys) {
              try {
                const cachedData = JSON.parse(sessionStorage.getItem(key));

                if (cachedData && cachedData.filters) {
                  console.log(
                    "Found filter options in cache:",
                    cachedData.filters
                  );

                  // Use only cache values, no default values
                  if (
                    cachedData.filters.locations &&
                    cachedData.filters.locations.length > 0
                  ) {
                    newOptions.locations = [
                      "All",
                      ...Array.from(new Set(cachedData.filters.locations)),
                    ];
                  }

                  if (
                    cachedData.filters.departments &&
                    cachedData.filters.departments.length > 0
                  ) {
                    newOptions.departments = [
                      "All",
                      ...Array.from(new Set(cachedData.filters.departments)),
                    ];
                  }

                  if (
                    cachedData.filters.ages &&
                    cachedData.filters.ages.length > 0
                  ) {
                    newOptions.ages = [
                      "All",
                      ...Array.from(new Set(cachedData.filters.ages)),
                    ];
                  }

                  if (
                    cachedData.filters.tenures &&
                    cachedData.filters.tenures.length > 0
                  ) {
                    newOptions.tenures = [
                      "All",
                      ...Array.from(new Set(cachedData.filters.tenures)),
                    ];
                  }

                  if (
                    cachedData.filters.genders &&
                    cachedData.filters.genders.length > 0
                  ) {
                    newOptions.genders = [
                      "All",
                      ...Array.from(new Set(cachedData.filters.genders)),
                    ];
                  }

                  // We can break after finding valid filter options
                  break;
                }
              } catch (e) {
                console.error("Error parsing cached plan:", e);
                // Continue to the next cache entry
              }
            }
          }
        } catch (e) {
          console.error("Error accessing cache:", e);
          // Continue with only "All" options
        }

        // Additionally add any segment-specific values from the current plan
        if (actionPlan.segmentFilters) {
          if (actionPlan.segmentFilters.locations) {
            actionPlan.segmentFilters.locations.forEach((loc) => {
              if (loc !== "All" && !newOptions.locations.includes(loc)) {
                newOptions.locations.push(loc);
              }
            });
          }

          if (actionPlan.segmentFilters.departments) {
            actionPlan.segmentFilters.departments.forEach((dept) => {
              if (dept !== "All" && !newOptions.departments.includes(dept)) {
                newOptions.departments.push(dept);
              }
            });
          }

          if (actionPlan.segmentFilters.ages) {
            actionPlan.segmentFilters.ages.forEach((age) => {
              if (age !== "All" && !newOptions.ages.includes(age)) {
                newOptions.ages.push(age);
              }
            });
          }

          if (actionPlan.segmentFilters.tenures) {
            actionPlan.segmentFilters.tenures.forEach((tenure) => {
              if (tenure !== "All" && !newOptions.tenures.includes(tenure)) {
                newOptions.tenures.push(tenure);
              }
            });
          }

          if (actionPlan.segmentFilters.genders) {
            actionPlan.segmentFilters.genders.forEach((gender) => {
              if (gender !== "All" && !newOptions.genders.includes(gender)) {
                newOptions.genders.push(gender);
              }
            });
          }
        }

        console.log("Setting filter options for dropdowns:", newOptions);
        setFilterOptions(newOptions);
        filterOptionsRef.current = newOptions;
      }
    }
  }, [isEditMode, actionPlan]);

  return (
    <div className="container-fluid bg-light py-4">
      {/* Add Toast Container */}
      <ToastContainer />

      {/* View Mode Special Layout with centered heading */}
      {(mode === "viewPlan" || isViewRoute) && actionPlan ? (
        <div className="row">
          <div className="col-12 text-center my-4">
            <h2 className="display-6 fw-bold mb-3">{getPageTitle()}</h2>
            <p
              className="h5 fw-light text-secondary"
              style={{
                letterSpacing: "0.5px",
                maxWidth: "600px",
                margin: "0 auto",
              }}
            >
              {getPageDescription()}
            </p>
          </div>
          <div className="col-12">
            <div className="card border-0 shadow-sm">
              <div className="card-body p-4">
                {/* Plan Title */}
                <h2 className="mb-3">{actionPlan.plan_name}</h2>

                {/* Then show Description if it exists */}
                {actionPlan.plan_description && (
                  <div className="mb-4">
                    <strong>Description:</strong> {actionPlan.plan_description}
                  </div>
                )}

                {/* Show Target Segment with filters directly underneath */}
                <div className="mb-2">
                  <strong>Objective:</strong> {actionPlan.objective || ""}
                </div>

                <div className="mb-2">
                  <strong>Target Segment:</strong> {actionPlan.targetSegment}
                </div>

                {/* Segment filters section right below target segment */}
                <div className="ps-3 mt-2 mb-4">
                  {actionPlan.segmentFilters &&
                  Object.keys(actionPlan.segmentFilters).length > 0 ? (
                    <>
                      {actionPlan.segmentFilters.locations &&
                        actionPlan.segmentFilters.locations.length > 0 && (
                          <div className="mb-1">
                            <span className="text-muted">Location:</span>{" "}
                            {actionPlan.segmentFilters.locations.includes("All")
                              ? "All"
                              : actionPlan.segmentFilters.locations.join(", ")}
                          </div>
                        )}

                      {actionPlan.segmentFilters.departments &&
                        actionPlan.segmentFilters.departments.length > 0 && (
                          <div className="mb-1">
                            <span className="text-muted">Department:</span>{" "}
                            {actionPlan.segmentFilters.departments.includes(
                              "All"
                            )
                              ? "All"
                              : actionPlan.segmentFilters.departments.join(
                                  ", "
                                )}
                          </div>
                        )}

                      {actionPlan.segmentFilters.tenures &&
                        actionPlan.segmentFilters.tenures.length > 0 && (
                          <div className="mb-1">
                            <span className="text-muted">Tenure:</span>{" "}
                            {actionPlan.segmentFilters.tenures.includes("All")
                              ? "All"
                              : actionPlan.segmentFilters.tenures.join(", ")}
                          </div>
                        )}

                      {actionPlan.segmentFilters.ages &&
                        actionPlan.segmentFilters.ages.length > 0 && (
                          <div className="mb-1">
                            <span className="text-muted">Age:</span>{" "}
                            {actionPlan.segmentFilters.ages.includes("All")
                              ? "All"
                              : actionPlan.segmentFilters.ages.join(", ")}
                          </div>
                        )}

                      {actionPlan.segmentFilters.genders &&
                        actionPlan.segmentFilters.genders.length > 0 && (
                          <div className="mb-1">
                            <span className="text-muted">Gender:</span>{" "}
                            {actionPlan.segmentFilters.genders.includes("All")
                              ? "All"
                              : actionPlan.segmentFilters.genders.join(", ")}
                          </div>
                        )}
                    </>
                  ) : (
                    <div className="text-muted">
                      No specific filters applied
                    </div>
                  )}
                </div>

                {/* Action Steps section with heading */}
                <div className="mb-4">
                  <h3 className="h6 fw-bold mb-3">Action Steps</h3>

                  {actionPlan.themes &&
                    actionPlan.themes[selectedTheme]?.actions?.map(
                      (action, index) => (
                        <div key={index} className="mb-4">
                          <div className="d-flex">
                            <div
                              className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center me-3 flex-shrink-0"
                              style={{ width: "32px", height: "32px" }}
                            >
                              {index + 1}
                            </div>
                            <div>
                              <h5 className="fw-bold mb-2">
                                {action.title || ""}
                              </h5>
                              <p className="mb-0">{action.description || ""}</p>
                            </div>
                          </div>
                        </div>
                      )
                    )}
                </div>

                {/* Assigned To section */}
                <div>
                  <h3 className="h6 fw-bold mb-3">Assigned To</h3>
                  {actionPlan.assignedTo && actionPlan.assignedTo.length > 0 ? (
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      {actionPlan.assignedTo.map((manager, idx) => (
                        <span
                          key={idx}
                          className="badge bg-light text-dark p-2"
                        >
                          {/* Display manager name from the object */}
                          {typeof manager === "object" && manager.name
                            ? manager.name
                            : typeof manager === "string"
                            ? employeeNames[manager] || manager.split("@")[0]
                            : "Unknown"}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted">No team members assigned yet</p>
                  )}
                </div>

                {/* Back button */}
                <div className="d-flex justify-content-end mt-4">
                  <button
                    type="button"
                    className="btn btn-outline-primary"
                    onClick={handleBackNavigation}
                  >
                    Back to Action Plans
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Regular layout for other modes with centered heading */
        <div className="row">
          {/* Centered page title and description for all modes */}
          <div className="col-12 text-center my-4">
            <h2 className="display-6 fw-bold mb-3">{getPageTitle()}</h2>
            <p
              className="h5 fw-light text-secondary"
              style={{
                letterSpacing: "0.5px",
                maxWidth: "600px",
                margin: "0 auto",
              }}
            >
              {getPageDescription()}
            </p>
          </div>

          {/* Display saved action plans only when in generate mode, no plan selected yet, and not on create route */}
          {savedActionPlans.length > 0 &&
          mode === "generate" &&
          !selectedOption &&
          !actionPlan &&
          !createPlanClicked &&
          !isCreateRoute ? (
            <div className="col-12 mb-4">
              <div className="card border-0 shadow-sm">
                <div className="card-body p-4">
                  <h2 className="card-title mb-4">Your Saved Action Plans</h2>
                  {savedPlansLoading ? (
                    <div className="d-flex justify-content-center">
                      <div
                        className="spinner-border text-primary"
                        role="status"
                      >
                        <span className="visually-hidden">Loading...</span>
                      </div>
                    </div>
                  ) : savedPlansError ? (
                    <div className="alert alert-danger" role="alert">
                      {savedPlansError}
                    </div>
                  ) : (
                    <div className="row g-4">
                      {savedActionPlans.map((plan) => (
                        <div key={plan._id} className="col-md-4">
                          <div className="card h-100">
                            <div className="card-body">
                              <h5 className="card-title">{plan.title}</h5>
                              <p className="card-text text-truncate">
                                {plan.Description || "No description"}
                              </p>
                              <div className="d-flex">
                                <div className="d-flex">
                                  <button
                                    className="btn btn-outline-primary btn-sm"
                                    onClick={() => handleViewPlan(plan)}
                                  >
                                    View
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
          {/* Main content with left-right columns */}
          {(mode === "generate" || mode === "useTemplateForPlan") && (
            <div className="row">
              {/* Left column */}
              <div className="col-md-6 mb-4">
                <div className="card mb-4 border-0 shadow-sm">
                  <div className="card-body p-4">
                    {/* <h2 className="card-title">Plan Source</h2>
                    <p className="text-secondary mb-4">
                      Choose how you want to generate your plan
                    </p> */}
                    {/* Plan source buttons */}
                    {/* <div className="btn-group w-100 mb-4">
                      <button
                        type="button"
                        className={`btn ${
                          source === "survey" && mode !== "useTemplateForPlan"
                            ? "btn-primary text-white"
                            : "btn-outline-secondary"
                        }`}
                        onClick={() => setSource("survey")}
                        disabled={
                          mode === "useTemplateForPlan" ||
                          mode === "viewTemplate" ||
                          mode === "createTemplate"
                        }
                      >
                        From Survey
                      </button>
                      <button
                        type="button"
                        className={`btn ${
                          source === "template" || mode === "useTemplateForPlan"
                            ? "btn-primary text-white"
                            : "btn-outline-secondary"
                        }`}
                        onClick={() => setSource("template")}
                        disabled={
                          mode === "useTemplateForPlan" ||
                          mode === "viewTemplate" ||
                          mode === "createTemplate"
                        }
                      >
                        From Template
                      </button>
                    </div> */}
                    {/* Survey selection */}
                    {source === "survey" && mode !== "useTemplateForPlan" && (
                      <div className="mb-3">
                        <label className="form-label">Select Survey</label>
                        {surveysLoading ? (
                          <div
                            className="spinner-border text-primary"
                            role="status"
                          >
                            <span className="visually-hidden">Loading...</span>
                          </div>
                        ) : surveysError ? (
                          <div className="alert alert-danger" role="alert">
                            {surveysError}
                          </div>
                        ) : (
                          <>
                            <select
                              className="form-select mb-3"
                              value={survey}
                              onChange={(e) => {
                                // Reset filters when survey changes
                                setLocationFilter(["All"]);
                                setDepartmentFilter(["All"]);
                                setTenureFilter(["All"]);
                                setAgeFilter(["All"]);
                                setGenderFilter(["All"]);

                                // If changing survey after a plan was generated, reset all plan data
                                if (planOptions.length > 0 || actionPlan) {
                                  setSelectedOption(null);
                                  setActionPlan(null);
                                  setPlanOptions([]);
                                  setIsNewlyGenerated(false);
                                  setMessage(
                                    "Survey changed. Please generate a new action plan."
                                  );
                                }

                                // Always set the survey
                                setSurvey(e.target.value);
                              }}
                              disabled={
                                mode === "useTemplateForPlan" ||
                                mode === "viewTemplate" ||
                                mode === "createTemplate"
                              }
                            >
                              <option value="all">All Surveys</option>
                              {surveys.map((surveyOption) => (
                                <option
                                  key={surveyOption.survey_id}
                                  value={surveyOption.survey_id}
                                >
                                  {surveyOption.survey_name}
                                </option>
                              ))}
                            </select>
                            {/* Date Range Filter */}
                            <div className="row g-3 mb-3">
                              <div className="col-md-6">
                                <label className="form-label">Start Date</label>
                                <input
                                  type="date"
                                  className="form-control"
                                  value={startDate}
                                  onChange={(e) => {
                                    setStartDate(e.target.value);
                                    // Reset filters when date changes
                                    setLocationFilter(["All"]);
                                    setDepartmentFilter(["All"]);
                                    setTenureFilter(["All"]);
                                    setAgeFilter(["All"]);
                                    setGenderFilter(["All"]);

                                    // Reset plan if dates change
                                    if (planOptions.length > 0 || actionPlan) {
                                      setSelectedOption(null);
                                      setActionPlan(null);
                                      setPlanOptions([]);
                                      setIsNewlyGenerated(false);
                                      setMessage(
                                        "Date changed. Please generate a new action plan."
                                      );
                                    }
                                  }}
                                  max={today} // Can't select future dates
                                  min={oneYearAgo} // Can't select dates more than 1 year ago
                                  disabled={isLoading}
                                />
                              </div>
                              <div className="col-md-6">
                                <label className="form-label">End Date</label>
                                <input
                                  type="date"
                                  className="form-control"
                                  value={endDate}
                                  onChange={(e) => {
                                    setEndDate(e.target.value);
                                    // Reset filters when date changes
                                    setLocationFilter(["All"]);
                                    setDepartmentFilter(["All"]);
                                    setTenureFilter(["All"]);
                                    setAgeFilter(["All"]);
                                    setGenderFilter(["All"]);

                                    // Reset plan if dates change
                                    if (planOptions.length > 0 || actionPlan) {
                                      setSelectedOption(null);
                                      setActionPlan(null);
                                      setPlanOptions([]);
                                      setIsNewlyGenerated(false);
                                      setMessage(
                                        "Date changed. Please generate a new action plan."
                                      );
                                    }
                                  }}
                                  min={startDate} // Can't select date before start date
                                  max={today} // Can't select future dates
                                  disabled={isLoading}
                                />
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="card border-0 shadow-sm">
                  <div className="card-body p-4">
                    {/* Only show Target Segments heading after plan options are available */}
                    {planOptions.length > 0 ? (
                      <>
                        <h2 className="card-title">Action Plans</h2>
                        <p className="text-secondary mb-4">
                          Choose plan for specific employee segments
                        </p>
                        <div className="target-segments-container">
                          {planOptions.map((plan, idx) => (
                            <div
                              key={idx}
                              className={`target-segment-card ${
                                selectedOption === plan ? "active" : ""
                              }`}
                              onClick={() => handleSelectOption(idx)}
                            >
                              <h5 className="mb-2">{plan.planTitle}</h5>
                              <div className="d-flex gap-2 align-items-center">
                                {/* <small className="text-muted">
                                  {plan.targetSegment}
                                </small> */}
                                <small className="text-muted">
                                  {plan.segment_tags}
                                </small>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : source === "survey" && survey ? (
                      <>
                        <h2 className="card-title">Generate Plan</h2>
                        <p className="text-secondary mb-4">
                          Create an action plan based on your survey data
                        </p>
                        <button
                          className="btn btn-primary w-100 py-2"
                          onClick={handleGeneratePlan}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <span>
                              <i className="bi bi-hourglass me-2"></i>{" "}
                              Generating...
                            </span>
                          ) : (
                            <span>
                              <i className="bi bi-file-earmark me-2"></i>{" "}
                              Generate Action Plan
                            </span>
                          )}
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
                {message && (
                  <div
                    className={`mt-3 alert ${
                      message.includes("Please select")
                        ? "alert-warning"
                        : message.includes("successfully")
                        ? "alert-success"
                        : "alert-danger"
                    }`}
                  >
                    {message}
                  </div>
                )}
              </div>
              {/* Right column - updated to match the screenshot */}
              <div className="col-md-6 mb-4">
                <div className="card border-0 shadow-sm h-100">
                  <div className="card-body p-4">
                    {selectedOption || actionPlan ? (
                      <div>
                        {/* Display regenerate/reset button when appropriate */}
                        {renderActionControls()}
                        {/* Display the selected plan */}
                        <div className="mb-4">
                          {/* 1. Plan Title and Edit Button at the top */}
                          <div className="d-flex justify-content-between align-items-start mb-3">
                            {isReadOnly() ? (
                              // Read-only mode for plan name with edit button
                              <div className="d-flex align-items-center">
                                <h2 className="card-title h4 fw-bold mb-0 me-2">
                                  {actionPlan?.plan_name
                                    ? actionPlan.plan_name
                                    : selectedOption?.planTitle}
                                </h2>
                                {/* Always show edit button for generated plans or view mode (unless truly readOnly) */}
                                {!initialData?.readOnly && (
                                  <button
                                    className="btn btn-sm btn-outline-primary"
                                    onClick={() => setIsEditMode(!isEditMode)}
                                    title={
                                      isEditMode ? "View Mode" : "Edit Mode"
                                    }
                                    style={{
                                      position: "relative",
                                      top: "-5px",
                                    }}
                                  >
                                    <i
                                      className={`bi ${
                                        isEditMode ? "bi-x" : "bi-pencil"
                                      }`}
                                    ></i>
                                  </button>
                                )}
                              </div>
                            ) : (
                              // Editable mode for plan name with view button
                              <div className="d-flex align-items-center w-100">
                                <input
                                  type="text"
                                  className="form-control form-control-lg fw-bold mb-0 me-2"
                                  placeholder="Plan Name"
                                  value={
                                    actionPlan?.plan_name
                                      ? actionPlan.plan_name
                                      : selectedOption?.planTitle || ""
                                  }
                                  onChange={(e) => {
                                    if (actionPlan) {
                                      setActionPlan({
                                        ...actionPlan,
                                        plan_name: e.target.value,
                                      });
                                    }
                                  }}
                                />
                                {/* Add toggle button to switch back to read mode - icon only */}
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => setIsEditMode(false)}
                                  title="View Mode"
                                  style={{ position: "relative", top: "-5px" }}
                                >
                                  <i className="bi bi-x"></i>
                                </button>
                              </div>
                            )}
                          </div>

                          {/* 2. Description section */}
                          <div className="mb-3">
                            {isReadOnly() ? (
                              <p className="text-muted mb-2">
                                <strong>Description:</strong>{" "}
                                {actionPlan?.plan_description ||
                                  selectedOption?.description ||
                                  "No description provided"}
                              </p>
                            ) : (
                              // Editable mode for description
                              <div className="mb-3">
                                <label className="form-label fw-medium">
                                  Description
                                </label>
                                <textarea
                                  className="form-control"
                                  rows="3"
                                  placeholder="Plan description"
                                  value={
                                    actionPlan?.plan_description ||
                                    selectedOption?.description ||
                                    ""
                                  }
                                  onChange={(e) => {
                                    if (actionPlan) {
                                      setActionPlan({
                                        ...actionPlan,
                                        plan_description: e.target.value,
                                      });
                                    }
                                  }}
                                />
                              </div>
                            )}
                          </div>

                          {/* 3. Objective section */}
                          <div className="mb-3">
                            {isReadOnly() ? (
                              <p className="text-muted mb-2">
                                <strong>Objective:</strong>{" "}
                                {actionPlan?.plan_objective ||
                                  selectedOption?.objective ||
                                  selectedOption?.Objective ||
                                  "No objective provided"}
                              </p>
                            ) : (
                              // Editable mode for objective
                              <div className="mb-3">
                                <label className="form-label fw-medium">
                                  Objective
                                </label>
                                <textarea
                                  className="form-control"
                                  rows="3"
                                  placeholder="Plan objective"
                                  value={
                                    actionPlan?.plan_objective ||
                                    selectedOption?.objective ||
                                    ""
                                  }
                                  onChange={(e) => {
                                    if (actionPlan) {
                                      setActionPlan({
                                        ...actionPlan,
                                        plan_objective: e.target.value,
                                      });
                                    }
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Target Segment and Filters Section */}
                        <div className="mb-4">
                          {/* Use consistent checkbox-style display in both read and edit modes */}
                          <label className="form-label fw-medium">
                            Target Segment
                          </label>
                          <div className="row g-3">
                            <div className="col-md-6 mb-3">
                              <MultiSelectDropdown
                                label="Location"
                                options={filterOptionsRef.current.locations}
                                selectedValues={locationFilter}
                                onValueChange={(value) =>
                                  isReadOnly()
                                    ? null
                                    : handleFilterChange("location", value)
                                }
                                showDropdown={
                                  !isReadOnly() && showLocationDropdown
                                }
                                toggleDropdown={() =>
                                  isReadOnly()
                                    ? null
                                    : setShowLocationDropdown(
                                        !showLocationDropdown
                                      )
                                }
                                reference={locationRef}
                                readOnly={isReadOnly()}
                              />
                            </div>
                            <div className="col-md-6 mb-3">
                              <MultiSelectDropdown
                                label="Department"
                                options={filterOptionsRef.current.departments}
                                selectedValues={departmentFilter}
                                onValueChange={(value) =>
                                  isReadOnly()
                                    ? null
                                    : handleFilterChange("department", value)
                                }
                                showDropdown={
                                  !isReadOnly() && showDepartmentDropdown
                                }
                                toggleDropdown={() =>
                                  isReadOnly()
                                    ? null
                                    : setShowDepartmentDropdown(
                                        !showDepartmentDropdown
                                      )
                                }
                                reference={departmentRef}
                                readOnly={isReadOnly()}
                              />
                            </div>
                            <div className="col-md-6 mb-3">
                              <MultiSelectDropdown
                                label="Tenure"
                                options={filterOptionsRef.current.tenures}
                                selectedValues={tenureFilter}
                                onValueChange={(value) =>
                                  isReadOnly()
                                    ? null
                                    : handleFilterChange("tenure", value)
                                }
                                showDropdown={
                                  !isReadOnly() && showTenureDropdown
                                }
                                toggleDropdown={() =>
                                  isReadOnly()
                                    ? null
                                    : setShowTenureDropdown(!showTenureDropdown)
                                }
                                reference={tenureRef}
                                readOnly={isReadOnly()}
                              />
                            </div>
                            <div className="col-md-6 mb-3">
                              <MultiSelectDropdown
                                label="Age"
                                options={filterOptionsRef.current.ages}
                                selectedValues={ageFilter}
                                onValueChange={(value) =>
                                  isReadOnly()
                                    ? null
                                    : handleFilterChange("age", value)
                                }
                                showDropdown={!isReadOnly() && showAgeDropdown}
                                toggleDropdown={() =>
                                  isReadOnly()
                                    ? null
                                    : setShowAgeDropdown(!showAgeDropdown)
                                }
                                reference={ageRef}
                                readOnly={isReadOnly()}
                              />
                            </div>
                            <div className="col-md-6 mb-3">
                              <MultiSelectDropdown
                                label="Gender"
                                options={filterOptionsRef.current.genders}
                                selectedValues={genderFilter}
                                onValueChange={(value) =>
                                  isReadOnly()
                                    ? null
                                    : handleFilterChange("gender", value)
                                }
                                showDropdown={
                                  !isReadOnly() && showGenderDropdown
                                }
                                toggleDropdown={() =>
                                  isReadOnly()
                                    ? null
                                    : setShowGenderDropdown(!showGenderDropdown)
                                }
                                reference={genderRef}
                                readOnly={isReadOnly()}
                              />
                            </div>
                          </div>
                        </div>

                        {/* 4. Action Steps section */}
                        <div className="mb-4">
                          <div className="d-flex justify-content-between align-items-center mb-3">
                            <h3 className="h5 fw-bold mb-0 action-steps-heading">
                              Action Steps
                            </h3>
                            {!isReadOnly() && (
                              <div>
                                <small className="text-muted me-3">
                                  <i className="bi bi-arrows-move me-1"></i>
                                  Drag to reorder
                                </small>
                              </div>
                            )}
                          </div>

                          {actionPlan &&
                            actionPlan.themes &&
                            actionPlan.themes[selectedTheme]?.actions &&
                            (isReadOnly() ? (
                              // Simple non-draggable list in read-only mode
                              <>
                                {actionPlan.themes[selectedTheme].actions.map(
                                  (action, index) =>
                                    renderActionStep(action, index)
                                )}
                              </>
                            ) : (
                              // Sortable list using dnd-kit
                              renderActionStepsList()
                            ))}

                          {/* Only show Add Step button if in edit mode */}
                          {actionPlan && !isReadOnly() && (
                            <button
                              type="button"
                              className="btn btn-light border w-100 py-2 mb-4"
                              onClick={handleAddActionStep}
                            >
                              <i className="bi bi-plus-circle me-2"></i>
                              Add Step
                            </button>
                          )}
                        </div>

                        {/* 5. Assigned To section */}
                        <div className="mb-4">
                          <h3 className="h6 fw-bold mb-3">Assigned To</h3>
                          {isReadOnly() ? (
                            // Read-only view of assigned users
                            <div>
                              {actionPlan?.assignedTo &&
                              actionPlan.assignedTo.length > 0 ? (
                                <div className="d-flex flex-wrap gap-2">
                                  {actionPlan.assignedTo.map((manager, idx) => (
                                    <div
                                      key={idx}
                                      className="badge bg-light text-dark p-2"
                                    >
                                      <span className="fw-bold">
                                        {typeof manager === "object" &&
                                        manager.name
                                          ? manager.name
                                          : typeof manager === "string"
                                          ? employeeNames[manager] ||
                                            manager.split("@")[0]
                                          : "Unknown"}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-muted">
                                  No team members assigned yet
                                </p>
                              )}
                            </div>
                          ) : (
                            // Editable mode with employee selector
                            <div>
                              <div className="mb-3 position-relative">
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="Search by name, email, department or role..."
                                  value={assigneeInput}
                                  onChange={(e) => {
                                    setAssigneeInput(e.target.value);
                                    setShowAssigneeSuggestions(
                                      e.target.value.length > 0
                                    );
                                  }}
                                  onFocus={() => {
                                    if (assigneeInput.length > 0) {
                                      setShowAssigneeSuggestions(true);
                                    }
                                  }}
                                />
                                {showAssigneeSuggestions &&
                                  filteredEmployees.length > 0 && (
                                    <div className="dropdown-menu show w-100">
                                      {filteredEmployees.map((emp) => (
                                        <button
                                          key={emp.email}
                                          className="dropdown-item py-2"
                                          onClick={() =>
                                            handleAddAssignee(emp.email)
                                          }
                                        >
                                          <div className="d-flex flex-column">
                                            <div className="d-flex justify-content-between align-items-center">
                                              <span className="fw-bold">
                                                {emp.name}
                                              </span>
                                              <small className="text-muted badge bg-light">
                                                {emp.designation}
                                              </small>
                                            </div>
                                            <div className="d-flex justify-content-between align-items-center mt-1">
                                              <small className="text-primary">
                                                {emp.email}
                                              </small>
                                              <small className="text-muted">
                                                {emp.department}
                                              </small>
                                            </div>
                                          </div>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                              </div>
                              {/* Display current assignees with option to remove */}
                              {actionPlan?.assignedTo &&
                              actionPlan.assignedTo.length > 0 ? (
                                <div className="d-flex flex-wrap gap-2 mb-3">
                                  {actionPlan.assignedTo.map((manager, idx) => (
                                    <div
                                      key={idx}
                                      className="badge bg-light text-dark p-2 d-flex align-items-center"
                                    >
                                      <div className="me-1">
                                        <span className="fw-bold">
                                          {typeof manager === "object" &&
                                          manager.name
                                            ? manager.name
                                            : typeof manager === "string"
                                            ? manager.includes("@")
                                              ? manager.split("@")[0]
                                              : manager
                                            : "Unknown"}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        className="btn-close ms-2"
                                        aria-label="Remove"
                                        onClick={() =>
                                          handleRemoveAssignee(
                                            typeof manager === "object"
                                              ? manager.email
                                              : manager
                                          )
                                        }
                                        style={{ fontSize: "0.6rem" }}
                                      ></button>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-muted">
                                  No team members assigned yet
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 6. Save/Launch button row */}
                        <div className="d-flex justify-content-between align-items-center mt-4">
                          {/* Back to plans button (always visible) */}
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={handleBackNavigation}
                          >
                            <i className="bi bi-arrow-left me-2"></i>
                            Back
                          </button>

                          {/* Save or Launch button */}
                          <div>
                            {/* Always show save/launch buttons for newly generated plans or in edit mode */}
                            {shouldShowSaveButtons() && (
                              <>
                                {/* <button
                                  type="button"
                                  className="btn btn-outline-primary me-2"
                                  onClick={handleSaveAsTemplate}
                                  disabled={savingPlan}
                                >
                                  <i className="bi bi-bookmark me-2"></i>
                                  Save as Template
                                </button> */}
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  onClick={handleSaveAsActionPlan}
                                  disabled={savingPlan}
                                >
                                  <i className="bi bi-rocket-takeoff me-2"></i>
                                  {savingPlan ? (
                                    <span>
                                      <span
                                        className="spinner-border spinner-border-sm me-2"
                                        role="status"
                                        aria-hidden="true"
                                      ></span>
                                      Saving...
                                    </span>
                                  ) : (
                                    <span>Launch Action Plan</span>
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center d-flex flex-column justify-content-center align-items-center h-100">
                        <div className="mb-4">
                          <i
                            className="bi bi-file-earmark-arrow-down me-2"
                            style={{ fontSize: "3rem", color: "#6c757d" }}
                          ></i>
                        </div>
                        <h3 className="h5 mb-3">Generate an Action Plan</h3>
                        <p className="text-muted text-center">
                          Select a survey or template and click "Generate Action
                          Plan" to create a data-driven improvement plan.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
