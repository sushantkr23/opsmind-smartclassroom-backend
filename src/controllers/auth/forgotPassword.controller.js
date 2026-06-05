const crypto = require('crypto');
const User = require('../../models/User.model');
const { setOTP, verifyOTP, clearOTP } = require('../../services/auth/otp.service');
const { sendOTPEmail } = require('../../services/notifications/email.service');
const { sendSuccess } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return next(new AppError('No account with that email', 404));

    const otp = await setOTP(user);
    await sendOTPEmail(email, user.name, otp);
    sendSuccess(res, {}, 'Password reset OTP sent to email');
  } catch (err) { next(err); }
};

const resetPassword = async (req, res, next) => {
  try {
    const { email, otp, password } = req.body;
    const user = await User.findOne({ email }).select('+otp +otpExpiry +password');
    if (!user) return next(new AppError('User not found', 404));

    if (!verifyOTP(user, otp)) return next(new AppError('Invalid or expired OTP', 400));

    user.password = password;
    user.passwordChangedAt = new Date();
    await clearOTP(user);

    sendSuccess(res, {}, 'Password reset successful');
  } catch (err) { next(err); }
};

module.exports = { forgotPassword, resetPassword };
