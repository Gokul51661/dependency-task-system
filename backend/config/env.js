const dotenv = require('dotenv');

dotenv.config();

const env = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
};

const validateEnv = () => {
  if (!env.mongoUri) {
    throw new Error('MONGO_URI environment variable is required.');
  }
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required.');
  }
};

module.exports = { env, validateEnv };
