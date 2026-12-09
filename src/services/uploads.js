import { apiRequest } from './apiClient';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const RECEIPT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

function receiptMimeType(file) {
  const reported = String(file.type || '').toLowerCase();
  const aliases = { 'image/jpg': 'image/jpeg', 'image/pjpeg': 'image/jpeg', 'application/x-pdf': 'application/pdf' };
  const normalized = aliases[reported] || reported;
  if (RECEIPT_TYPES.has(normalized)) return normalized;
  if (!reported || ['application/octet-stream', 'binary/octet-stream'].includes(reported)) {
    const extension = String(file.name || '').split('.').pop()?.toLowerCase();
    return ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' })[extension] || '';
  }
  return '';
}

export async function uploadPaymentReceipt(paymentId, file) {
  if (!file) throw new Error('Choose a receipt file first.');
  const mimeType = receiptMimeType(file);
  if (!RECEIPT_TYPES.has(mimeType)) throw new Error('Receipts must be a PDF, JPG or PNG file.');
  if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) throw new Error('The receipt must be smaller than 5 MB.');

  const receipt = { fileName: file.name || 'transfer-receipt', mimeType, sizeBytes: file.size };
  const form = new FormData();
  form.append('receipt', file, receipt.fileName);
  try {
    return await apiRequest(`/payments/${encodeURIComponent(paymentId)}/receipt/upload`, { method: 'POST', body: form });
  } catch (error) {
    if (error.code !== 'PAYMENT_RECEIPT_STORAGE_NOT_CONFIGURED' && error.status !== 503) throw error;
    const upload = await apiRequest(`/payments/${encodeURIComponent(paymentId)}/receipt/signed-upload`, { method: 'POST', body: receipt });
    const response = await fetch(upload.signedUrl, {
      method: 'PUT', headers: { 'Content-Type': receipt.mimeType }, body: file,
    });
    if (!response.ok) throw new Error(`The receipt could not be stored (${response.status}). Try again.`);
    return apiRequest(`/payments/${encodeURIComponent(paymentId)}/receipt`, {
      method: 'POST', body: { ...receipt, storagePath: upload.storagePath },
    });
  }
}

const AVATAR_SIZE = 320;

/** Reads a picked image, centre-crops it to a square and returns a small JPEG for the profile photo API. */
export async function prepareAvatar(file) {
  if (!file) throw new Error('Choose a photo first.');
  if (!String(file.type || '').startsWith('image/')) throw new Error('Choose an image file such as JPG, PNG or WebP.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Choose a photo smaller than 15 MB.');
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('This photo could not be read. Try a JPG or PNG image.'));
      element.src = objectUrl;
    });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error('This photo has no visible pixels.');
    const size = Math.min(AVATAR_SIZE, side);
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size, size);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    return { mimeType: 'image/jpeg', data: dataUrl.slice(dataUrl.indexOf(',') + 1) };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadAvatar(file) {
  const avatar = await prepareAvatar(file);
  return apiRequest('/users/me/avatar', { method: 'PUT', body: avatar });
}
