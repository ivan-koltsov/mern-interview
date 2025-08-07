const express = require('express');
const { body } = require('express-validator');
const orderController = require('../controllers/orderController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// Validation rules
const createOrderValidation = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('Order must contain at least one item'),
  body('items.*.productId')
    .isMongoId()
    .withMessage('Invalid product ID'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  body('shippingAddress')
    .isObject()
    .withMessage('Shipping address is required'),
  body('shippingAddress.street')
    .trim()
    .notEmpty()
    .withMessage('Street address is required'),
  body('shippingAddress.city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  body('shippingAddress.state')
    .trim()
    .notEmpty()
    .withMessage('State is required'),
  body('shippingAddress.zipCode')
    .trim()
    .notEmpty()
    .withMessage('ZIP code is required'),
  body('shippingAddress.country')
    .trim()
    .notEmpty()
    .withMessage('Country is required'),
];

const updateOrderValidation = [
  body('status')
    .optional()
    .isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled'])
    .withMessage('Invalid order status'),
  body('trackingNumber')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Tracking number cannot be empty'),
];

// All routes require authentication
router.use(protect);

// User order routes
router.get('/my-orders', orderController.getMyOrders);
router.get('/my-orders/:id', orderController.getMyOrder);
router.post('/', createOrderValidation, validate, orderController.createOrder);
router.post('/:id/cancel', orderController.cancelOrder);
router.post('/:id/return', orderController.requestReturn);

// Payment routes
router.post('/:id/payment', orderController.processPayment);
router.post('/:id/payment/confirm', orderController.confirmPayment);
router.post('/:id/payment/refund', orderController.processRefund);

// Admin routes
router.use(authorize('admin'));

// Order management
router.get('/', orderController.getOrders);
router.get('/:id', orderController.getOrder);
router.put('/:id', updateOrderValidation, validate, orderController.updateOrder);
router.delete('/:id', orderController.deleteOrder);

// Order status management
router.patch('/:id/status', orderController.updateOrderStatus);
router.post('/:id/ship', orderController.shipOrder);
router.post('/:id/deliver', orderController.deliverOrder);

// Order analytics
router.get('/analytics/overview', orderController.getOrderAnalytics);
router.get('/analytics/revenue', orderController.getRevenueAnalytics);
router.get('/analytics/top-customers', orderController.getTopCustomers);

// Bulk operations
router.post('/bulk/status-update', orderController.bulkUpdateStatus);
router.post('/bulk/export', orderController.exportOrders);

module.exports = router; 