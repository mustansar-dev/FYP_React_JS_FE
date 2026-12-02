import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import WorkspaceFrame from '../../components/WorkspaceFrame';
import { Button, Card } from '../../components/ui';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await apiRequest(path)); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [path]);
  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  return { data, setData, loading, error, load };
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
