import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../../components/ui';
import { useDialog } from '../../components/Dialog';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, formatError, rowsOf, useLoad } from './shared';

const FILTERS = [['', 'All reviews'], ['no', 'Awaiting reply'], ['yes', 'Replied']];

function ReplyEditor({ review, onSaved }) {
  const dialog = useDialog();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(review.vendorReply || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault();
    if (!text.trim()) { setError('Write a reply first.'); return; }
    setBusy(true); setError('');
    try { onSaved(await apiRequest(`/venues/${review.venueId}/reviews/${review.id}/reply`, { method: 'PUT', body: { reply: text.trim() } })); setOpen(false); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!await dialog.confirm({ title: 'Delete your reply?', message: 'Players will no longer see your reply under this review.', confirmLabel: 'Delete reply', tone: 'danger' })) return;
    setBusy(true); setError('');
    try { onSaved(await apiRequest(`/venues/${review.venueId}/reviews/${review.id}/reply`, { method: 'DELETE' })); setText(''); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  if (!open) return <div className="review-reply-block">
    {review.vendorReply ? <div className="review-reply"><strong>Your reply</strong>{review.vendorRepliedAt && <time dateTime={review.vendorRepliedAt}>{new Date(review.vendorRepliedAt).toLocaleDateString()}</time>}<p>{review.vendorReply}</p></div> : null}
    <div className="button-row"><Button type="button" variant={review.vendorReply ? 'quiet' : 'secondary'} onClick={() => { setText(review.vendorReply || ''); setOpen(true); }}>{review.vendorReply ? 'Edit reply' : 'Reply'}</Button>{review.vendorReply && <Button type="button" variant="quiet" disabled={busy} onClick={remove}>Delete reply</Button>}</div>
    {error && <p className="form-message form-message-error" role="alert">{error}</p>}
  </div>;
  return <form className="review-reply-form" onSubmit={save}>
    <label htmlFor={`reply-${review.id}`}>Public reply to {review.playerName || 'this player'}</label>
    <textarea id={`reply-${review.id}`} rows={3} maxLength={1000} value={text} onChange={event => setText(event.target.value)} placeholder="Thank them, answer their question, or explain what you will improve." autoFocus />
    <small>{text.length}/1000 · The player is notified, and the reply appears under their review.</small>
    {error && <p className="form-message form-message-error" role="alert">{error}</p>}
    <div className="button-row"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Post reply'}</Button><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button></div>
  </form>;
}

export function VendorReviewsPage() {
  const venuesResult = useLoad('/vendors/me/venues', []);
  const venues = rowsOf(venuesResult.data, 'venues');
  const [venueId, setVenueId] = useState('');
  const [replied, setReplied] = useState('');
  const query = new URLSearchParams({ limit: '50' });
  if (venueId) query.set('venueId', venueId);
  if (replied) query.set('replied', replied);
  const result = useLoad(`/vendors/me/reviews?${query}`);
  const items = result.data?.items || [];
  function replace(updated) {
    result.setData(current => current ? { ...current, items: current.items.map(item => item.id === updated.id ? { ...item, ...updated } : item) } : current);
    result.load();
  }
  return <VendorPage title="Reviews" subtitle="Read what players say and reply publicly." actions={<><Button as={Link} to="/vendor/venues" variant="secondary">Back to Venue</Button><Button type="button" variant="secondary" disabled={result.loading} onClick={result.load}>{result.loading ? 'Refreshing…' : 'Refresh'}</Button></>}>
    <ErrorCard error={result.error || venuesResult.error} retry={result.load} />
    <div className="review-summary-bar">
      <div><strong>★ {Number(result.data?.ratingAverage || 0).toFixed(1)}</strong><span>{result.data?.ratingCount || 0} {(result.data?.ratingCount || 0) === 1 ? 'review' : 'reviews'}</span></div>
      <div><strong>{result.data?.unansweredCount || 0}</strong><span>awaiting your reply</span></div>
      <label className="vendor-field" htmlFor="review-venue">Venue<select id="review-venue" value={venueId} onChange={event => setVenueId(event.target.value)}><option value="">All venues</option>{venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div className="analytics-presets" role="group" aria-label="Filter reviews">{FILTERS.map(([value, label]) => <button key={value} type="button" className={replied === value ? 'selected' : ''} aria-pressed={replied === value} onClick={() => setReplied(value)}>{label}</button>)}</div>
    </div>
    {result.loading && !items.length ? <Card className="vendor-empty">Loading reviews…</Card> : items.length ? <div className="vendor-review-list">{items.map(item => <Card className="vendor-panel vendor-review-card" key={item.id}>
      <div className="vendor-panel-heading"><div><h2>{item.playerName || 'PlaySpot player'}</h2><p>{item.venueName} · {new Date(item.createdAt).toLocaleDateString()}</p></div><strong className="review-stars" aria-label={`${item.stars} out of 5 stars`}>{'★'.repeat(item.stars)}{'☆'.repeat(5 - item.stars)}</strong></div>
      <p className="review-comment">{item.comment}</p>
      <ReplyEditor review={item} onSaved={replace} />
    </Card>)}</div> : venues.length === 0 && !venuesResult.loading ? <EmptyCard title="Add your first venue"><p>Player reviews appear here after you publish a venue and players complete bookings.</p><Button as={Link} to="/vendor/venues/new">Create venue</Button></EmptyCard>
      : <EmptyCard title={replied === 'no' ? 'All caught up' : 'No reviews yet'}><p>{replied === 'no' ? 'You have replied to every review.' : 'Reviews from players appear after a completed booking is reviewed.'}</p></EmptyCard>}
  </VendorPage>;
}
