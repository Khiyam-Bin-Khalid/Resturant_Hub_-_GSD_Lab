import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
  HeadBucketCommand,
} from '@aws-sdk/client-s3';
import { imageSize } from 'image-size';
import { env } from '../config/env.js';

// Credentials come from the default AWS chain: on EC2 that is the instance's IAM role,
// so no access keys are stored in files or images.
const s3 = new S3Client({ region: env.s3.region, maxAttempts: 2 });

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

const publicUrl = (key) =>
  env.s3.publicBaseUrl
    ? `${env.s3.publicBaseUrl.replace(/\/$/, '')}/${key}`
    : `https://${env.s3.bucket}.s3.${env.s3.region}.amazonaws.com/${key}`;

/**
 * Upload an image buffer to Amazon S3 (the SDK retries once on throttling / 5xx / timeouts).
 * Object key layout: <prefix>/menus/<RESTxxx>/v<version>/menu-<timestamp>.<ext>
 *                    <prefix>/menus/<RESTxxx>/background/background-<timestamp>.<ext>
 *                    <prefix>/menus/<RESTxxx>/items/<itemId>-<timestamp>.<ext>
 * (everything stays under menus/, the only part of the bucket displays may read)
 * The timestamp makes every upload a new URL, so browsers and caches never show a stale menu.
 */
export async function uploadImage(buffer, { restaurantId, version, mimeType, folder = `v${version}`, name = 'menu' }) {
  let dims = {};
  try {
    dims = imageSize(buffer);
  } catch {
    /* dimensions are informational only */
  }
  const ext = EXT[mimeType] || dims.type || 'img';
  const key = `${env.s3.prefix}/menus/${restaurantId}/${folder}/${name}-${Date.now()}.${ext}`;
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: env.s3.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType || `image/${ext}`,
        CacheControl: 'public, max-age=31536000, immutable',
        Metadata: { restaurant: restaurantId, folder },
      }),
    );
  } catch (err) {
    const e = new Error('Cloud storage didn’t respond in time. Please try the upload again.');
    e.status = 502;
    e.cause = err;
    throw e;
  }
  return {
    secure_url: publicUrl(key),
    public_id: key,
    format: ext === 'jpg' ? 'jpeg' : ext,
    bytes: buffer.length,
    width: dims.width,
    height: dims.height,
  };
}

export const deleteImage = (key) => s3.send(new DeleteObjectCommand({ Bucket: env.s3.bucket, Key: key }));

export async function deleteRestaurantImages(restaurantId) {
  try {
    const listed = await s3.send(
      new ListObjectsV2Command({ Bucket: env.s3.bucket, Prefix: `${env.s3.prefix}/menus/${restaurantId}/` }),
    );
    const objects = (listed.Contents || []).map((o) => ({ Key: o.Key }));
    if (objects.length) {
      await s3.send(new DeleteObjectsCommand({ Bucket: env.s3.bucket, Delete: { Objects: objects, Quiet: true } }));
    }
  } catch {
    /* best effort */
  }
}

export async function pingStorage() {
  const start = Date.now();
  await s3.send(new HeadBucketCommand({ Bucket: env.s3.bucket }));
  return Date.now() - start;
}
