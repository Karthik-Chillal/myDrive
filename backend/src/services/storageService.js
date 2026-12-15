import supabase from '../config/supabase.js';

export class StorageDeletionError extends Error {}

export async function removeStoredFile(file) {
  if (file.server_path) {
    try {
      const { error } = await supabase.storage
        .from('myDrive')
        .remove([file.server_path]);
      if (error) throw error;
    } catch (cause) {
      throw new StorageDeletionError('Failed to delete file from storage', {
        cause,
      });
    }
  }
  await file.deleteOne();
}
