import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

cloudinary.config({
  cloud_name: env.cloudinary.cloudName,
  api_key: env.cloudinary.apiKey,
  api_secret: env.cloudinary.apiSecret,
  secure: true,
});

function uploadOnce(buffer, publicId, restaurantId, version) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        resource_type: 'image',
        overwrite: true,
        timeout: 120_000,
        tags: ['restaurant-hub', restaurantId],
        context: { restaurant: restaurantId, version: String(version) },
      },
      (err, result) => (err ? reject(err) : resolve(result)),
    );
    stream.end(buffer);
  });
}

const retryable = (err) => {
  const code = err?.http_code;
  return code === 499 || code >= 500 || /timeout|ECONNRESET|ETIMEDOUT|EAI_AGAIN/i.test(err?.message || '');
};

/**
 * Upload an in-memory image buffer to Cloudinary (one automatic retry on timeouts / 5xx).
 * Object key layout: <folder>/menus/<RESTxxx>/v<version>/menu
 */
export async function uploadMenuImage(buffer, { restaurantId, version }) {
  const publicId = `${env.cloudinary.folder}/menus/${restaurantId}/v${version}/menu`;
  try {
    return await uploadOnce(buffer, publicId, restaurantId, version);
  } catch (err) {
    if (!retryable(err)) throw err;
    console.warn(`[storage] upload for ${restaurantId} v${version} failed (${err.message}); retrying once`);
    try {
      return await uploadOnce(buffer, publicId, restaurantId, version);
    } catch (err2) {
      const e = new Error('Cloud storage didn’t respond in time. Please try the upload again.');
      e.status = 502;
      e.cause = err2;
      throw e;
    }
  }
}

export async function deleteImage(publicId) {
  return cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
}

export async function deleteRestaurantFolder(restaurantId) {
  const prefix = `${env.cloudinary.folder}/menus/${restaurantId}/`;
  await cloudinary.api.delete_resources_by_prefix(prefix).catch(() => {});
}

export async function pingStorage() {
  const start = Date.now();
  await cloudinary.api.ping();
  return Date.now() - start;
}

export { cloudinary };
