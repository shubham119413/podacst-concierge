/**
 * Storage abstraction layer
 * Local filesystem storage (can be swapped to Filestore MCP later)
 */

import { promises as fs } from 'fs';
import { dirname, join, extname } from 'path';
import dotenv from 'dotenv';
import { filestoreWrite, filestoreRead, filestoreDelete } from './filestore.js';

dotenv.config();

class Storage {
  constructor(basePath = './summaries') {
    this.basePath = basePath;
    this.backend = (process.env.STORAGE_BACKEND || 'dual').toLowerCase();
    this.makePublic = (process.env.FILESTORE_PUBLIC || 'false').toLowerCase() === 'true';
  }

  /**
   * Write content to storage
   */
  async write(path, content) {
    try {
      const fullPath = join(this.basePath, path);
      const dir = dirname(fullPath);
      
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(fullPath, content, 'utf-8');
      
      try {
        if (this.backend === 'dual' || this.backend === 'filestore') {
          const ext = extname(path) || '';
          const ct = ext === '.json' ? 'application/json' : ext === '.txt' ? 'text/plain' : 'application/octet-stream';
          await filestoreWrite({ content, contentType: ct, fileExtension: ext, makePublic: this.makePublic });
        }
      } catch (e) {
        console.warn(`Filestore write failed for ${path}: ${e.message}`);
      }

      console.log(`✅ Wrote to storage: ${path}`);
      return fullPath;
    } catch (error) {
      throw new Error(`Storage write failed for ${path}: ${error.message}`);
    }
  }

  /**
   * Read content from storage
   */
  async read(path) {
    try {
      if (this.backend === 'dual' || this.backend === 'filestore') {
        try {
          // Agents don't pass filestore ids here; keep local read
        } catch {}
      }
      const fullPath = join(this.basePath, path);
      const content = await fs.readFile(fullPath, 'utf-8');
      
      console.log(`📖 Read from storage: ${path}`);
      return content;
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`File not found: ${path}`);
      }
      throw new Error(`Storage read failed for ${path}: ${error.message}`);
    }
  }

  /**
   * Check if file exists
   */
  async exists(path) {
    try {
      const fullPath = join(this.basePath, path);
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get full path
   */
  getFullPath(path) {
    return join(this.basePath, path);
  }

  async delete(path) {
    try {
      const fullPath = join(this.basePath, path);
      await fs.rm(fullPath, { force: true, recursive: false }).catch(()=>{});
    } catch {}
    try {
      if (this.backend === 'dual' || this.backend === 'filestore') {
        await filestoreDelete(path);
      }
    } catch {}
  }
}

export const storage = new Storage(process.env.STORAGE_PATH || './summaries');
