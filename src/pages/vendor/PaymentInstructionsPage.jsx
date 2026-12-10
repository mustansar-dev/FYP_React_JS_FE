import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { ErrorCard, VendorPage, formatError } from './shared';

export function VendorPaymentInstructionsPage() {
  const navigate = useNavigate(); const [form, setForm] = useState({ accountTitle: '', bankName: '', iban: '', accountNumber: '', instructions: '', active: true }); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  useEffect(() => { let active = true; apiRequest('/vendors/me/payment-instructions').then(data => { if (active) setForm({ accountTitle: data.accountTitle || '', bankName: data.bankName || '', iban: data.iban || '', accountNumber: data.accountNumber || '', instructions: data.instructions || '', active: data.active !== false }); }).catch(requestError => { if (active) setError(requestError.message); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  async function save(event) {
    event.preventDefault(); setSaving(true); setError('');
    try { await apiRequest('/vendors/me/payment-instructions', { method: 'PUT', body: {
      accountTitle: form.accountTitle.trim(), bankName: form.bankName.trim(), ...(form.iban.trim() ? { iban: form.iban.trim() } : {}), ...(form.accountNumber.trim() ? { accountNumber: form.accountNumber.trim() } : {}), ...(form.instructions.trim() ? { instructions: form.instructions.trim() } : {}), active: form.active,
    } }); navigate('/vendor/venues', { replace: true, state: { notice: 'Bank transfer details saved. Players can use them at booking and tournament checkout.' } }); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setSaving(false); }
  }
  return <VendorPage title="Bank transfer details" subtitle="Players see these details for booking and tournament payments." actions={<Button as={Link} to="/vendor/venues" variant="secondary">Back to Venue</Button>}>
    <ErrorCard error={error} />{loading ? <Card className="vendor-empty">Loading saved bank details…</Card> : <Card className="vendor-panel"><form className="vendor-form" onSubmit={save}>
      <Field id="bank-account-title" label="Account title" value={form.accountTitle} maxLength={160} onChange={event => setForm({ ...form, accountTitle: event.target.value })} required />
      <Field id="bank-name" label="Bank name" value={form.bankName} maxLength={120} onChange={event => setForm({ ...form, bankName: event.target.value })} required />
      <Field id="bank-iban" label="IBAN (optional if account number is entered)" value={form.iban} maxLength={34} onChange={event => setForm({ ...form, iban: event.target.value })} />
      <Field id="bank-account-number" label="Account number (optional if IBAN is entered)" value={form.accountNumber} maxLength={64} onChange={event => setForm({ ...form, accountNumber: event.target.value })} />
      <label className="vendor-field vendor-span" htmlFor="bank-instructions">Transfer instructions<textarea id="bank-instructions" value={form.instructions} onChange={event => setForm({ ...form, instructions: event.target.value })} rows={4} maxLength={1000} /></label>
      <label className="vendor-check-control vendor-span"><input type="checkbox" checked={form.active} onChange={event => setForm({ ...form, active: event.target.checked })} /> Enable bank transfer checkout</label>
      <p className="vendor-note vendor-span">Players submit a receipt for vendor review. Uploading proof does not mark a payment as paid.</p>
      <div className="vendor-form-actions vendor-span"><Button type="submit" disabled={saving}>{saving ? 'Saving bank details…' : 'Save bank details'}</Button></div>
    </form></Card>}
  </VendorPage>;
}
