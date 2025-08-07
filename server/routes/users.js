const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// Validation rules
const updateProfileValidation = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Bio cannot be more than 500 characters'),
  body('phone')
    .optional()
    .matches(/^\+?[\d\s-()]+$/)
    .withMessage('Please provide a valid phone number'),
];

const updatePreferencesValidation = [
  body('emailNotifications')
    .optional()
    .isBoolean()
    .withMessage('Email notifications must be a boolean'),
  body('pushNotifications')
    .optional()
    .isBoolean()
    .withMessage('Push notifications must be a boolean'),
  body('theme')
    .optional()
    .isIn(['light', 'dark', 'auto'])
    .withMessage('Theme must be light, dark, or auto'),
  body('language')
    .optional()
    .isLength({ min: 2, max: 5 })
    .withMessage('Language code must be between 2 and 5 characters'),
];

// All routes require authentication
router.use(protect);

// Get current user profile
router.get('/me', userController.getMe);

// Update current user profile
router.put('/me', updateProfileValidation, validate, userController.updateMe);

// Update user preferences
router.put('/me/preferences', updatePreferencesValidation, validate, userController.updatePreferences);

// Upload avatar
router.post('/me/avatar', userController.uploadAvatar);

// Delete avatar
router.delete('/me/avatar', userController.deleteAvatar);

// Change password
router.put('/me/password', userController.changePassword);

// Get user audit log
router.get('/me/audit-log', userController.getAuditLog);

// Admin routes
router.use(authorize('admin', 'moderator'));

// Get all users
router.get('/', userController.getUsers);

// Get user by ID
router.get('/:id', userController.getUser);

// Update user (admin only)
router.put('/:id', authorize('admin'), userController.updateUser);

// Delete user (admin only)
router.delete('/:id', authorize('admin'), userController.deleteUser);

// Activate/deactivate user (admin only)
router.patch('/:id/status', authorize('admin'), userController.updateUserStatus);

// Get user statistics (admin only)
router.get('/:id/stats', authorize('admin'), userController.getUserStats);

module.exports = router; 