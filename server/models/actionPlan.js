const mongoose = require("mongoose");


const actionPlanSchema = new mongoose.Schema({
  title: { type: String, required: true },
  Description: { type: String },
  Objective: { type: String },
  Segment: { type: String, default: "All" },
  Tags: [{ type: String }], 
  SegmentCharacteristics: [{type: String}], 
  surveyId: { type: String },
  assignedTo: [{ type: Object }],
  SegmentFilters: {type: Object},
  steps: [
    {
      title: String,
      description: String,
    },
  ],
 
}
, {
    timestamps: true,
  });

const ActionPlan = mongoose.model(
  "ActionPlan",
  actionPlanSchema,
  "action_plans"
);
module.exports = {
  ActionPlan,
};
