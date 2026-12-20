/** Small REST client. The session lives in an httpOnly cookie, so every call sends credentials. */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('restauranthub:unauthorized'));
    throw new ApiError(res.status, data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  get: (p, o) => request(p, o),
  post: (p, body) => request(p, { method: 'POST', body }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
};

/** Multipart upload with progress (fetch has no upload progress, XHR does). */
function uploadImage(method, path, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `/api${path}`);
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new ApiError(xhr.status, data?.error || 'Upload failed'));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Network error while uploading. Check your connection.'));
    const form = new FormData();
    form.append('image', file);
    xhr.send(form);
  });
}

export const uploadMenu = (restaurantId, file, onProgress) => uploadImage('POST', `/restaurants/${restaurantId}/menus`, file, onProgress);
export const uploadBackground = (restaurantId, file, onProgress) =>
  uploadImage('PUT', `/restaurants/${restaurantId}/background`, file, onProgress);
export const uploadItemPhoto = (restaurantId, itemId, file) => uploadImage('PUT', `/menu/items/${itemId}/image?restaurantId=${restaurantId}`, file);
