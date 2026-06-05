const User = require('../../models/User.model');
const { setOTP, verifyOTP, clearOTP } = require('../../services/auth/otp.service');
const { sendOTPEmail } = require('../../services/notifications/email.service');
const { sendSuccess } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');

const verifyOTPController = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const user = await User.findOne({ email }).select('+otp +otpExpiry');
    if (!user) return next(new AppError('User not found', 404));

    if (!verifyOTP(user, otp)) return next(new AppError('Invalid or expired OTP', 400));

    user.isEmailVerified = true;
    await clearOTP(user);

    sendSuccess(res, {}, 'Email verified successfully');
  } catch (err) { next(err); }
};

const resendOTP = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return next(new AppError('User not found', 404));

    const otp = await setOTP(user);
    await sendOTPEmail(email, user.name, otp);
    sendSuccess(res, {}, 'OTP sent to email');
  } catch (err) { next(err); }
};

module.exports = { verifyOTPController, resendOTP };
