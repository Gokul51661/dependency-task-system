const jwt = require('jsonwebtoken');
const { User } = require('../models/User');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Verifies the Bearer JWT token and loads the authoritative user record from MongoDB.
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required. Please provide a valid token.', 401));
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return next(new AppError('Authentication required. Token is missing.', 401));
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return next(new AppError('User associated with this token no longer exists.', 401));
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired authentication token.', 401));
    }
    return next(error);
  }
};

module.exports = { authenticate };
