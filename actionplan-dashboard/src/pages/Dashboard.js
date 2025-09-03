import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function Dashboard() {
  const navigate = useNavigate();
  const [recentPlans, setRecentPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [employeeNames, setEmployeeNames] = useState({});

  useEffect(() => {
    const fetchRecentPlans = async () => {
      try {
        setLoading(true);
        // Make sure we're only requesting 5 plans
        const response = await fetch(
          "http://localhost:8005/api/getAllplans?limit=8"
        );
        if (response.ok) {
          const data = await response.json();
          if (data.success && Array.isArray(data.data)) {
            // Force limit to 5 items client-side as well, in case server doesn't respect the limit
            setRecentPlans(data.data.slice(0, 8));
          }
        }
      } catch (error) {
        console.error("Error fetching recent plans:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecentPlans();



  }, []);


  // Add this function to handle viewing a plan from the dashboard
  const handleViewPlan = (plan) => {
    console.log("Raw plan data from dashboard:", plan);

    // Format the plan data for passing to the detail view
    const formattedPlan = {
      plan_name: plan.title,
      // Make sure to include the objective in both fields for compatibility
      objective: plan.Objective || "",
      plan_objective: plan.Objective || "",
      description: plan.Description || "",
      plan_description: plan.Description || "",
      targetSegment: plan.Segment || "ALL",
      segmentFilters: plan.SegmentFilters || {},
      // Include assignees with their names
      assignedTo: Array.isArray(plan.assignedTo)
        ? plan.assignedTo
        : plan.createdBy
        ? [plan.createdBy]
        : [],
      // Add a map of employee names for easier access
      assignedToNames: Array.isArray(plan.assignedTo)
        ? plan.assignedTo.map((email) => (email))
        : plan.createdBy
        ? [(plan.createdBy)]
        : [],
      themes: [
        {
          name: plan.department || "Default Theme",
          actions: (plan.steps || []).map((step) => ({
            title: step.title,
            description: step.description,
            status: step.status || "not_started",
          })),
        },
      ],
      readOnly: true,
    };

    console.log("Formatted plan for navigation from Dashboard:", formattedPlan);

    // Navigate to the view page with the plan data
    navigate(`/action-plans/view/${plan._id}`, {
      state: { planData: formattedPlan },
    });
  };

  const handleCreateActionPlan = () => {
    navigate("/action-plans/create");
  };

  const handleViewAllActionPlans = () => {
    navigate("/action-plans");
  };

  const handleBrowseTemplates = () => {
    navigate("/templates");
  };

  return (
    <div className="container-fluid bg-light py-4">
      <div className="row">
        <div className="col-12 text-center my-5">
          <h2 className="display-6 fw-bold mb-3">Dashboard</h2>
          <p
            className="h5 fw-light text-secondary"
            style={{
              letterSpacing: "0.5px",
              maxWidth: "600px",
              margin: "0 auto",
            }}
          >
            Overview of your action plans and templates
          </p>
        </div>
      </div>

      <div className="row">
        <div className="col-md-8 mb-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-4">
                <h2 className="card-title h4">Recent Action Plans</h2>
              </div>

              {loading ? (
                <div className="d-flex justify-content-center py-4">
                  <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                  </div>
                </div>
              ) : recentPlans.length > 0 ? (
                <>
                  <div className="list-group mb-4">
                    {/* Ensure we only display maximum 5 plans and remove the department/location/steps details */}
                    {recentPlans.slice(0, 8).map((plan) => (
                      <div
                        key={plan._id}
                        className="list-group-item border-0 bg-light rounded mb-2 p-3"
                      >
                        <div className="d-flex justify-content-between align-items-center">
                          <div>
                            <h5 className="mb-0">{plan.title}</h5>
                            
                          </div>
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleViewPlan(plan)}
                          >
                            View
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="text-center mb-2">
                    <button
                      className="btn btn-outline-secondary"
                      onClick={handleViewAllActionPlans}
                    >
                      View All Action Plans
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center py-5">
                  <div className="mb-3">
                    <i className="bi bi-clipboard-data fs-1 text-secondary"></i>
                  </div>
                  <h3 className="h5 mb-3">No Action Plans Yet</h3>
                  <p className="text-muted mb-4">
                    Create your first action plan to improve employee engagement
                  </p>
                  <button
                    className="btn btn-primary px-4"
                    onClick={handleCreateActionPlan}
                  >
                    Create Your First Action Plan
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-md-4 mb-4">
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body p-4">
              <h2 className="card-title h4 mb-3">Quick Actions</h2>
              <div className="d-grid gap-3">
                <button
                  className="btn btn-primary py-2 d-flex align-items-center justify-content-center gap-2"
                  onClick={handleCreateActionPlan}
                >
                  <i className="bi bi-plus-circle fs-5"></i>
                  <div>
                    <div className="fw-bold">Create Action Plan</div>
                    {/* <small className="opacity-75">Start from scratch</small> */}
                  </div>
                </button>

                
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm">
            <div className="card-body p-4">
              <h2 className="card-title h4 mb-4">Best Practices</h2>
              <div className="mb-4">
                <div className="d-flex align-items-center gap-3 mb-2">
                  <div className="bg-primary bg-opacity-10 p-2 rounded">
                    <i className="bi bi-bullseye text-primary fs-5"></i>
                  </div>
                  <h5 className="h6 mb-0">Set Clear Objectives</h5>
                </div>
                <p className="text-muted mb-0 ms-5 ps-2">
                  Define specific, measurable goals that align with your
                  organization's vision
                </p>
              </div>

              <div className="mb-4">
                <div className="d-flex align-items-center gap-3 mb-2">
                  <div className="bg-success bg-opacity-10 p-2 rounded">
                    <i className="bi bi-calendar-check text-success fs-5"></i>
                  </div>
                  <h5 className="h6 mb-0">Track Milestones</h5>
                </div>
                <p className="text-muted mb-0 ms-5 ps-2">
                  Set realistic deadlines and monitor progress regularly
                </p>
              </div>

              <div className="mb-4">
                <div className="d-flex align-items-center gap-3 mb-2">
                  <div className="bg-info bg-opacity-10 p-2 rounded">
                    <i className="bi bi-people text-info fs-5"></i>
                  </div>
                  <h5 className="h6 mb-0">Engage Stakeholders</h5>
                </div>
                <p className="text-muted mb-0 ms-5 ps-2">
                  Keep team members informed and involved throughout the process
                </p>
              </div>

              <div>
                <div className="d-flex align-items-center gap-3 mb-2">
                  <div className="bg-warning bg-opacity-10 p-2 rounded">
                    <i className="bi bi-graph-up text-warning fs-5"></i>
                  </div>
                  <h5 className="h6 mb-0">Measure Impact</h5>
                </div>
                <p className="text-muted mb-0 ms-5 ps-2">
                  Analyze results and adjust strategies based on performance
                  data
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
