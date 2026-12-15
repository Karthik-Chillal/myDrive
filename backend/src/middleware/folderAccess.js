import mongoose from 'mongoose';
import Folders from '../models/Folders.js';

export async function requireOwnedFolder(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(404).json({ error: 'Folder not found' });
  }
  return loadFolder(req, res, next, { _id: req.params.id });
}

export function requireUploadFolder(req, res, next) {
  if (req.params.id === 'home') {
    return loadFolder(req, res, next, { home_id: process.env.HOME });
  }
  return requireOwnedFolder(req, res, next);
}

async function loadFolder(req, res, next, filter) {
  const folder = await Folders.findOne({ ...filter, user: req.userId });
  if (!folder) return res.status(404).json({ error: 'Folder not found' });
  req.folder = folder;
  next();
}
