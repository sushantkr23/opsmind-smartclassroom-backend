const User = require('../../models/User.model');
const { issueTokens } = require('../../services/auth/jwt.service');
const { sendSuccess } = require('../../utils/responseHandler');
const AppError = require('../../utils/errorHandler');

const login = async (req, res, next) => {
  try {
    const { email, password, role } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError('Invalid email or password', 401));
    }
    if (role && user.role !== role) return next(new AppError('Invalid role for this account', 403));
    if (user.status === 'suspended') return next(new AppError('Account suspended. Contact admin.', 403));

    const { accessToken } = await issueTokens(user, res);

    const userData = { id: user._id, name: user.name, email: user.email, role: user.role, department: user.department, avatar: user.avatar, isEmailVerified: user.isEmailVerified };

    sendSuccess(res, { user: userData, accessToken }, 'Login successful');
  } catch (err) {
    next(err);
  }
};

module.exports = { login };
