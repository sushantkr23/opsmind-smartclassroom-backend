const express = require('express');
const router = express.Router();
const { signup } = require('../controllers/auth/signup.controller');
const { login } = require('../controllers/auth/login.controller');
const { verifyOTPController, resendOTP } = require('../controllers/auth/otp.controller');
const { forgotPassword, resetPassword } = require('../controllers/auth/forgotPassword.controller');
const { protect } = require('../middlewares/auth.middleware');
const { validateLogin, validateSignup } = require('../utils/validators');
const { validate } = require('../middlewares/validation.middleware');
const { refreshAccessToken } = require('../services/auth/jwt.service');
const { sendSuccess } = require('../utils/responseHandler');
const AppError = require('../utils/errorHandler');
const User = require('../models/User.model');
const { uploadImage } = require('../middlewares/upload.middleware');
const { uploadToCloudinary } = require('../services/cloud/cloudinary.service');
const { authRateLimiter } = require('../middlewares/rateLimiter.middleware');

router.post('/signup', authRateLimiter, validateSignup, validate, signup);
router.post('/login', authRateLimiter, validateLogin, validate, login);
router.post('/verify-otp', verifyOTPController);
router.post('/resend-otp', resendOTP);
router.post('/forgot-password', authRateLimiter, forgotPassword);
router.post('/reset-password', resetPassword);

router.post('/logout', protect, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { refreshToken: null });
    res.clearCookie('accessToken');
    res.clearCookie('refreshToken');
    sendSuccess(res, {}, 'Logged out successfully');
  } catch (err) { next(err); }
});

router.post('/refresh-token', async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
    if (!refreshToken) return next(new AppError('Refresh token required', 401));
    const accessToken = await refreshAccessToken(refreshToken);
    sendSuccess(res, { accessToken }, 'Token refreshed');
  } catch (err) { next(err); }
});

router.get('/profile', protect, async (req, res, next) => {
  try {
    sendSuccess(res, { user: req.user }, 'Profile fetched');
  } catch (err) { next(err); }
});

router.put('/profile', protect, uploadImage.single('avatar'), async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name) updates.name = req.body.name;
    if (req.body.phone) updates.phone = req.body.phone;
    if (req.file) {
      const result = await uploadToCloudinary(req.file.path, 'avatars', 'image');
      updates.avatar = result.url;
    }
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    sendSuccess(res, { user }, 'Profile updated');
  } catch (err) { next(err); }
});

module.exports = router;
