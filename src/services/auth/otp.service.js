const crypto = require('crypto');
const { OTP_LENGTH } = require('../../utils/constants');

const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString();
};

const setOTP = async (user) => {
  const otp = generateOTP();
  user.otp = otp;
  user.otpExpiry = new Date(Date.now() + (process.env.OTP_EXPIRE || 10) * 60 * 1000);
  await user.save({ validateBeforeSave: false });
  return otp;
};

const verifyOTP = (user, otp) => {
  if (!user.otp || !user.otpExpiry) return false;
  if (user.otpExpiry < new Date()) return false;
  return user.otp === otp;
};

const clearOTP = async (user) => {
  user.otp = undefined;
  user.otpExpiry = undefined;
  await user.save({ validateBeforeSave: false });
};

module.exports = { generateOTP, setOTP, verifyOTP, clearOTP };
