const AppError = require('../utils/AppError');

/**
 * Enforces role-based authorization using the MongoDB-backed req.user.role.
 * @param {...string} allowedRoles
 */
const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(
        `Access denied. Role '${req.user.role}' is not authorized for this action.`,
        403
      )
    );
  }

  return next();
};

module.exports = { authorizeRoles };
