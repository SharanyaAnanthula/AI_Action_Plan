const express = require("express");
const router = express.Router();
const {
  getSurveys,
  analyzeSurveyResponses,
} = require("../controllers/surveyController");

router.get("/getSurveys", getSurveys);
router.post("/survey-analysis/:survey_id", analyzeSurveyResponses);




module.exports = router;
