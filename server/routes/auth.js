const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { rateLimitAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// Validation rules
const registerValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('First name must be between 2 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Last name must be between 2 and 50 characters'),
];

const loginValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
];

const passwordResetValidation = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),
];

const passwordResetConfirmValidation = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
];

const mfaValidation = [
  body('token')
    .isLength({ min: 6, max: 6 })
    .withMessage('MFA token must be 6 digits')
    .isNumeric()
    .withMessage('MFA token must be numeric'),
];

// Routes
router.post('/register', registerValidation, validate, authController.register);
router.post('/login', loginValidation, validate, rateLimitAuth, authController.login);
router.post('/logout', authController.logout);
router.post('/refresh-token', authController.refreshToken);

// Password reset
router.post('/forgot-password', passwordResetValidation, validate, authController.forgotPassword);
router.post('/reset-password', passwordResetConfirmValidation, validate, authController.resetPassword);

// Email verification
router.post('/verify-email', authController.verifyEmail);
router.post('/resend-verification', authController.resendVerification);

// MFA (Multi-Factor Authentication)
router.post('/setup-mfa', authController.setupMFA);
router.post('/verify-mfa', mfaValidation, validate, authController.verifyMFA);
router.post('/disable-mfa', authController.disableMFA);
router.post('/generate-backup-codes', authController.generateBackupCodes);
router.post('/verify-backup-code', authController.verifyBackupCode);

// Social login
router.post('/google', authController.googleLogin);
router.post('/facebook', authController.facebookLogin);
router.post('/github', authController.githubLogin);

// Device management
router.get('/devices', authController.getDevices);
router.delete('/devices/:deviceId', authController.removeDevice);
router.post('/devices/trust/:deviceId', authController.trustDevice);

// Session management
router.get('/sessions', authController.getSessions);
router.delete('/sessions/:sessionId', authController.revokeSession);

// Security
router.post('/change-password', authController.changePassword);
router.post('/enable-2fa', authController.enable2FA);
router.post('/disable-2fa', authController.disable2FA);

module.exports = router; 