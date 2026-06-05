const User = require('../../models/User.model');
const Student = require('../../models/Student.model');
const Faculty = require('../../models/Faculty.model');
const { issueTokens } = require('../../services/auth/jwt.service');
const { setOTP } = require('../../services/auth/otp.service');
const { sendOTPEmail, sendWelcomeEmail } = require('../../services/notifications/email.service');
const { sendSuccess } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');

const signup = async (req, res, next) => {
  try {
    const { name, email, password, role, department, phone, rollNo, semester, batch, section, employeeId, designation } = req.body;

    const exists = await User.findOne({ email });
    if (exists) return next(new AppError('Email already registered', 400));

    const user = await User.create({ name, email, password, role, department, phone });

    // Create role-specific profile
    if (role === 'student') {
      if (!rollNo || !semester || !section) return next(new AppError('Roll number, semester and section required for students', 400));
      await Student.create({ user: user._id, rollNo, semester, section, batch });
    } else if (role === 'faculty') {
      if (!employeeId || !designation) return next(new AppError('Employee ID and designation required for faculty', 400));
      await Faculty.create({ user: user._id, employeeId, designation });
    }

    // Send OTP for email verification
    const otp = await setOTP(user);
    try { await sendOTPEmail(email, name, otp); } catch (_) {}

    sendSuccess(res, { userId: user._id, role: user.role }, 'Registration successful. Check email for OTP.', 201);
  } catch (err) {
    next(err);
  }
};

module.exports = { signup };
