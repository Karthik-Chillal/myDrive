import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PassThrough } from 'node:stream';
import { streamUpload } from '../src/services/streamUpload.js';
import mongoose from 'mongoose';
import Files from '../src/models/Files.js';
import { uploadFile } from '../src/controllers/fileController.js';

const bucket = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn() }));
vi.mock('../src/config/supabase.js', () => ({
  default: { storage: { from: () => bucket } },
}));

let save;
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  save = vi.spyOn(Files.prototype, 'save').mockResolvedValue(undefined);
  bucket.upload.mockImplementation(async (key, body) => {
    for await (const chunk of body) void chunk;
    return { error: null };
  });
  bucket.remove.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function requestStream() {
  const req = new PassThrough();
  req.headers = { 'content-type': 'multipart/form-data; boundary=test' };
  req.userId = new mongoose.Types.ObjectId().toString();
  req.folder = { _id: new mongoose.Types.ObjectId() };
  return req;
}
const start =
  '--test\r\nContent-Disposition: form-data; name="ufile"; filename="test.txt"\r\nContent-Type: text/plain\r\n\r\n';
const end = '\r\n--test--\r\n';
async function send(data = start + 'a' + end) {
  const req = requestStream();
  req.end(data);
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  await uploadFile(req, res);
  return res;
}

it('rejects missing files before writing to storage', async () => {
  expect((await send(end)).status).toHaveBeenCalledWith(400);
  expect(bucket.upload).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

it('saves the uploaded path only after storage succeeds', async () => {
  expect((await send()).status).toHaveBeenCalledWith(201);
  expect(bucket.upload).toHaveBeenCalledBefore(save);
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.contexts[0].server_path).toBe(
    bucket.upload.mock.calls[0][0]
  );
});

it.each(['returned', 'thrown'])(
  'skips MongoDB on a %s storage error',
  async (mode) => {
    const error = new Error('storage unavailable');
    if (mode === 'returned') bucket.upload.mockResolvedValueOnce({ error });
    else bucket.upload.mockRejectedValueOnce(error);
    expect((await send()).status).toHaveBeenCalledWith(502);
    expect(save).not.toHaveBeenCalled();
    expect(bucket.remove).not.toHaveBeenCalled();
  }
);

it('removes the uploaded object if saving fails', async () => {
  save.mockRejectedValueOnce(new Error('write failed'));
  expect((await send()).status).toHaveBeenCalledWith(500);
  expect(bucket.remove).toHaveBeenCalledWith([bucket.upload.mock.calls[0][0]]);
});

it('forwards bytes before the last chunk and counts the completed file', async () => {
  const req = requestStream();
  const first = Promise.withResolvers();
  bucket.upload.mockImplementationOnce(async (key, body) => {
    for await (const chunk of body) first.resolve(chunk.toString());
    return { error: null };
  });
  const result = streamUpload(req);
  req.write(start + 'hello');
  expect(await first.promise).toBe('hello');
  expect(save).not.toHaveBeenCalled();
  req.end(' world' + end);
  expect((await result)[0].size).toBe(11);
});

it('rejects oversized streams without saving a partial file', async () => {
  const req = requestStream();
  req.end(start + 'large' + end);
  await expect(streamUpload(req, 4)).rejects.toMatchObject({ status: 413 });
  expect(save).not.toHaveBeenCalled();
});

it('rejects a truncated multipart request', async () => {
  expect((await send(start + 'incomplete')).status).toHaveBeenCalledWith(400);
  expect(save).not.toHaveBeenCalled();
});
