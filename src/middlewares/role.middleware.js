const AppError = require('../utils/errorHandler');

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new AppError(`Role '${req.user.role}' is not authorized`, 403));
  }
  next();
};

module.exports = { authorize };
