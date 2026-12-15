import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { app } from '../src/index.js';
import Folders from '../src/models/Folders.js';
import Files from '../src/models/Files.js';

const upload = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock('../src/config/supabase.js', () => ({
  default: { storage: { from: () => ({ upload }) } },
}));

const uri = process.env.TEST_MONGO_URI;
beforeAll(async () => {
  vi.stubEnv('JWT_ACCESS_SECRET', randomUUID());
  vi.stubEnv('JWT_REFRESH_SECRET', randomUUID());
  vi.stubEnv('HOME', 'home');
  if (uri) await mongoose.connect(uri, { dbName: 'folders_' + randomUUID() });
});
afterAll(async () => {
  vi.unstubAllEnvs();
  if (uri && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

async function login(username) {
  const user = { username, password: randomUUID() };
  await request(app).post('/auth/register').send(user).expect(201);
  const result = await request(app).post('/auth/login').send(user).expect(201);
  return request
    .agent(app)
    .set('Authorization', 'Bearer ' + result.body.accessToken);
}

it.skipIf(!uri)('restricts folder operations to the owner', async () => {
  const owner = await login('owner');
  const other = await login('other');
  const folder = { folder_name: 'parent' };
  await owner.post('/folders/create').send(folder).expect(200);
  const parent = await Folders.findOne(folder);
  const id = parent.id;
  await request(app)
    .get('/folders/' + id)
    .expect(401);
  for (const target of [
    id,
    new mongoose.Types.ObjectId().toString(),
    'invalid',
  ]) {
    const path = '/folders/' + target;
    await other.get(path).expect(404);
    await other
      .post(path + '/create')
      .send(folder)
      .expect(404);
    await other
      .put(path + '/rename')
      .send(folder)
      .expect(404);
    await other.delete(path + '/delete').expect(404);
    await other
      .post('/files/' + target + '/upload')
      .attach('ufile', Buffer.from('test'), 'test.txt')
      .expect(404);
  }
  expect(upload).not.toHaveBeenCalled();
  expect(await Files.countDocuments()).toBe(0);
  expect(await Folders.countDocuments({ parent_folder_id: id })).toBe(0);
  await owner
    .post('/folders/' + id + '/create')
    .send({ folder_name: 'child' })
    .expect(201);
  await owner
    .put('/folders/' + id + '/rename')
    .send({ folder_name: 'renamed' })
    .expect(200);
  for (const target of [id, 'home']) {
    await owner
      .post('/files/' + target + '/upload')
      .attach('ufile', Buffer.from('test'), 'test.txt')
      .expect(201);
  }
  const result = await owner.get('/folders/' + id).expect(200);
  expect(result.body.folders).toHaveLength(1);
  expect(result.body.files).toHaveLength(1);
  expect(upload).toHaveBeenCalledTimes(2);
});
