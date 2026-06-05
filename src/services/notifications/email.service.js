const nodemailer = require('nodemailer');
const logger = require('../../utils/logger');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to, subject, html, text,
    });
    logger.info(`Email sent to ${to}: ${subject}`);
  } catch (err) {
    logger.error(`Email failed to ${to}: ${err.message}`);
    throw err;
  }
};

const sendOTPEmail = (to, name, otp) => sendEmail({
  to, subject: 'OPSMIND - OTP Verification',
  html: `<h2>Hello ${name},</h2><p>Your OTP is: <strong>${otp}</strong></p><p>Valid for ${process.env.OTP_EXPIRE || 10} minutes.</p>`,
});

const sendWelcomeEmail = (to, name, role) => sendEmail({
  to, subject: 'Welcome to OPSMIND SmartClass AI',
  html: `<h2>Welcome, ${name}!</h2><p>Your ${role} account has been created. Start your learning journey today.</p>`,
});

const sendPasswordResetEmail = (to, name, resetUrl) => sendEmail({
  to, subject: 'OPSMIND - Password Reset',
  html: `<h2>Hello ${name},</h2><p>Reset your password: <a href="${resetUrl}">${resetUrl}</a></p><p>Expires in 10 minutes.</p>`,
});

const sendAssignmentNotificationEmail = (to, name, assignmentTitle, dueDate) => sendEmail({
  to, subject: `New Assignment: ${assignmentTitle}`,
  html: `<h2>Hello ${name},</h2><p>New assignment "<strong>${assignmentTitle}</strong>" due: ${new Date(dueDate).toLocaleDateString()}</p>`,
});

module.exports = { sendEmail, sendOTPEmail, sendWelcomeEmail, sendPasswordResetEmail, sendAssignmentNotificationEmail };
