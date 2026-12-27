import { logger } from './logger.js';

const MAX_THUMBNAIL_BYTES = 15 * 1024; // 15 KB

export function makeThumbnail(photo) {
  if (!photo || typeof photo !== 'string') return null;

  if (photo.startsWith('data:')) {
    if (Buffer.byteLength(photo, 'utf8') <= MAX_THUMBNAIL_BYTES) {
      return photo;
    }
    logger.warn('thumbnail_skipped_too_large', {
      sizeBytes: Buffer.byteLength(photo, 'utf8'),
      maxBytes: MAX_THUMBNAIL_BYTES,
    });
    return null;
  }

  // Regular URL or relative path is already tiny
  if (photo.length <= MAX_THUMBNAIL_BYTES) {
    return photo;
  }

  return null;
}
