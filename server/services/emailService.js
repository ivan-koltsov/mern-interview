const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_PORT === '465', // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

// Send verification email
const sendVerificationEmail = async (email, token) => {
  try {
    const transporter = createTransporter();
    
    const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
    
    const mailOptions = {
      from: `"MERN Interview App" <${process.env.SMTP_USER}>`,
      to: email,
      subject: 'Verify Your Email Address',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome to MERN Interview App!</h2>
          <p>Thank you for registering. Please verify your email address by clicking the button below:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}" 
               style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Verify Email Address
            </a>
          </div>
          <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #666;">${verificationUrl}</p>
          <p>This link will expire in 24 hours.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            If you didn't create an account, you can safely ignore this email.
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    logger.info(`Verification email sent to ${email}`);
  } catch (error) {
    logger.error('Error sending verification email:', error);
    throw error;
  }
};

// Send password reset email
const sendPasswordResetEmail = async (email, token) => {
  try {
    const transporter = createTransporter();
    
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    
    const mailOptions = {
      from: `"MERN Interview App" <${process.env.SMTP_USER}>`,
      to: email,
      subject: 'Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>You requested a password reset for your account. Click the button below to reset your password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" 
               style="background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Reset Password
            </a>
          </div>
          <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #666;">${resetUrl}</p>
          <p>This link will expire in 10 minutes.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            If you didn't request a password reset, you can safely ignore this email.
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    logger.info(`Password reset email sent to ${email}`);
  } catch (error) {
    logger.error('Error sending password reset email:', error);
    throw error;
  }
};

// Send welcome email
const sendWelcomeEmail = async (email, firstName) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"MERN Interview App" <${process.env.SMTP_USER}>`,
      to: email,
      subject: 'Welcome to MERN Interview App!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Welcome, ${firstName}!</h2>
          <p>Thank you for joining MERN Interview App. Your account has been successfully created and verified.</p>
          <p>You can now:</p>
          <ul>
            <li>Complete your profile</li>
            <li>Explore our features</li>
            <li>Set up two-factor authentication for enhanced security</li>
            <li>Connect with other users</li>
          </ul>
          <p>If you have any questions, feel free to contact our support team.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            Thank you for choosing MERN Interview App!
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    logger.info(`Welcome email sent to ${email}`);
  } catch (error) {
    logger.error('Error sending welcome email:', error);
    throw error;
  }
};

// Send security alert email
const sendSecurityAlertEmail = async (email, alertType, details) => {
  try {
    const transporter = createTransporter();
    
    let subject, content;
    
    switch (alertType) {
      case 'login_attempt':
        subject = 'New Login Attempt Detected';
        content = `
          <p>A new login attempt was detected for your account.</p>
          <p><strong>Details:</strong></p>
          <ul>
            <li>Time: ${details.timestamp}</li>
            <li>IP Address: ${details.ipAddress}</li>
            <li>Device: ${details.userAgent}</li>
          </ul>
          <p>If this was you, you can safely ignore this email. If not, please change your password immediately.</p>
        `;
        break;
      
      case 'password_changed':
        subject = 'Password Changed Successfully';
        content = `
          <p>Your password has been successfully changed.</p>
          <p><strong>Details:</strong></p>
          <ul>
            <li>Time: ${details.timestamp}</li>
            <li>IP Address: ${details.ipAddress}</li>
          </ul>
          <p>If you didn't change your password, please contact support immediately.</p>
        `;
        break;
      
      case 'mfa_enabled':
        subject = 'Two-Factor Authentication Enabled';
        content = `
          <p>Two-factor authentication has been enabled for your account.</p>
          <p><strong>Details:</strong></p>
          <ul>
            <li>Time: ${details.timestamp}</li>
            <li>IP Address: ${details.ipAddress}</li>
          </ul>
          <p>Your account is now more secure!</p>
        `;
        break;
      
      default:
        subject = 'Security Alert';
        content = `<p>A security event has occurred with your account.</p>`;
    }
    
    const mailOptions = {
      from: `"MERN Interview App" <${process.env.SMTP_USER}>`,
      to: email,
      subject: subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Security Alert</h2>
          ${content}
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            This is an automated security notification from MERN Interview App.
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    logger.info(`Security alert email sent to ${email}`);
  } catch (error) {
    logger.error('Error sending security alert email:', error);
    throw error;
  }
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
  sendSecurityAlertEmail,
}; 