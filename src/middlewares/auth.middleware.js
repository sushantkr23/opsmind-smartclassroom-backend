const { verifyToken } = require('../utils/generateToken');
const User = require('../models/User.model');
const AppError = require('../utils/errorHandler');

const protect = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization?.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }
    if (!token) return next(new AppError('Not authenticated', 401));

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id).select('-password -refreshToken -otp -otpExpiry');
    if (!user) return next(new AppError('User not found', 401));
    if (user.status === 'suspended') return next(new AppError('Account suspended', 403));
    if (user.changedPasswordAfter(decoded.iat)) return next(new AppError('Password changed. Please login again', 401));

    req.user = user;
    next();
  } catch (err) {
    next(new AppError('Invalid token', 401));
  }
};

module.exports = { protect };
