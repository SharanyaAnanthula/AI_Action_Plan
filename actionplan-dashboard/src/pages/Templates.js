// filepath: /home/sharanya.a/Desktop/Hope/actionplan-dashboard/src/pages/Templates.js
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ToastManager } from "../components/Toast";

export default function TemplatesPage() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Toast manager setup
  const toastManager = useRef(ToastManager()).current;
  const { showToast, ToastContainer } = toastManager;

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      const response = await fetch("http://localhost:8005/api/templates");
      if (!response.ok) {
        throw new Error("Failed to fetch templates");
      }
      const data = await response.json();
      setTemplates(data.data || []);
      setError(null);
    } catch (err) {
      console.error("Error fetching templates:", err);
      setError(err.message);
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTemplate = () => {
    navigate("/templates/create");
  };

  const handleUseTemplate = (template) => {
    // Log the original template data to verify segment information
    console.log("Template data for use:", template);

    // Store the original template data in the navigation state
    // Ensure we're passing the exact Segment property without modification
    navigate(`/templates/use/${template._id}`, {
      state: {
        templateData: {
          ...template,
          // Ensure we preserve the exact segment value
          targetSegment: template.Segment,
        },
        originalTemplateData: template, // Store a clean copy of the original template data
      },
    });
  };

  // Function to handle reset template with toast notification
  const handleResetTemplate = (originalTemplateData, template_id) => {
    return async () => {
      try {
        // Show loading indicator or notification if needed
        showToast("Resetting template...", "info");

        const response = await fetch(
          `http://localhost:8005/api/templates/${template_id}`
        );

        if (!response.ok) {
          throw new Error("Failed to fetch original template data");
        }

        const data = await response.json();

        if (!data.success || !data.data) {
          throw new Error("Invalid template data received");
        }

        // Log the data to verify segment information
        console.log("Reset template data received:", data.data);

        // Show success toast
        showToast("Template reset successfully", "success");

        // Return to the template use page with fresh data
        // Ensure we're explicitly passing the Segment property
        navigate(`/templates/use/${template_id}`, {
          state: {
            templateData: {
              ...data.data,
              // Explicitly preserve the segment
              targetSegment: data.data.Segment,
            },
            originalTemplateData: data.data,
            resetPerformed: true,
          },
          replace: true,
        });

        return data.data;
      } catch (error) {
        console.error("Error resetting template:", error);
        showToast(`Reset failed: ${error.message}`, "error");
        return null;
      }
    };
  };

  // Truncate text helper function
  const truncateText = (text, maxLength = 100) => {
    if (!text) return "No description provided";
    return text.length > maxLength
      ? text.substring(0, maxLength) + "..."
      : text;
  };

  // Add function to filter templates based on search query
  const filteredTemplates = templates.filter((template) => {
    const searchLower = searchQuery.toLowerCase();
    const nameMatch = (template.name || "").toLowerCase().includes(searchLower);
    const descMatch = (template.Description || "")
      .toLowerCase()
      .includes(searchLower);
    return nameMatch || descMatch;
  });

  return (
    <div className="container-fluid bg-light py-4">
      {/* Render the Toast container */}
      <ToastContainer />

      <div className="row">
        <div className="col-12 text-center my-5">
          <h2 className="display-6 fw-bold mb-3">Templates</h2>
          <p
            className="h5 fw-light text-secondary"
            style={{
              letterSpacing: "0.5px",
              maxWidth: "600px",
              margin: "0 auto",
            }}
          >
            Create and manage reusable action plan templates
          </p>
        </div>
      </div>

      {/* Centered search bar with improved styling */}
      {templates.length > 0 && !loading && !error && (
        <div className="row justify-content-center mb-5">
          <div className="col-md-8 col-lg-6">
            <div className="input-group input-group-lg shadow-sm">
              <div className="input-group-text bg-white border-end-0 ps-3 pe-2">
                <i className="bi bi-search text-muted"></i>
              </div>
              <input
                type="text"
                className="form-control border-start-0 border-end-0"
                placeholder="Search templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  boxShadow: "none",
                  borderColor: "#dee2e6",
                }}
              />
              {searchQuery && (
                <button
                  className="btn btn-outline-secondary bg-white border-start-0"
                  type="button"
                  style={{ width: "46px" }}
                  onClick={() => setSearchQuery("")}
                >
                  <i className="bi bi-x text-muted"></i>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="row">
        {loading ? (
          <div className="col-12 text-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : error ? (
          <div className="col-12">
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          </div>
        ) : templates.length === 0 ? (
          <div className="col-12 text-center py-5">
            <div className="mb-3">
              <i className="bi bi-file-earmark-text fs-1 text-secondary"></i>
            </div>
            <h3 className="h5 mb-3">No Templates Yet</h3>
            <p className="text-muted mb-4">
              Create your first template to get started
            </p>
            <button className="btn btn-primary" onClick={handleCreateTemplate}>
              Create Your First Template
            </button>
          </div>
        ) : filteredTemplates.length === 0 ? (
          // Show "no results" message when search returns empty
          <div className="col-12 text-center py-5">
            <div className="mb-3">
              <i className="bi bi-search fs-1 text-secondary"></i>
            </div>
            <h3 className="h5 mb-3">No Templates Found</h3>
            <p className="text-muted mb-4">
              No templates match your search query "{searchQuery}"
            </p>
            <button
              className="btn btn-outline-primary"
              onClick={() => setSearchQuery("")}
            >
              Clear Search
            </button>
          </div>
        ) : (
          // Use filteredTemplates instead of templates
          filteredTemplates.map((template) => (
            <div key={template._id} className="col-md-4 mb-4">
              <div
                className="card border-0 shadow-sm h-100"
                style={{ minHeight: "250px" }}
              >
                <div className="card-body p-4 d-flex flex-column">
                  <div className="flex-grow-1">
                    <h5
                      className="card-title text-truncate mb-3"
                      style={{ fontSize: "1.1rem" }}
                    >
                      {template.name}
                    </h5>
                    <p
                      className="card-text text-muted mb-4"
                      style={{
                        height: "4.5em",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        display: "-webkit-box",
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: "vertical",
                        fontSize: "0.95rem",
                        lineHeight: "1.5",
                      }}
                    >
                      {truncateText(
                        template.Description || "No description provided",
                        120
                      )}
                    </p>
                  </div>
                  {/* Footer section with optimized single line layout */}
                  <div
                    className="d-flex justify-content-between align-items-center pt-3 px-1"
                    style={{ borderTop: "1px solid rgba(0,0,0,0.05)" }}
                  >
                    <small className="text-muted fw-light text-nowrap me-2">
                      Steps: {template.steps?.length || 0}
                    </small>
                    <button
                      className="btn btn-primary btn-sm px-1"
                      style={{ width: "120px", fontSize: "0.9rem" }}
                      onClick={() => handleUseTemplate(template)}
                    >
                      Use Template
                    </button>
                  </div>
                </div>
                {/* Removed the separate card-footer */}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
