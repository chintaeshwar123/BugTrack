import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';

const TEST_SECRET = 'test_secret_at_least_32_characters_long_12345';

test('health endpoint returns ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('protected issues reject anonymous requests', async () => {
  const res = await request(app).get('/api/issues');
  assert.equal(res.status, 401);
});

test('protected routes reject malformed, expired, and non-ObjectId JWTs', async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;

  try {
    const malformedRes = await request(app)
      .get('/api/issues')
      .set('Authorization', 'Bearer not-a-jwt');
    assert.equal(malformedRes.status, 401);

    const expiredToken = jwt.sign({ sub: '507f1f77bcf86cd799439011' }, TEST_SECRET, {
      expiresIn: -10
    });
    const expiredRes = await request(app)
      .get('/api/issues')
      .set('Authorization', `Bearer ${expiredToken}`);
    assert.equal(expiredRes.status, 401);
    assert.match(expiredRes.body.message, /expired/i);

    const badSubToken = jwt.sign({ sub: 'not-an-object-id' }, TEST_SECRET, {
      expiresIn: '1h'
    });
    const badSubRes = await request(app)
      .get('/api/issues')
      .set('Authorization', `Bearer ${badSubToken}`);
    assert.equal(badSubRes.status, 401);
  } finally {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});

test('invalid registration and login payloads are rejected cleanly', async () => {
  const regRes = await request(app).post('/api/auth/register').send({});
  assert.equal(regRes.status, 400);

  const loginRes = await request(app).post('/api/auth/login').send({});
  assert.equal(loginRes.status, 400);
});

test('unknown route returns 404', async () => {
  const res = await request(app).get('/missing');
  assert.equal(res.status, 404);
});
