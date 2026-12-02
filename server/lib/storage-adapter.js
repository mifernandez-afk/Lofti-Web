// File storage adapter — NOT_CONFIGURED.
// Requires cloud storage provider (e.g. S3, GCS, Cloudflare R2).
// Currently uploads go to local disk via multer (dev only).

export const StorageStatus = 'NOT_CONFIGURED';

export function uploadFile(/* buffer, key, contentType */) {
  throw new Error('Almacenamiento cloud no configurado. Usando disco local (solo desarrollo).');
}

export function getSignedUrl(/* key, expiresIn */) {
  throw new Error('Almacenamiento cloud no configurado. Integración pendiente.');
}

export function deleteFile(/* key */) {
  throw new Error('Almacenamiento cloud no configurado. Integración pendiente.');
}
