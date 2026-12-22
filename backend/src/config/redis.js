import 'dotenv/config';
import { createClient } from 'redis';

export const redis = createClient({
  url: process.env.REDIS_URL || undefined,
  disableOfflineQueue: true,
  commandOptions: { timeout: 250 },
});
redis.on('ready', () => console.log('Redis connected'));
redis.on('error', () => console.warn('Redis unavailable, using MongoDB'));

export function listingKey(user, folder) {
  return `mydrive:${user}:folder:${folder}`;
}

export function clearParentCache(schema) {
  async function invalidate() {
    if (!redis.isReady || !this.parent_folder_id) return;
    await redis
      .del(listingKey(this.user, this.parent_folder_id))
      .catch(() => console.warn('Could not clear folder cache'));
  }

  schema.post('save', invalidate);
  schema.post('deleteOne', { document: true, query: false }, invalidate);
}
