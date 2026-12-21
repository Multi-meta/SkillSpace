const express = require('express');
const controller = require('../controllers/trackController');
const router = express.Router();
router.get('/companies', controller.listCompanies);
router.get('/companies/:tag', controller.getCompany);
module.exports = router;
