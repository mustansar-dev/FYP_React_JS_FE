import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { EmptyCard, ErrorCard, VendorPage, rowsOf, useLoad } from './shared';

export function VendorReviewsPage() {
  const venuesResult = useLoad('/vendors/me/venues', []); const venues = rowsOf(venuesResult.data, 'venues'); const [reviews, setReviews] = useState([]); const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  const publishedVenues = venues.filter(item => item.published);
  const venueKey = publishedVenues.map(item => item.id).join(',');
  const load = useCallback(async () => {
    if (!venueKey) { setReviews([]); setError(''); return; }
    setLoading(true); setError('');
    try {
      const results = await Promise.allSettled(publishedVenues.map(async venue => ({ venue, data: await apiRequest(`/venues/${venue.id}/reviews`, { auth: false }) })));
      const failed = results.filter(item => item.status === 'rejected');
      const loaded = results.filter(item => item.status === 'fulfilled').flatMap(item => {
        const { venue, data } = item.value; const items = Array.isArray(data) ? data : data?.items || [];
        return items.map(review => ({ ...review, venueName: venue.name }));
      });
      loaded.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); setReviews(loaded);
      if (failed.length) setError(`Could not load reviews for ${failed.length} published ${failed.length === 1 ? 'venue' : 'venues'}.`);
    }
    catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [venueKey]);
  useEffect(() => { if (!venuesResult.loading) load(); }, [venuesResult.loading, load]);
  const retry = venuesResult.error ? venuesResult.load : load;
  const refresh = () => venuesResult.load();
  const subtitle = "Read player feedback for your published venues.";
  return <VendorPage title="Venue reviews" subtitle={subtitle} actions={<Button type="button" variant="secondary" disabled={loading || venuesResult.loading} onClick={refresh}>{loading || venuesResult.loading ? 'Refreshing…' : 'Refresh reviews'}</Button>}>
    <ErrorCard error={venuesResult.error || error} retry={retry} />
    {loading || venuesResult.loading ? <Card className="vendor-empty">Loading reviews…</Card> : reviews.length ? <div className="vendor-review-list">{reviews.map(item => <Card className="vendor-panel" key={item.id}><div className="vendor-panel-heading"><div><h2>{item.venueName}</h2><p>{item.playerName || 'PlaySpot player'} · {new Date(item.createdAt).toLocaleDateString()}</p></div><strong className="review-stars">{'★'.repeat(item.stars)}{'☆'.repeat(5 - item.stars)}</strong></div><p>{item.comment}</p></Card>)}</div> : venuesResult.error ? <EmptyCard title="Venue list unavailable"><p>Refresh your venue data to see reviews for your published venues.</p><Button type="button" variant="secondary" onClick={refresh}>Retry</Button></EmptyCard> : venues.length === 0 ? <EmptyCard title="Add your first venue"><p>Player reviews will appear here after you create and publish a venue.</p><Button as={Link} to="/vendor/venues/new">Create venue</Button></EmptyCard> : publishedVenues.length === 0 ? <EmptyCard title="No published venues yet"><p>Player reviews are available for published venues. Reviews for your published venues will appear here.</p><Button as={Link} to="/vendor/venues">Manage venues</Button></EmptyCard> : error ? <EmptyCard title="Reviews could not be loaded"><p>Retry to check player feedback for your published venues.</p><Button type="button" variant="secondary" onClick={load}>Retry reviews</Button></EmptyCard> : <EmptyCard title="No reviews yet"><p>Reviews from players will appear when a completed booking is reviewed.</p></EmptyCard>}
  </VendorPage>;
}
