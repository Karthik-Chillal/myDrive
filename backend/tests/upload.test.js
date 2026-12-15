import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
  bucket.upload.mockResolvedValue({ error: null });
  bucket.remove.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

async function send(mimetype = 'text/plain') {
  const req = {
    userId: new mongoose.Types.ObjectId().toString(),
    folder: { _id: new mongoose.Types.ObjectId() },
    files: {
      ufile: { name: 'test.txt', size: 1, mimetype, data: Buffer.from('a') },
    },
  };
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  await uploadFile(req, res);
  return res;
}

it('validates metadata before writing to storage', async () => {
  expect((await send('')).status).toHaveBeenCalledWith(400);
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
