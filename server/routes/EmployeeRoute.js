const express = require('express');
const router = express.Router();
const { 
   
    getEmployees, 
    getManagersByFilters,
} = require('../controllers/EmployeeController');


router.post('/employees', getEmployees);
router.post('/managers-by-filters', getManagersByFilters);


module.exports = router;

