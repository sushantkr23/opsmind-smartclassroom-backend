const { generateAccessToken, generateRefreshToken, verifyToken } = require('../../utils/generateToken');
const User = require('../../models/User.model');
const AppError = require('../../utils/errorHandler');

const issueTokens = async (user, res) => {
  const accessToken = generateAccessToken(user._id, user.role);
  const refreshToken = generateRefreshToken(user._id);

  user.refreshToken = refreshToken;
  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  const cookieOpts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  };

  res.cookie('accessToken', accessToken, { ...cookieOpts, maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.cookie('refreshToken', refreshToken, cookieOpts);

  return { accessToken, refreshToken };
};

const refreshAccessToken = async (refreshToken) => {
  const decoded = verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET);
  const user = await User.findById(decoded.id).select('+refreshToken');
  if (!user || user.refreshToken !== refreshToken) throw new AppError('Invalid refresh token', 401);
  return generateAccessToken(user._id, user.role);
};

module.exports = { issueTokens, refreshAccessToken };
