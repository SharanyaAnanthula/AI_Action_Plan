const mongoose = require("mongoose");

const employeeSchema = new mongoose.Schema(
  {
    firstname: {
      type: String,
      required: true,
    },
    lastname: {
      type: String,
      required: true,
    },
    manager_id: {
      type: String,
      default: null,
    },
    department_id: {
      type: String,
      required: true,
    },
    designation_id: {
      type: String,
      required: true,
    },
    office_location_id: {
      type: String,
      required: true,
    },
    division_id: {
      type: String,
      required: true,
    },
    business_unit_id: {
      type: String,
      required: true,
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
      required: true,
    },
    emp_type_id: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      required: true,
    },
    user_id: {
      type: String,
      required: true,
      unique: true,
    },
    parent_company_name: {
      type: String,
      required: true,
    },
    division_name: {
      type: String,
      required: true,
    },
    designation: {
      type: String,
      required: true,
    },
    band: {
      type: String,
      default: "N.A.",
    },
    grade: {
      type: String,
      default: "N.A.",
    },
    manager_name: {
      type: String,
      default: null,
    },
    business_unit: {
      type: String,
      required: true,
    },
    office_location: {
      type: String,
      required: true,
    },
    employee_no: {
      type: String,
      required: true,
      unique: true,
    },
    dob: {
      type: Number,
      required: true,
    },
    dob_key: {
      type: String,
      required: true,
    },
    doj: {
      type: Number,
      required: true,
    },
    doj_key: {
      type: String,
      required: true,
    },
    business_unit_head: {
      type: String,
      required: true,
    },
    functional_head: {
      type: String,
      default: "N.A.",
    },
    hod: {
      type: String,
      default: null,
    },
    hrbp: {
      type: String,
      default: null,
    },
    department_hierarchy: {
      type: Array,
      default: [],
    },
    working_email: {
      type: String,
      required: true,
    },
    personal_email: {
      type: String,
      required: true,
    },
    department_name: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Employees", employeeSchema);
