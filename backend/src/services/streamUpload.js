import Busboy from 'busboy';
import path from 'node:path';
import { Transform } from 'node:stream';
import { finished } from 'node:stream/promises';
import Files from '../models/Files.js';
import supabase from '../config/supabase.js';

export class UploadError extends Error {
  constructor(status, message, cause) {
    super(message, { cause });
    this.status = status;
  }
}

async function storeFile(req, input, info, maxBytes) {
  const file = new Files({
    file_name: info.filename,
    user: req.userId,
    parent_folder_id: req.folder._id,
    size: 0,
    mimetype: info.mimeType,
  });
  const key = `users/${req.userId}/${file._id}${path.extname(info.filename)}`;
  file.server_path = key;
  await file.validate();

  const bucket = supabase.storage.from('myDrive');
  const body = new Transform({
    transform(chunk, encoding, done) {
      file.size += chunk.length;
      if (file.size > maxBytes) {
        return done(new UploadError(413, 'File too large'));
      }
      done(null, chunk);
    },
  });
  // A failed source must abort the outgoing request, never end it as a valid file.
  input.on('error', (error) => body.destroy(error));
  if (input.errored)
    throw new UploadError(400, 'Incomplete upload', input.errored);
  const consumed = finished(body);
  input.pipe(body);
  try {
    const upload = bucket
      .upload(key, body, {
        contentType: info.mimeType,
        upsert: false,
        duplex: 'half',
      })
      .then(({ error }) => {
        if (error) throw error;
      });
    await Promise.all([consumed, upload]);
  } catch (error) {
    body.destroy();
    if (body.errored instanceof UploadError) throw body.errored;
    throw new UploadError(502, 'File upload failed', error);
  }

  try {
    await file.save();
  } catch (dbError) {
    try {
      const { error } = await bucket.remove([key]);
      if (error) throw error;
    } catch (cleanupError) {
      console.error('Storage cleanup failed', key, cleanupError);
    }
    throw dbError;
  }
  return file;
}

export async function streamUpload(req, maxBytes = 1024 ** 3) {
  let parser;
  try {
    parser = Busboy({
      headers: req.headers,
      defParamCharset: 'utf8',
      limits: { files: 20, fields: 0 },
    });
  } catch (error) {
    throw new UploadError(400, 'Expected multipart file upload', error);
  }

  const jobs = [];
  let failure;
  function stop(error) {
    if (failure) return;
    failure = error;
    req.unpipe(parser);
    parser.destroy(error);
    req.resume();
  }
  const abort = () => stop(new UploadError(400, 'Incomplete upload'));
  req.once('aborted', abort);
  parser.on('filesLimit', () => stop(new UploadError(413, 'Too many files')));
  parser.on('file', (field, input, info) => {
    // Busboy can emit an error while metadata validation is still pending.
    input.on('error', abort);
    if (field !== 'ufile' || !info.filename) {
      input.resume();
      return;
    }
    jobs.push(storeFile(req, input, info, maxBytes).catch(stop));
  });
  try {
    const parsed = finished(parser);
    req.pipe(parser);
    await parsed;
  } catch {
    abort();
  } finally {
    req.off('aborted', abort);
  }
  const files = await Promise.all(jobs);
  if (failure) throw failure;
  if (!files.length) throw new UploadError(400, 'No files uploaded.');
  return files;
}
