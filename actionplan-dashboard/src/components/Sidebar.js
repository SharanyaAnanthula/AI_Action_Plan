import React from "react";
import { useNavigate, useLocation } from "react-router-dom";

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;

  const onNavigate = (page) => {
    switch (page) {
      case "Dashboard":
        navigate("/dashboard");
        break;
      case "Action Plans":
        navigate("/action-plans");
        break;
      // case "Templates":
      //   navigate("/templates");
      //   break;
      default:
        navigate("/dashboard");
    }
  };

  const currentPage = () => {
    if (currentPath === "/dashboard" || currentPath === "/") return "Dashboard";
    if (currentPath === "/action-plans") return "Action Plans";
    if (currentPath === "/templates") return "Templates";
    return "Dashboard";
  };

  return (
    <div
      className="sidebar"
      style={{
        width: "250px",
        background: "white",
        borderRight: "1px solid #e5e7eb",
      }}
    >
      <div style={{ padding: "20px", borderBottom: "1px solid #e5e7eb" }}>
        <img
          src="https://darwinbox-data-prod-mum.s3.ap-south-1.amazonaws.com/INSTANCE8_a66aa26dde720d_57/logo/a113849130066ae2593e26aa__tenant-avatar-57_1020447825.png"
          alt="logo"
          width="150"
        />
      </div>
      <nav
        style={{
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "15px",
        }}
      >
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("Dashboard");
          }}
          style={{
            color: currentPage() === "Dashboard" ? "#0183ff" : "#4B5563",
            fontWeight: currentPage() === "Dashboard" ? "600" : "normal",
            textDecoration: "none",
          }}
        >
          Dashboard
        </a>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("Action Plans");
          }}
          style={{
            color: currentPage() === "Action Plans" ? "#0183ff" : "#4B5563",
            fontWeight: currentPage() === "Action Plans" ? "600" : "normal",
            textDecoration: "none",
          }}
        >
          Action Plans
        </a>

        {/* <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("Templates");
          }}
          style={{
            color: currentPage() === "Templates" ? "#0183ff" : "#4B5563",
            fontWeight: currentPage() === "Templates" ? "600" : "normal",
            textDecoration: "none",
          }}
        >
          Templates
        </a> */}
      </nav>
    </div>
  );
}
