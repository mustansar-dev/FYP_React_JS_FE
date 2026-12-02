import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { ErrorCard, VendorPage, money, todayKey, toPKR } from './shared';

function dateInPKT(date) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
function shiftMonth(day, count) { const date = new Date(`${day}T12:00:00Z`); date.setUTCMonth(date.getUTCMonth() + count); return dateInPKT(date); }
function startOfMonth(day) { return `${day.slice(0, 7)}-01`; }
function analyticsDefault(today, registeredOn) { const first = startOfMonth(today); return { from: registeredOn && registeredOn > first ? registeredOn : first, to: today }; }
function rangeWithinYear(from, to) { const limit = new Date(`${from}T12:00:00Z`); limit.setUTCFullYear(limit.getUTCFullYear() + 1); return new Date(`${to}T12:00:00Z`) <= limit; }

function DailyBars({ title, data, value, format }) {
  const max = Math.max(1, ...data.map(item => Number(item[value] || 0)));
  return <Card className="analytics-chart"><div className="analytics-chart-heading"><h2>{title}</h2><span>{data.length} days</span></div>{data.length ? <div className="analytics-bars" role="img" aria-label={`${title} by day`}>
    {data.map(item => { const amount = Number(item[value] || 0); const height = amount ? Math.max(3, amount / max * 100) : 0; return <div className="analytics-bar-column" key={item.date} title={`${item.date}: ${format(amount)}`}><span className="analytics-bar-value">{amount ? format(amount) : ''}</span><span className="analytics-bar-track"><i style={{ height: `${height}%` }} /></span><time>{item.date.slice(8)}</time></div>; })}
  </div> : <p className="empty-inline">No daily analytics were returned for this range.</p>}</Card>;
}

export function VendorAnalyticsPage() {
  const { user } = useAuth(); const today = todayKey(); const registrationFromUser = user?.vendorProfile?.createdAt ? dateInPKT(new Date(user.vendorProfile.createdAt)) : null;
  const initial = analyticsDefault(today, registrationFromUser); const [period, setPeriod] = useState(initial); const [draft, setDraft] = useState(initial); const [registeredOn, setRegisteredOn] = useState(registrationFromUser); const [rangeLabel, setRangeLabel] = useState('This month'); const [data, setData] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [refreshKey, setRefreshKey] = useState(0);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    const query = new URLSearchParams(period);
    try { const result = await apiRequest(`/vendors/me/analytics?${query}`); setData(result); if (result.registeredOn) setRegisteredOn(result.registeredOn); }
    catch (requestError) { setError(requestError.message); const registered = requestError.details?.find(detail => detail.registeredOn)?.registeredOn; if (registered) setRegisteredOn(registered); }
    finally { setLoading(false); }
  }, [period]);
  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load, refreshKey]);
  function preset(months) {
    const from = months === 1 ? startOfMonth(today) : shiftMonth(today, -(months - 1)).slice(0, 7) + '-01';
    const next = analyticsDefault(today, registeredOn);
    next.from = registeredOn && registeredOn > from ? registeredOn : from;
    next.to = today; setDraft(next); setPeriod(next); setRangeLabel(months === 1 ? 'This month' : months === 12 ? '1 year' : `${months} months`);
  }
  function applyCustom(event) {
    event.preventDefault();
    if (!draft.from || !draft.to || draft.from > draft.to || draft.to > today || (registeredOn && draft.from < registeredOn) || !rangeWithinYear(draft.from, draft.to)) {
      setError(`Choose a range from ${registeredOn || 'your registration date'} through ${today}, no longer than one year.`); return;
    }
    setPeriod({ ...draft }); setRangeLabel('Custom'); setError('');
  }
  const daily = data?.daily || [];
  return <VendorPage title="Live analytics" subtitle="Bookings, settled revenue and court occupancy from the selected period." kicker="Vendor reports" actions={<Button variant="secondary" disabled={loading} onClick={() => setRefreshKey(value => value + 1)}>{loading ? 'Refreshing…' : 'Refresh charts'}</Button>}>
    <div className="analytics-range-card"><div className="analytics-presets" role="group" aria-label="Reporting period">{['This month', '3 months', '6 months', '1 year'].map((label, index) => <button key={label} type="button" className={rangeLabel === label ? 'selected' : ''} onClick={() => preset([1, 3, 6, 12][index])}>{label}</button>)}<span className={rangeLabel === 'Custom' ? 'selected' : ''}>Custom</span></div>
      <form className="analytics-range-form" onSubmit={applyCustom}><Field id="analytics-from" label="From" type="date" min={registeredOn || undefined} max={today} value={draft.from} onChange={event => setDraft(current => ({ ...current, from: event.target.value }))} required /><Field id="analytics-to" label="To" type="date" min={registeredOn || undefined} max={today} value={draft.to} onChange={event => setDraft(current => ({ ...current, to: event.target.value }))} required /><Button type="submit">Apply range</Button></form>
      <small>Available from {registeredOn || 'vendor registration'} through today · up to 12 months.</small>
    </div>
    <ErrorCard error={error} />{loading && <Card className="vendor-empty">Loading live analytics…</Card>}
    {data && !loading && <><div className="vendor-metrics analytics-metrics"><Card><span>BOOKINGS</span><strong>{data.bookingCount}</strong><small>{period.from} to {period.to}</small></Card><Card><span>PAID REVENUE</span><strong>{money(data.paidRevenuePKR)}</strong><small>Settled payments only</small></Card><Card><span>COURT OCCUPANCY</span><strong>{Number(data.occupancyPercent || 0).toFixed(1)}%</strong><small>{Math.round(data.bookedCourtMinutes / 60)} booked / {Math.round(data.availableCourtMinutes / 60)} available hours</small></Card></div>
      <div className="analytics-chart-grid"><DailyBars title="Bookings by day" data={daily} value="bookingCount" format={value => `${value} bookings`} /><DailyBars title="Settled revenue by day" data={daily} value="paidRevenuePKR" format={value => money(value)} /></div>
      <Card className="vendor-panel"><h2>Revenue by payment method</h2><div className="vendor-payment-methods"><div><span>Online</span><strong>{toPKR(data.revenueByMethod?.onlinePaisa)}</strong></div><div><span>Pay at venue</span><strong>{toPKR(data.revenueByMethod?.venuePaisa)}</strong></div><div><span>Bank transfer</span><strong>{toPKR(data.revenueByMethod?.bankTransferPaisa)}</strong></div></div></Card>
    </>}
  </VendorPage>;
}
