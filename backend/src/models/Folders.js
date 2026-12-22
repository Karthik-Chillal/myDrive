import { clearParentCache } from '../config/redis.js';
import mongoose from 'mongoose';
import Files from './Files.js';
import { removeStoredFile } from '../services/storageService.js';
const foldersSchema = new mongoose.Schema({
  folder_name: { type: String, required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  parent_folder_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Folders' },
  home_id: { type: String },
  createdAt: { type: Date, default: Date.now },
});

foldersSchema.pre(
  'deleteOne',
  { document: true, query: false },
  async function () {
    const filter = { user: this.user, parent_folder_id: this._id };
    const children = await this.constructor.find(filter);
    for (const child of children) {
      await child.deleteOne();
    }
    const files = await Files.find(filter);
    for (const file of files) {
      await removeStoredFile(file);
    }
  }
);

foldersSchema.plugin(clearParentCache);
const Folders = mongoose.model('Folders', foldersSchema);
export default Folders;
