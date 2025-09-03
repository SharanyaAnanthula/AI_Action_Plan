const express = require("express");
const {
  saveActionPlan,
  getAllPlans,
} = require("../controllers/ActionPlanController");

const router = express.Router();


router.post("/saveActionPlan", saveActionPlan);
router.get("/getAllPlans", getAllPlans);


module.exports = router;
