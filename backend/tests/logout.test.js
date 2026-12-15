import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { app } from '../src/index.js';

vi.mock('../src/config/supabase.js', () => ({ default: {} }));

const uri = process.env.TEST_MONGO_URI;
beforeAll(async () => {
  vi.stubEnv('JWT_ACCESS_SECRET', randomUUID());
  vi.stubEnv('JWT_REFRESH_SECRET', randomUUID());
  if (uri) await mongoose.connect(uri, { dbName: 'logout_' + randomUUID() });
});
afterAll(async () => {
  vi.unstubAllEnvs();
  if (uri && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

it.skipIf(!uri)(
  'revokes both tokens while preserving another login',
  async () => {
    const user = { username: 'logouttest', password: randomUUID() };
    await request(app).post('/auth/register').send(user).expect(201);
    const login = () => request(app).post('/auth/login').send(user).expect(201);
    const first = await login();
    const second = await login();
    const cookie = first.headers['set-cookie'][0].split(';')[0];
    const access = (token) =>
      request(app).get('/protected').auth(token, { type: 'bearer' });
    const refresh = () =>
      request(app).post('/auth/refresh').set('Cookie', cookie);
    await access(first.body.accessToken).expect(200);
    const renewed = await refresh().expect(200);
    const result = await request(app)
      .post('/auth/logout')
      .set('Cookie', cookie)
      .expect(204);
    expect(result.headers['set-cookie'][0]).toMatch(/^jwt=;.*Expires=.*1970/);
    await access(first.body.accessToken).expect(401);
    await access(renewed.body.accessToken).expect(401);
    await refresh().expect(401);
    await request(app).post('/auth/logout').set('Cookie', cookie).expect(204);
    await access(second.body.accessToken).expect(200);
    await request(app)
      .post('/auth/logout')
      .auth(second.body.accessToken, { type: 'bearer' })
      .expect(204);
    await access(second.body.accessToken).expect(401);
  }
);
