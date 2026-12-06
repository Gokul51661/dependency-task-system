const request = require('supertest');
require('./setup');
const app = require('../app');
const { User } = require('../models/User');

describe('Authentication & JWT APIs', () => {
  test('1. User can register successfully with hashed password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Creator',
      email: 'alice@example.com',
      password: 'password123',
      role: 'CREATOR',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('CREATOR');
    expect(res.body.data.user.password).toBeUndefined();

    const dbUser = await User.findOne({ email: 'alice@example.com' }).select('+password');
    expect(dbUser).not.toBeNull();
    expect(dbUser.password).not.toBe('password123');
  });

  test('2. Duplicate email registration is rejected', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'dup@example.com',
      password: 'password123',
      role: 'CREATOR',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Again',
      email: 'dup@example.com',
      password: 'password123',
      role: 'EXECUTOR',
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('3. User can log in successfully and access /api/auth/me', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Executor',
      email: 'bob@example.com',
      password: 'secret123',
      role: 'EXECUTOR',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'secret123',
    });

    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.token).toBeDefined();

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);

    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.data.user.email).toBe('bob@example.com');
    expect(meRes.body.data.user.role).toBe('EXECUTOR');
  });

  test('4. Invalid or missing JWT is rejected', async () => {
    const missingRes = await request(app).get('/api/auth/me');
    expect(missingRes.statusCode).toBe(401);

    const invalidRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidRes.statusCode).toBe(401);
    expect(invalidRes.body.success).toBe(false);
  });

  test('5. Health endpoint returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.db).toBe('connected');
  });
});
