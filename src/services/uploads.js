import { apiRequest } from './apiClient';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const RECEIPT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

export async function uploadPaymentReceipt(paymentId, file) {
  if (!file) throw new Error('Choose a receipt file first.');
  if (!RECEIPT_TYPES.has(file.type)) throw new Error('Receipts must be a PDF, JPG or PNG file.');
  if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) throw new Error('The receipt must be smaller than 5 MB.');

  const receipt = { fileName: file.name || 'transfer-receipt', mimeType: file.type, sizeBytes: file.size };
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
