import React, { useEffect, useState } from "react";
import "../assests/styles.css";

const Toast = ({
  message,
  type = "success",
  onClose,
  autoClose = true,
  duration = 3000,
}) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (autoClose) {
      const timer = setTimeout(() => {
        setVisible(false);
        if (onClose) setTimeout(onClose, 300); // Allow animation to complete
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [autoClose, duration, onClose]);

  const handleClose = () => {
    setVisible(false);
    if (onClose) setTimeout(onClose, 300);
  };

  // Get appropriate icon and background color based on type
  const getToastClass = () => {
    switch (type) {
      case "success":
        return "bg-success";
      case "error":
        return "bg-danger";
      case "warning":
        return "bg-warning";
      case "info":
        return "bg-info";
      default:
        return "bg-success";
    }
  };

  const getToastIcon = () => {
    switch (type) {
      case "success":
        return <i className="bi bi-check-circle"></i>;
      case "error":
        return <i className="bi bi-x-circle"></i>;
      case "warning":
        return <i className="bi bi-exclamation-triangle"></i>;
      case "info":
        return <i className="bi bi-info-circle"></i>;
      default:
        return <i className="bi bi-check-circle"></i>;
    }
  };

  return (
    <div
      className={`toast-container position-fixed p-3 bottom-0 end-0`}
      style={{ zIndex: 11000 }}
    >
      <div
        className={`toast show toast-message ${
          visible ? "fade-in" : "fade-out"
        }`}
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
      >
        <div className={`toast-header ${getToastClass()} text-white`}>
          <span className="me-2">{getToastIcon()}</span>
          <strong className="me-auto">Notification</strong>
          <button
            type="button"
            className="btn-close btn-close-white"
            onClick={handleClose}
            aria-label="Close"
          ></button>
        </div>
        <div className="toast-body">{message}</div>
      </div>
    </div>
  );
};

// Toast Manager to handle multiple toasts
export const ToastManager = () => {
  const [toasts, setToasts] = useState([]);

  const showToast = (message, type = "success") => {
    const id = Date.now();
    setToasts([...toasts, { id, message, type }]);
    return id;
  };

  const removeToast = (id) => {
    setToasts(toasts.filter((toast) => toast.id !== id));
  };

  return {
    toasts,
    showToast,
    removeToast,
    ToastContainer: () => (
      <div
        className="toast-container position-fixed bottom-0 end-0 p-3"
        style={{ zIndex: 11000 }}
      >
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>
    ),
  };
};

export default Toast;
