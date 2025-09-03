import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "../assests/styles.css";

export default function ActionPlansList({ navigateToCreatePlan }) {
  const navigate = useNavigate();
  const [actionPlans, setActionPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [plansPerPage] = useState(9);

  useEffect(() => {
    fetchActionPlans();
  }, []);

  // Helper function to get display name from an assignee (either object or email string)
  const getDisplayName = (assignee) => {
    // If assignee is null or undefined, return "Unknown"
    if (!assignee) return 'Unknown';
    
    // If assignee is an object with name property, use it
    if (typeof assignee === 'object') {
      if (assignee.name) return assignee.name;
      if (assignee.email && assignee.email.includes('@')) return assignee.email.split('@')[0];
      if (assignee.email) return assignee.email; // In case email doesn't have @ character
      return 'Unknown';
    }
    
    // Otherwise treat as email string
    return typeof assignee === 'string' 
      ? (assignee.includes('@') ? assignee.split('@')[0] : assignee) 
      : 'Unknown';
  };

  const fetchActionPlans = async () => {
    try {
      setLoading(true);
      const response = await fetch("http://localhost:8005/api/getAllplans");
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      if (data.success && Array.isArray(data.data)) {
        // Process the plans to convert email lists to object lists
        const processedPlans = data.data.map(plan => {
          if (Array.isArray(plan.assignedTo)) {
          
            plan.assignedTo = plan.assignedTo.map(assignee => {
              if (typeof assignee === 'object' && assignee !== null) return assignee;
            });
          }
          return plan;
        });
        
        setActionPlans(processedPlans);
        toast.success("Action plans loaded successfully");
      } else {
        throw new Error("Invalid response format");
      }
    } catch (error) {
      console.error("Error fetching action plans:", error);
      setError("Failed to load action plans");
      toast.error("Failed to load action plans");
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePlan = () => {
    setShowCreateForm(true);
    toast.info("Creating new action plan...");

    if (navigateToCreatePlan) {
      navigateToCreatePlan();
    } else {
      navigate("/action-plans/create");
    }
  };

  const handleViewPlan = (plan) => {
    // Log to see what's available in the DB data
    console.log("Raw plan from database:", plan);

    // Format the plan data for passing to the detail view
    const formattedPlan = {
      plan_name: plan.title,
      plan_description: plan.Description || "",
      // Make sure to include the objective in both fields for compatibility
      objective: plan.Objective || "",
      plan_objective: plan.Objective || "",
      description: plan.Description || "",
      targetSegment: plan.Segment || "ALL",
      segmentFilters: plan.SegmentFilters || {},
      tags: plan.Tags || [],
      // Use the already processed assignedTo objects or create them if needed
      assignedTo: Array.isArray(plan.assignedTo) 
        ? plan.assignedTo.map(assignee => {
            // If it's already an object, ensure it has all required properties
            if (typeof assignee === 'object' && assignee !== null) {
              return {
                email: assignee.email || '',
                name: assignee.name || getDisplayName(assignee),
                id: assignee.id || assignee.email || ''
              };
            }
            // If it's a string (email) but null/undefined, create a safe object
            if (!assignee) return { email: '', name: 'Unknown', id: '' };
            // If it's a string (email), convert to object format
            return { 
              email: assignee, 
              name: assignee.includes('@') ? assignee.split('@')[0] : assignee, 
              id: assignee 
            };
          })
        : plan.createdBy 
          ? [{ 
              email: plan.createdBy || '', 
              name: plan.createdBy ? (plan.createdBy.includes('@') ? plan.createdBy.split('@')[0] : plan.createdBy) : 'Unknown', 
              id: plan.createdBy || '' 
            }]
          : [],
      // Add a list of manager display names for compatibility with existing code
      assignedToNames: Array.isArray(plan.assignedTo)
        ? plan.assignedTo.map(assignee => {
            // Use the name property if it exists, otherwise get display name
            if (typeof assignee === 'object' && assignee !== null) {
              return assignee.name || getDisplayName(assignee);
            }
            return getDisplayName(assignee);
          })
        : plan.createdBy
          ? [plan.createdBy ? getDisplayName(plan.createdBy) : 'Unknown']
          : [],
      originalPlan: plan,
      themes: [
        {
          name: "Default Theme", // Use a static theme name to avoid conflicts
          actions: (plan.steps || []).map((step) => ({
            title: step.title,
            description: step.description,
            status: step.status || "not_started",
          })),
        },
      ],
      readOnly: true,
    };

    // Log the final formatted plan to verify objective is included
    console.log("Formatted plan for navigation:", formattedPlan);

    // Show toast notification
    toast.info(`Viewing plan: ${plan.title}`);

    // Pass the formatted plan data through navigation state
    navigate(`/action-plans/view/${plan._id}`, {
      state: { planData: formattedPlan },
    });
  };

  // If in create mode, don't show the saved plans
  if (showCreateForm) {
    return null;
  }

  const filteredPlans = actionPlans.filter((plan) =>
    plan.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Pagination logic
  const indexOfLastPlan = currentPage * plansPerPage;
  const indexOfFirstPlan = indexOfLastPlan - plansPerPage;
  const currentPlans = filteredPlans.slice(indexOfFirstPlan, indexOfLastPlan);

  return (
    <div className="container-fluid bg-light py-4">
      {/* Toast Container */}
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />

      {/* <div className="d-flex justify-content-between align-items-center mb-4"> */}
      {/* <div>
          <h1 className="fw-bold">Action Plans</h1>
          <p className="text-secondary">
            Manage and track your organization's action plans
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleCreatePlan}>
          <i className="bi bi-plus me-1"></i> Create Plan
        </button>
      </div> */}

      <div className="row">
        <div className="col-12 text-center my-5">
          <h2 className="display-6 fw-bold mb-3"> Action Plans</h2>
          <p
            className="h5 fw-light text-secondary"
            style={{
              letterSpacing: "0.5px",
              maxWidth: "600px",
              margin: "0 auto",
            }}
          >
            Manage and track your organization's action plans
          </p>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body p-4">
          <div className="d-flex justify-content-end mb-4">
            <button className="btn btn-primary" onClick={handleCreatePlan}>
              <i className="bi bi-plus me-1"></i> Create Plan
            </button>
          </div>

          <div className="row mb-4">
            <div className="col">
              <input
                type="text"
                className="form-control"
                placeholder="Search plans..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="col-auto">
              <button
                className="btn btn-outline-secondary"
                onClick={() => {
                  setSearchTerm("");
                  setCurrentPage(1);
                }}
              >
                Clear
              </button>
            </div>
          </div>

          {loading ? (
            <div className="d-flex justify-content-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : error ? (
            <div className="alert alert-danger">{error}</div>
          ) : filteredPlans.length === 0 ? (
            <div className="text-center py-5">
              <div className="mb-3">
                <i className="bi bi-clipboard-data fs-1 text-secondary"></i>
              </div>
              <p className="h5 mb-3">No Action Plans Found</p>
              <p className="text-muted mb-4">
                {searchTerm
                  ? "No plans match your search criteria."
                  : "Create your first action plan to improve employee engagement"}
              </p>
              {!searchTerm && (
                <button
                  className="btn btn-primary px-4"
                  onClick={handleCreatePlan}
                >
                  Create Your First Action Plan
                </button>
              )}
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle">
                <thead>
                  <tr>
                    <th scope="col">Plan Name</th>

                    <th scope="col">Target Segment</th>
                    <th scope="col" className="text-center">
                      Created
                    </th>
                    <th scope="col" className="text-center">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {currentPlans.map((plan) => (
                    <tr key={plan._id}>
                      <td style={{ maxWidth: "200px" }}>{plan.title}</td>

                      <td style={{ maxWidth: "200px" }}>
                        {/* Display the segment filters information in a readable format */}
                        {plan.SegmentFilters ? (
                          <div>
                            {plan.SegmentFilters.locations &&
                              !plan.SegmentFilters.locations.includes(
                                "All"
                              ) && (
                                <small className="d-block">
                                  <span className="fw-bold">Location:</span>{" "}
                                  {plan.SegmentFilters.locations.join(", ")}
                                </small>
                              )}
                            {plan.SegmentFilters.departments &&
                              !plan.SegmentFilters.departments.includes(
                                "All"
                              ) && (
                                <small className="d-block">
                                  <span className="fw-bold">Department:</span>{" "}
                                  {plan.SegmentFilters.departments.join(", ")}
                                </small>
                              )}
                            {plan.SegmentFilters.tenures &&
                              !plan.SegmentFilters.tenures.includes("All") && (
                                <small className="d-block">
                                  <span className="fw-bold">Tenure:</span>{" "}
                                  {plan.SegmentFilters.tenures.join(", ")}
                                </small>
                              )}
                            {plan.SegmentFilters.ages &&
                              !plan.SegmentFilters.ages.includes("All") && (
                                <small className="d-block">
                                  <span className="fw-bold">Age:</span>{" "}
                                  {plan.SegmentFilters.ages.join(", ")}
                                </small>
                              )}
                            {plan.SegmentFilters.genders &&
                              !plan.SegmentFilters.genders.includes("All") && (
                                <small className="d-block">
                                  <span className="fw-bold">Gender:</span>{" "}
                                  {plan.SegmentFilters.genders.join(", ")}
                                </small>
                              )}
                            {(!plan.SegmentFilters.locations ||
                              plan.SegmentFilters.locations.includes("All")) &&
                              (!plan.SegmentFilters.departments ||
                                plan.SegmentFilters.departments.includes(
                                  "All"
                                )) &&
                              (!plan.SegmentFilters.tenures ||
                                plan.SegmentFilters.tenures.includes("All")) &&
                              (!plan.SegmentFilters.ages ||
                                plan.SegmentFilters.ages.includes("All")) &&
                              (!plan.SegmentFilters.genders ||
                                plan.SegmentFilters.genders.includes(
                                  "All"
                                )) && <small>All Employees</small>}
                          </div>
                        ) : (
                          <small>
                            {Array.isArray(plan.SegmentCharacteristics)
                              ? plan.SegmentCharacteristics.join(" ")
                              : plan.Segment || "All"}
                          </small>
                        )}
                      </td>
                      <td className="text-center">
                        {new Date(
                          plan.createdAt || Date.now()
                        ).toLocaleDateString()}
                      </td>
                      <td className="text-center">
                        <button
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => handleViewPlan(plan)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination controls */}
          {filteredPlans.length > plansPerPage && (
            <div className="d-flex justify-content-between align-items-center mt-4">
              <div className="text-muted">
                Showing{" "}
                <span className="fw-medium text-dark">
                  {indexOfFirstPlan + 1}-
                  {Math.min(indexOfLastPlan, filteredPlans.length)}
                </span>{" "}
                of{" "}
                <span className="fw-medium text-dark">
                  {filteredPlans.length}
                </span>{" "}
                plans
              </div>
              <nav aria-label="Action plans pagination">
                <ul className="pagination pagination-md mb-0">
                  <li
                    className={`page-item ${
                      currentPage === 1 ? "disabled" : ""
                    }`}
                  >
                    <button
                      className="page-link border-0 rounded-start px-3"
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(prev - 1, 1))
                      }
                      disabled={currentPage === 1}
                    >
                      <i className="bi bi-chevron-left small"></i>
                    </button>
                  </li>
                  {[
                    ...Array(Math.ceil(filteredPlans.length / plansPerPage)),
                  ].map((_, index) => {
                    // Only show current page, first, last, and one page before and after current
                    const pageNum = index + 1;
                    const totalPages = Math.ceil(
                      filteredPlans.length / plansPerPage
                    );

                    if (
                      pageNum === 1 ||
                      pageNum === totalPages ||
                      Math.abs(currentPage - pageNum) <= 1
                    ) {
                      return (
                        <li
                          className={`page-item ${
                            currentPage === pageNum ? "active" : ""
                          }`}
                          key={index}
                        >
                          <button
                            className={`page-link border-0 px-3 ${
                              currentPage === pageNum
                                ? "bg-primary text-white"
                                : "text-dark"
                            }`}
                            onClick={() => setCurrentPage(pageNum)}
                          >
                            {pageNum}
                          </button>
                        </li>
                      );
                    } else if (
                      pageNum === currentPage - 2 ||
                      pageNum === currentPage + 2
                    ) {
                      return (
                        <li key={index} className="page-item disabled">
                          <span className="page-link border-0 px-2">...</span>
                        </li>
                      );
                    }
                    return null;
                  })}
                  <li
                    className={`page-item ${
                      currentPage ===
                      Math.ceil(filteredPlans.length / plansPerPage)
                        ? "disabled"
                        : ""
                    }`}
                  >
                    <button
                      className="page-link border-0 rounded-end px-3"
                      onClick={() =>
                        setCurrentPage((prev) =>
                          Math.min(
                            prev + 1,
                            Math.ceil(filteredPlans.length / plansPerPage)
                          )
                        )
                      }
                      disabled={
                        currentPage ===
                        Math.ceil(filteredPlans.length / plansPerPage)
                      }
                    >
                      <i className="bi bi-chevron-right small"></i>
                    </button>
                  </li>
                </ul>
              </nav>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
