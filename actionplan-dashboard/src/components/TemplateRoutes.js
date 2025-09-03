import React, { useEffect, useState } from "react";
import {
  useParams,
  useLocation,
  Navigate,
  useNavigate,
} from "react-router-dom";
import ActionPlans from "../pages/ActionPlans";

// Component for viewing a template
export function TemplateViewRoute() {
  const { id } = useParams();
  const location = useLocation();
  const [template, setTemplate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // If template data was passed via navigation state, use it
  useEffect(() => {
    if (location.state?.templateData) {
      setTemplate(location.state.templateData);
      setLoading(false);
      return;
    }

    // Otherwise fetch it from the API
    const fetchTemplate = async () => {
      try {
        const response = await fetch(
          `http://localhost:8005/api/templates/${id}`
        );
        if (!response.ok) throw new Error("Template not found");
        const data = await response.json();
        setTemplate(data.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchTemplate();
  }, [id, location.state]);

  if (loading)
    return (
      <div className="text-center p-5">
        <div className="spinner-border text-primary"></div>
      </div>
    );
  if (error) return <Navigate to="/templates" />;
  if (!template) return <Navigate to="/templates" />;

  return <ActionPlans mode="viewTemplate" initialData={template} />;
}

// Component for using a template to create an action plan
export function TemplateUseRoute() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [template, setTemplate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Add regenerateTemplate function
  const regenerateTemplate = () => {
    // Navigate to the same route which will refresh the component
    // and fetch the template data again
    navigate(`/templates/use/${id}`, {
      state: { refresh: true },
    });
  };

  // If template data was passed via navigation state, use it
  useEffect(() => {
    const fetchAndSetTemplate = async () => {
      try {
        setLoading(true);
        setError(null); // Clear any previous errors

        // Use state if available
        if (location.state?.templateData) {
          console.log(
            "Using template from state:",
            location.state.templateData
          );
          formatAndSetTemplate(location.state.templateData);
          return;
        }

        console.log("Fetching template with ID:", id);
        // Check if API endpoint is correct
        const apiUrl = `http://localhost:8005/api/templates/${id}`;
        console.log("API URL:", apiUrl);

        const response = await fetch(apiUrl);

        if (!response.ok) {
          const errorText = await response.text();
          console.error("API Error Response:", errorText);
          throw new Error(
            `Template not found - Status: ${response.status}, Details: ${errorText}`
          );
        }

        const data = await response.json();
        console.log("API success response:", data);

        if (!data.data) {
          throw new Error("Template data is missing in API response");
        }

        formatAndSetTemplate(data.data);
      } catch (err) {
        console.error("Error in template loading:", err);
        setError(err.message || "Failed to load template");
      } finally {
        setLoading(false);
      }
    };

    const formatAndSetTemplate = (tmplData) => {
      // Create a properly structured action plan from template
      const formattedPlan = {
        plan_name: tmplData.name || "New Plan",
        plan_description: tmplData.Description || "",
        plan_objetcive: tmplData.objective || "",
        assignedTo: tmplData.assignedTo || [],
        themes: [
          {
            name: "Default Theme",
            actions: Array.isArray(tmplData.steps)
              ? tmplData.steps.map((step) => ({
                  title: step.title || "",
                  description: step.description || "",
                  status: "not_started",
                }))
              : [],
          },
        ],
      };

      console.log("Formatted template data:", formattedPlan);
      setTemplate(formattedPlan);
    };

    fetchAndSetTemplate();
  }, [id, location.state]);

  if (loading) {
    return (
      <div className="text-center p-5">
        <div className="spinner-border text-primary"></div>
        <div className="mt-3">Loading template...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container p-5">
        <div className="alert alert-danger">
          <h4>Error Loading Template</h4>
          <p>{error}</p>
          <button
            className="btn btn-outline-primary mt-3"
            onClick={() => navigate("/templates")}
          >
            Back to Templates
          </button>
        </div>
      </div>
    );
  }

  if (!template) {
    return <Navigate to="/templates" />;
  }

  return (
    <ActionPlans
      mode="useTemplateForPlan"
      initialData={template}
      initialEditMode={true}
      onRegenerateTemplate={regenerateTemplate}
    />
  );
}
