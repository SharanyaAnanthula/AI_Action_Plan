import React, { useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import "./assests/styles.css";
import ActionPlansPage from "./pages/ActionPlans";
import ActionPlansList from "./pages/ActionPlansList";
import Sidebar from "./components/Sidebar";
import TemplatesPage from "./pages/Templates";
import Dashboard from "./pages/Dashboard";
import {
  TemplateViewRoute,
  TemplateUseRoute,
} from "./components/TemplateRoutes";

function App() {
  const [currentPage, setCurrentPage] = useState("Dashboard");
  const [actionPlanConfig, setActionPlanConfig] = useState({
    mode: "generate",
    data: null,
  });

  const navigateToCreateTemplate = () => {
    setActionPlanConfig({ mode: "createTemplate", data: null });
    setCurrentPage("Action Plans");
  };

  const navigateToViewTemplate = (templateData) => {
    // Convert template data format to match action plan structure
    const formattedTemplateData = {
      plan_name: templateData.plan_name || templateData.name,
      plan_description:
        templateData.plan_description || templateData.Description,
      themes: [
        {
          name: "Default Theme",
          actions: (templateData.steps || []).map((step) => ({
            title: step.title || "",
            description: step.description || "",
            responsible: step.owner || "",
            timeline: step.deadline
              ? new Date(step.deadline).toLocaleDateString()
              : "",
          })),
        },
      ],
    };

    setActionPlanConfig({ mode: "viewTemplate", data: formattedTemplateData });
    setCurrentPage("Action Plans");
  };

  const navigateToUseTemplateForPlan = (templateData) => {
    // Convert template data format to match action plan structure for editing
    const formattedTemplateData = {
      plan_name: templateData.plan_name || templateData.name,
      plan_description:
        templateData.plan_description || templateData.Description,
      themes: [
        {
          name: "Default Theme",
          actions: (templateData.steps || []).map((step) => ({
            title: step.title || "",
            description: step.description || "",
            responsible: step.owner || "",
            timeline: step.deadline
              ? new Date(step.deadline).toLocaleDateString()
              : "",
          })),
        },
      ],
    };

    setActionPlanConfig({
      mode: "useTemplateForPlan",
      data: formattedTemplateData,
    });
    setCurrentPage("Action Plans");
  };

  const handleViewPlan = (planData) => {
    console.log("planData",planData);
    // When viewing an existing action plan, convert it to the proper format (read-only)
    const formattedPlanData = {
      plan_name: planData.title,
      plan_description: planData.Description,
      objective: planData.Objective,

      themes: [
        {
          name: planData.department || "Default Theme",
          actions: (planData.steps || []).map((step) => ({
            title: step.title,
            description: step.description,
            responsible: step.owner || "",
            timeline: step.deadline
              ? new Date(step.deadline).toLocaleDateString()
              : "",
          })),
        },
      ],
      readOnly: true, // Mark this plan as read-only
    };

    setActionPlanConfig({ mode: "viewPlan", data: formattedPlanData });
    setCurrentPage("Action Plans");
  };

  const navigateToCreatePlan = () => {
    setActionPlanConfig({ mode: "generate", data: null });
    setCurrentPage("Action Plans");
  };

  // Add function to handle template reset
  const handleResetTemplate = async (originalTemplateData, templateId) => {
    try {
      // Show loading state if needed

      // Fetch the original template data
      const response = await fetch(
        `http://localhost:8005/api/templates/${templateId}`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch template data");
      }

      const data = await response.json();

      if (data.success && data.data) {
        // Return the fresh template data from database
        return data.data;
      } else {
        // If we can't get fresh data, use the original data passed in
        return originalTemplateData;
      }
    } catch (error) {
      console.error("Error resetting template:", error);
      // Fall back to the original template data we had
      return originalTemplateData;
    }
  };

  const renderPage = () => {
    switch (currentPage) {
      case "Action Plans":
        if (actionPlanConfig.mode === "list") {
          return (
            <ActionPlansList
              navigateToCreatePlan={navigateToCreatePlan}
              onViewPlan={handleViewPlan}
            />
          );
        }
        return (
          <ActionPlansPage
            mode={actionPlanConfig.mode}
            initialData={actionPlanConfig.data}
            onTemplateCreated={() => {
              // After creating template, navigate to Templates page
              setCurrentPage("Templates");
            }}
            navigateToUseTemplateForPlan={navigateToUseTemplateForPlan}
          />
        );
      case "Templates":
        return (
          <TemplatesPage
            navigateToCreateTemplate={navigateToCreateTemplate}
            navigateToViewTemplate={navigateToViewTemplate}
            navigateToUseTemplateForPlan={navigateToUseTemplateForPlan}
          />
        );
      case "Dashboard":
      default:
        return <Dashboard />;
    }
  };

  // Create a wrapper component for Routes that can use hooks
  function AppRoutes() {
    const navigate = useNavigate();
    const location = useLocation();

    const handleCreatePlanWithNavigation = () => {
      navigateToCreatePlan();
      navigate("/action-plans/create");
    };

    // Create a wrapper component to handle plan view
    function ViewActionPlanWrapper() {
      const planData = location.state?.planData;

      return <ActionPlansPage mode="viewPlan" initialData={planData} />;
    }

    return (
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        {/* Action Plans routes */}
        <Route path="/action-plans" element={<ActionPlansList />} />
        <Route
          path="/action-plans/create"
          element={<ActionPlansPage mode="generate" />}
        />
        <Route
          path="/action-plans/view/:id"
          element={<ViewActionPlanWrapper />}
        />

        {/* Templates routes */}
        <Route path="/templates" element={<TemplatesPage />} />
        <Route
          path="/templates/create"
          element={<ActionPlansPage mode="createTemplate" />}
        />
        <Route path="/templates/view/:id" element={<TemplateViewRoute />} />
        <Route
          path="/templates/use/:id"
          element={
            <ActionPlansPage
              mode="useTemplateForPlan"
              initialData={location.state?.templateData || null}
              initialEditMode={true}
              onRegenerateTemplate={(originalData, id) => {
                // Use the handleResetTemplate function and pass in original template data
                return handleResetTemplate(
                  location.state?.originalTemplateData || originalData,
                  id || location.state?.templateData?._id
                );
              }}
            />
          }
        />
      </Routes>
    );
  }

  return (
    <Router>
      <div style={{ display: "flex", height: "100vh" }}>
        <Sidebar />
        <div style={{ flex: 1, overflow: "auto" }}>
          <AppRoutes />
        </div>
      </div>
    </Router>
  );
}

export default App;
