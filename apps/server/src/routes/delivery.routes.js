const express = require('express');
const { createDelivery, getDeliveries, acceptDelivery, completeDelivery } = require('../controllers/delivery.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const router = express.Router();

// Only BUSINESS role can create deliveries
router.post('/', authenticate, authorize(['BUSINESS']), createDelivery);

// View deliveries related to the user
router.get('/', authenticate, getDeliveries);

// Agent can accept a pending delivery
router.post('/:id/accept', authenticate, authorize(['AGENT']), acceptDelivery);

// Agent can complete their assigned delivery
router.post('/:id/complete', authenticate, authorize(['AGENT']), completeDelivery);

module.exports = router;
