const jwt = require('jsonwebtoken');
const { User, USER_ROLES } = require('../models/User');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');

const generateToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const registerUser = async ({ name, email, password, role }) => {
  if (!name || !email || !password || !role) {
    throw new AppError('Name, email, password, and role are required.', 400);
  }

  const normalizedRole = String(role).toUpperCase().trim();
  if (!USER_ROLES.includes(normalizedRole)) {
    throw new AppError('Role must be either CREATOR or EXECUTOR.', 400);
  }

  if (String(password).length < 6) {
    throw new AppError('Password must be at least 6 characters long.', 400);
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password,
    role: normalizedRole,
  });

  const token = generateToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
};

const loginUser = async ({ email, password }) => {
  if (!email || !password) {
    throw new AppError('Email and password are required.', 400);
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = generateToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
};

module.exports = {
  registerUser,
  loginUser,
  sanitizeUser,
};
