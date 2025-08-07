const User = require('../models/User');
const logger = require('../utils/logger');
const { getRedisClient } = require('../config/redis');
const emailService = require('../services/emailService');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

// @desc    Register user
// @route   POST /api/v1/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    const { email, password, firstName, lastName } = req.body;

    // Check if user exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists',
      });
    }

    // Create user
    const user = await User.create({
      email,
      password,
      firstName,
      lastName,
    });

    // Generate email verification token
    const verificationToken = user.getEmailVerificationToken();
    await user.save();

    // Send verification email
    await emailService.sendVerificationEmail(user.email, verificationToken);

    // Generate JWT token
    const token = user.getSignedJwtToken();

    // Log audit event
    user.logAuditEvent('register', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    });
    await user.save();

    res.status(201).json({
      success: true,
      message: 'User registered successfully. Please check your email for verification.',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
        },
        token,
      },
    });
  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password, deviceInfo } = req.body;

    // Check if user exists
    const user = await User.findByEmail(email).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check if account is locked
    if (user.isLocked()) {
      return res.status(423).json({
        success: false,
        message: 'Account is locked due to too many failed login attempts',
      });
    }

    // Check password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      // Increment login attempts
      await user.incLoginAttempts();
      
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts();

    // Update last login
    user.lastLogin = new Date();

    // Add device if provided
    if (deviceInfo) {
      user.addDevice({
        deviceId: deviceInfo.deviceId,
        deviceName: deviceInfo.deviceName,
        deviceType: deviceInfo.deviceType,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
    }

    // Log audit event
    user.logAuditEvent('login', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      deviceInfo,
    });

    await user.save();

    // Generate JWT token
    const token = user.getSignedJwtToken();

    // Store session in Redis
    try {
      const redisClient = getRedisClient();
      const sessionKey = `session:${user._id}:${crypto.randomBytes(16).toString('hex')}`;
      await redisClient.setEx(sessionKey, 24 * 60 * 60, JSON.stringify({
        userId: user._id,
        token,
        deviceInfo,
        createdAt: new Date(),
      }));
    } catch (redisError) {
      logger.warn('Redis session storage failed:', redisError);
    }

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          isEmailVerified: user.isEmailVerified,
          mfaEnabled: user.mfaEnabled,
        },
        token,
        requiresMFA: user.mfaEnabled,
      },
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Logout user
// @route   POST /api/v1/auth/logout
// @access  Private
const logout = async (req, res) => {
  try {
    // Log audit event
    req.user.logAuditEvent('logout', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    });
    await req.user.save();

    // Invalidate session in Redis
    try {
      const redisClient = getRedisClient();
      const token = req.headers.authorization.split(' ')[1];
      const sessionKey = `session:${req.user._id}:${token}`;
      await redisClient.del(sessionKey);
    } catch (redisError) {
      logger.warn('Redis session invalidation failed:', redisError);
    }

    res.json({
      success: true,
      message: 'Logout successful',
    });
  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Setup MFA
// @route   POST /api/v1/auth/setup-mfa
// @access  Private
const setupMFA = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+mfaSecret');

    if (user.mfaEnabled) {
      return res.status(400).json({
        success: false,
        message: 'MFA is already enabled',
      });
    }

    // Generate MFA secret
    const secret = user.generateMFASecret();
    
    // Generate backup codes
    const backupCodes = user.generateBackupCodes();

    await user.save();

    // Generate QR code
    const otpauthUrl = speakeasy.otpauthURL({
      secret: secret,
      label: user.email,
      issuer: 'MERN Interview App',
      algorithm: 'sha1',
    });

    const qrCode = await QRCode.toDataURL(otpauthUrl);

    res.json({
      success: true,
      message: 'MFA setup successful',
      data: {
        secret,
        qrCode,
        backupCodes: backupCodes.map(code => code.code),
      },
    });
  } catch (error) {
    logger.error('MFA setup error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Verify MFA
// @route   POST /api/v1/auth/verify-mfa
// @access  Private
const verifyMFA = async (req, res) => {
  try {
    const { token } = req.body;
    const user = await User.findById(req.user._id).select('+mfaSecret');

    if (!user.mfaEnabled) {
      return res.status(400).json({
        success: false,
        message: 'MFA is not enabled',
      });
    }

    // Verify token
    const verified = speakeasy.totp.verify({
      secret: user.mfaSecret,
      encoding: 'base32',
      token: token,
      window: 2, // Allow 2 time steps in case of clock skew
    });

    if (!verified) {
      return res.status(400).json({
        success: false,
        message: 'Invalid MFA token',
      });
    }

    res.json({
      success: true,
      message: 'MFA verification successful',
    });
  } catch (error) {
    logger.error('MFA verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Enable MFA
// @route   POST /api/v1/auth/enable-2fa
// @access  Private
const enable2FA = async (req, res) => {
  try {
    const { token } = req.body;
    const user = await User.findById(req.user._id).select('+mfaSecret');

    if (user.mfaEnabled) {
      return res.status(400).json({
        success: false,
        message: 'MFA is already enabled',
      });
    }

    // Verify token
    const verified = speakeasy.totp.verify({
      secret: user.mfaSecret,
      encoding: 'base32',
      token: token,
      window: 2,
    });

    if (!verified) {
      return res.status(400).json({
        success: false,
        message: 'Invalid MFA token',
      });
    }

    // Enable MFA
    user.mfaEnabled = true;
    await user.save();

    // Log audit event
    user.logAuditEvent('mfa_enabled', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    });
    await user.save();

    res.json({
      success: true,
      message: 'MFA enabled successfully',
    });
  } catch (error) {
    logger.error('Enable 2FA error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Disable MFA
// @route   POST /api/v1/auth/disable-2fa
// @access  Private
const disable2FA = async (req, res) => {
  try {
    const { password } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    // Verify password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid password',
      });
    }

    // Disable MFA
    user.mfaEnabled = false;
    user.mfaSecret = undefined;
    user.backupCodes = [];
    await user.save();

    // Log audit event
    user.logAuditEvent('mfa_disabled', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    });
    await user.save();

    res.json({
      success: true,
      message: 'MFA disabled successfully',
    });
  } catch (error) {
    logger.error('Disable 2FA error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Forgot password
// @route   POST /api/v1/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findByEmail(email);
    if (!user) {
      // Don't reveal if user exists or not
      return res.json({
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent.',
      });
    }

    // Generate reset token
    const resetToken = user.getPasswordResetToken();
    await user.save();

    // Send reset email
    await emailService.sendPasswordResetEmail(user.email, resetToken);

    res.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
  } catch (error) {
    logger.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Reset password
// @route   POST /api/v1/auth/reset-password
// @access  Public
const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    // Get hashed token
    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      passwordResetToken: resetPasswordToken,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token',
      });
    }

    // Set new password
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    // Log audit event
    user.logAuditEvent('password_change', {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      method: 'reset',
    });
    await user.save();

    res.json({
      success: true,
      message: 'Password reset successful',
    });
  } catch (error) {
    logger.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Get user devices
// @route   GET /api/v1/auth/devices
// @access  Private
const getDevices = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    res.json({
      success: true,
      data: user.devices,
    });
  } catch (error) {
    logger.error('Get devices error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// @desc    Remove device
// @route   DELETE /api/v1/auth/devices/:deviceId
// @access  Private
const removeDevice = async (req, res) => {
  try {
    const { deviceId } = req.params;
    const user = await User.findById(req.user._id);

    user.devices = user.devices.filter(device => device.deviceId !== deviceId);
    await user.save();

    res.json({
      success: true,
      message: 'Device removed successfully',
    });
  } catch (error) {
    logger.error('Remove device error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

// Placeholder functions for other routes
const refreshToken = async (req, res) => {
  // Implementation for token refresh
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const verifyEmail = async (req, res) => {
  // Implementation for email verification
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const resendVerification = async (req, res) => {
  // Implementation for resending verification
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const disableMFA = async (req, res) => {
  // Implementation for disabling MFA
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const generateBackupCodes = async (req, res) => {
  // Implementation for generating backup codes
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const verifyBackupCode = async (req, res) => {
  // Implementation for verifying backup codes
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const googleLogin = async (req, res) => {
  // Implementation for Google login
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const facebookLogin = async (req, res) => {
  // Implementation for Facebook login
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const githubLogin = async (req, res) => {
  // Implementation for GitHub login
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const trustDevice = async (req, res) => {
  // Implementation for trusting device
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const getSessions = async (req, res) => {
  // Implementation for getting sessions
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const revokeSession = async (req, res) => {
  // Implementation for revoking session
  res.status(501).json({ success: false, message: 'Not implemented' });
};

const changePassword = async (req, res) => {
  // Implementation for changing password
  res.status(501).json({ success: false, message: 'Not implemented' });
};

module.exports = {
  register,
  login,
  logout,
  refreshToken,
  verifyEmail,
  resendVerification,
  setupMFA,
  verifyMFA,
  disableMFA,
  generateBackupCodes,
  verifyBackupCode,
  googleLogin,
  facebookLogin,
  githubLogin,
  getDevices,
  removeDevice,
  trustDevice,
  getSessions,
  revokeSession,
  changePassword,
  forgotPassword,
  resetPassword,
  enable2FA,
  disable2FA,
}; 