const express = require('express');
const { body } = require('express-validator');
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// All routes require admin authentication
router.use(protect);
router.use(authorize('admin'));

// Validation rules
const createUserValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('role')
    .isIn(['user', 'admin', 'moderator'])
    .withMessage('Invalid role'),
];

const updateSystemSettingsValidation = [
  body('maintenanceMode')
    .optional()
    .isBoolean()
    .withMessage('Maintenance mode must be a boolean'),
  body('registrationEnabled')
    .optional()
    .isBoolean()
    .withMessage('Registration enabled must be a boolean'),
  body('maxFileSize')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Max file size must be between 1 and 100 MB'),
  body('sessionTimeout')
    .optional()
    .isInt({ min: 15, max: 1440 })
    .withMessage('Session timeout must be between 15 and 1440 minutes'),
];

// Dashboard
router.get('/dashboard', adminController.getDashboard);

// User management
router.get('/users', adminController.getUsers);
router.post('/users', createUserValidation, validate, adminController.createUser);
router.get('/users/:id', adminController.getUser);
router.put('/users/:id', adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.post('/users/:id/reset-password', adminController.resetUserPassword);

// System settings
router.get('/settings', adminController.getSystemSettings);
router.put('/settings', updateSystemSettingsValidation, validate, adminController.updateSystemSettings);

// Analytics
router.get('/analytics/overview', adminController.getAnalyticsOverview);
router.get('/analytics/users', adminController.getUserAnalytics);
router.get('/analytics/orders', adminController.getOrderAnalytics);
router.get('/analytics/products', adminController.getProductAnalytics);
router.get('/analytics/revenue', adminController.getRevenueAnalytics);

// Reports
router.get('/reports/users', adminController.generateUserReport);
router.get('/reports/orders', adminController.generateOrderReport);
router.get('/reports/products', adminController.generateProductReport);
router.get('/reports/revenue', adminController.generateRevenueReport);

// System logs
router.get('/logs/errors', adminController.getErrorLogs);
router.get('/logs/access', adminController.getAccessLogs);
router.get('/logs/security', adminController.getSecurityLogs);

// Backup and maintenance
router.post('/backup', adminController.createBackup);
router.get('/backup/list', adminController.getBackups);
router.post('/backup/restore/:id', adminController.restoreBackup);
router.delete('/backup/:id', adminController.deleteBackup);

// System health
router.get('/health', adminController.getSystemHealth);
router.get('/health/database', adminController.getDatabaseHealth);
router.get('/health/redis', adminController.getRedisHealth);
router.get('/health/storage', adminController.getStorageHealth);

// Notifications
router.post('/notifications', adminController.sendNotification);
router.get('/notifications', adminController.getNotifications);
router.delete('/notifications/:id', adminController.deleteNotification);

// Security
router.get('/security/audit', adminController.getSecurityAudit);
router.get('/security/suspicious-activity', adminController.getSuspiciousActivity);
router.post('/security/block-ip', adminController.blockIP);
router.post('/security/unblock-ip', adminController.unblockIP);

// API management
router.get('/api/keys', adminController.getAPIKeys);
router.post('/api/keys', adminController.createAPIKey);
router.delete('/api/keys/:id', adminController.deleteAPIKey);
router.get('/api/usage', adminController.getAPIUsage);

module.exports = router; 