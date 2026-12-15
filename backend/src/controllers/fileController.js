import {
  StorageDeletionError,
  removeStoredFile,
} from '../services/storageService.js';
import Files from '../models/Files.js';
import path from 'node:path';
import supabase from '../config/supabase.js';

export const uploadFile = async (req, res) => {
  try {
    if (!req.files || Object.keys(req.files).length == 0 || !req.files.ufile) {
      return res.status(400).json({ message: 'No files uploaded.' });
    }

    const uploadedFiles = Array.isArray(req.files.ufile)
      ? req.files.ufile
      : [req.files.ufile];

    const savedFiles = [];

    for (const file of uploadedFiles) {
      const newFile = new Files({
        file_name: file.name,
        user: req.userId,
        parent_folder_id: req.folder._id,
        size: file.size,
        mimetype: file.mimetype,
      });

      const storagePath = `users/${req.userId}/${newFile._id}${path.extname(file.name)}`;
      newFile.server_path = storagePath;
      await newFile.validate();

      const bucket = supabase.storage.from('myDrive');
      try {
        const { error } = await bucket.upload(storagePath, file.data, {
          contentType: file.mimetype,
          upsert: false,
        });
        if (error) throw error;
      } catch (error) {
        console.error('Storage upload failed', error);
        return res.status(502).json({ error: 'File upload failed' });
      }

      try {
        await newFile.save();
      } catch (dbError) {
        try {
          const { error } = await bucket.remove([storagePath]);
          if (error) throw error;
        } catch (cleanupError) {
          console.error('Storage cleanup failed', storagePath, cleanupError);
        }
        throw dbError;
      }
      savedFiles.push(newFile);
    }

    return res
      .status(201)
      .json({ message: 'Files upload successful', files: savedFiles });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: 'Invalid file metadata' });
    }
    console.error('File upload failed', err);
    return res.status(500).json({ error: 'File upload failed' });
  }
};

export const deleteFile = async (req, res) => {
  try {
    const file = await Files.findOne({
      user: req.userId,
      _id: req.params.id,
    });
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }
    await removeStoredFile(file);
    return res.status(200).json({ message: 'deletion successful' });
  } catch (err) {
    if (err instanceof StorageDeletionError) {
      return res.status(502).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Deletion failed' });
  }
};

export const downloadFile = async (req, res) => {
  try {
    const file = await Files.findOne({
      _id: req.params.id,
      user: req.userId,
    });
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }

    const { data, error } = await supabase.storage
      .from('myDrive')
      .createSignedUrl(file.server_path, 60, {
        download: file.file_name,
      });

    if (error) throw error;

    return res.status(200).json({ url: data.signedUrl });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};

export const viewFile = async (req, res) => {
  try {
    const file = await Files.findOne({
      _id: req.params.id,
      user: req.userId,
    });
    if (!file) {
      return res.status(404).json({ error: 'file not found' });
    }

    const { data, error } = await supabase.storage
      .from('myDrive')
      .createSignedUrl(file.server_path, 600);

    if (error) throw error;

    return res.status(200).json({ url: data.signedUrl });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
