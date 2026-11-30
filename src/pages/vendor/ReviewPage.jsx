import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, useLoad } from './shared';

export function VendorReviewsPage() {
  const venuesResult = useLoad('/vendors/me/venues', []); const venues = rowsOf(venuesResult.data, 'venues'); const [reviews, setReviews] = useState([]); const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  const venueKey = venues.map(item => item.id).join(',');
  const load = useCallback(async () => {
    if (!venueKey) { setReviews([]); return; }
    setLoading(true); setError('');
    try { const result = await Promise.all(venues.map(async venue => ({ venue, data: await apiRequest(`/venues/${venue.id}/reviews`, { auth: false }) }))); setReviews(result.flatMap(({ venue, data }) => (data?.items || []).map(review => ({ ...review, venueName: venue.name })))); }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [venueKey]);
  useEffect(() => { if (!venuesResult.loading) load(); }, [venuesResult.loading, load]);
  return <VendorPage title="Venue reviews" subtitle="Read player feedback for every venue you own."><ErrorCard error={venuesResult.error || error} retry={() => { venuesResult.load(); load(); }} />{loading ? <Card className="vendor-empty">Loading reviews…</Card> : reviews.length ? <div className="vendor-review-list">{reviews.map(item => <Card className="vendor-panel" key={item.id}><div className="vendor-panel-heading"><div><h2>{item.venueName}</h2><p>{item.playerName || 'PlaySpot player'} · {new Date(item.createdAt).toLocaleDateString()}</p></div><strong className="review-stars">{'★'.repeat(item.stars)}{'☆'.repeat(5 - item.stars)}</strong></div><p>{item.comment}</p></Card>)}</div> : <EmptyCard title="No reviews yet"><p>Reviews from players will appear when a completed booking is reviewed.</p></EmptyCard>}</VendorPage>;
}
