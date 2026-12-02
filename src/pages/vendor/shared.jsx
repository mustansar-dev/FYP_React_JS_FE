import { useCallback, useEffect, useState } from 'react';
import WorkspaceFrame from '../../components/WorkspaceFrame';
import { Card } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const toPKR = paisa => `PKR ${(Number(paisa || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
export const money = amount => `PKR ${Number(amount || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
export const statusLabel = value => String(value || 'UNKNOWN').replaceAll('_', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase());
export const rowsOf = (value, key) => Array.isArray(value) ? value : Array.isArray(value?.[key]) ? value[key] : [];
export const formatError = error => [error?.message || 'The request could not be completed.', ...(Array.isArray(error?.details) ? error.details.map(item => `${item.field ? `${item.field}: ` : ''}${item.message}`) : [])].join(' ');
export const backendUrl = path => /^https?:\/\//i.test(String(path || '')) ? path : `${(process.env.PLAYSPOT_API_BASE_URL || '/api/v1').replace(/\/$/, '')}${String(path || '').startsWith('/') ? path : `/${path}`}`;

export function useLoad(path, fallback = null) {
  const [data, setData] = useState(fallback);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!path) { setLoading(false); return; }
    setLoading(true); setError('');
    try { const result = await apiRequest(path, { withMeta: true }); setData(result.data); setMeta(result.meta || null); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [path]);
  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  return { data, setData, meta, loading, error, load };
}

export function VendorPage({ title, subtitle, kicker = 'Venue operations', actions, children, className = '' }) {
  return <WorkspaceFrame role="vendor"><section className={`vendor-page ${className}`.trim()}><header className="vendor-heading"><div><p className="account-kicker">{kicker}</p><h1>{title}</h1>{subtitle && <p className="account-subtitle">{subtitle}</p>}</div>{actions && <div className="vendor-heading-actions">{actions}</div>}</header>{children}</section></WorkspaceFrame>;
}

export function ErrorCard({ error, retry }) {
  if (!error) return null;
  return <div role="alert" className="form-message form-message-error">{error}{retry && <> <button className="text-button" type="button" onClick={retry}>Try again</button></>}</div>;
}

export function EmptyCard({ title, children }) {
  return <Card className="vendor-empty"><h2>{title}</h2>{children}</Card>;
}

export const REFUND_METHODS = [
  ['CASH', 'Cash at the venue'], ['BANK_TRANSFER', 'Bank transfer'], ['JAZZCASH', 'JazzCash'], ['EASYPAISA', 'Easypaisa'],
  ['ORIGINAL_METHOD', 'Original payment method (gateway dashboard)'], ['OTHER', 'Other'],
];
export const methodLabel = value => Object.fromEntries(REFUND_METHODS)[value] || statusLabel(value);
export const dateTime = value => value ? new Date(value).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
