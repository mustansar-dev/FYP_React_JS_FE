import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { backendUrl, EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, statusLabel, useLoad } from './shared';

export function VendorTournamentsPage() {
  const { user } = useAuth(); const result = useLoad('/tournaments?limit=50', []); const all = rowsOf(result.data, 'tournaments'); const tournaments = all.filter(item => item.organizerUserId === user?.id || item.organizer?.id === user?.id);
  return <VendorPage title="Tournament management" subtitle="Create competitions at your venue, reopen registration and record scores." actions={<><Button as={Link} to="/vendor/leaderboards" variant="secondary">Common leaderboard</Button><Button as={Link} to="/vendor/tournaments/new">Create tournament</Button></>}>
    <ErrorCard error={result.error} retry={result.load} />{result.loading ? <Card className="vendor-empty">Loading your tournaments…</Card> : tournaments.length ? <div className="vendor-card-grid">{tournaments.map(item => <Card className="vendor-tournament-card" key={item.id}><span className="status-pill">{statusLabel(item.status)}</span><h2>{item.title}</h2><p>{item.venue?.name} · {item.sport?.name} · {new Date(item.startsAt).toLocaleString()}</p><p>{item.registeredTeams || item.participants?.length || 0}/{item.maxTeams} teams · Registration {item.registrationOpen ? 'open' : 'closed'}</p><Button as={Link} to={`/vendor/tournaments/${item.id}`} variant="secondary">Manage tournament</Button></Card>)}</div> : <EmptyCard title="No tournaments hosted yet"><p>Create a tournament to reserve courts and invite players to register teams.</p></EmptyCard>}
  </VendorPage>;
}

export function VendorTournamentCreatePage() {
  const navigate = useNavigate(); const venuesResult = useLoad('/vendors/me/venues', []); const venues = rowsOf(venuesResult.data, 'venues'); const [sports, setSports] = useState([]); const [venueId, setVenueId] = useState(''); const [sportId, setSportId] = useState(''); const [courtIds, setCourtIds] = useState([]); const [form, setForm] = useState({ title: '', startsAt: '', endsAt: '', maxTeams: '8', teamSize: '1', entryFeePKR: '0', prizePKR: '0' }); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  useEffect(() => { apiRequest('/sports', { auth: false }).then(data => setSports(Array.isArray(data) ? data : [])).catch(requestError => setError(requestError.message)); }, []);
  useEffect(() => { if (!venueId && venues[0]) setVenueId(venues[0].id); }, [venueId, venues]);
  const venue = venues.find(item => item.id === venueId); const sport = sports.find(item => item.id === sportId); const courts = (venue?.grounds || []).filter(item => item.isActive !== false && (!sport || item.sport.toLowerCase() === sport.name.toLowerCase()));
  useEffect(() => { setCourtIds(current => current.filter(id => courts.some(item => item.id === id))); }, [venueId, sportId, venue?.grounds]);
  function toggleCourt(id) { setCourtIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]); }
  async function submit(event) {
    event.preventDefault(); if (!courtIds.length) { setError('Select at least one active court for the tournament.'); return; }
    setSaving(true); setError('');
    try {
      const tournament = await apiRequest('/tournaments', { method: 'POST', body: {
        venueId, sportId, courtIds, title: form.title.trim(), startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(),
        maxTeams: Number(form.maxTeams), teamSize: Number(form.teamSize), entryFeePerPlayerPaisa: Math.round(Number(form.entryFeePKR) * 100), prizePaisa: Math.round(Number(form.prizePKR) * 100),
      } });
      navigate(`/vendor/tournaments/${tournament.id}`, { replace: true, state: { notice: 'Tournament created and its court reservation saved.' } });
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setSaving(false); }
  }
  return <VendorPage title="Create a tournament" subtitle="Tournament court reservations are checked and saved by the backend." actions={<Button as={Link} to="/vendor/tournaments" variant="secondary">Back to tournaments</Button>}>
    <ErrorCard error={error || venuesResult.error} />
    <Card className="vendor-panel"><form className="vendor-form" onSubmit={submit}>
      <label className="vendor-field" htmlFor="tournament-venue">Venue<select id="tournament-venue" value={venueId} onChange={event => { setVenueId(event.target.value); setSportId(''); setCourtIds([]); }} required>{venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="vendor-field" htmlFor="tournament-sport">Sport<select id="tournament-sport" value={sportId} onChange={event => { setSportId(event.target.value); setCourtIds([]); }} required><option value="">Select a sport</option>{sports.filter(item => venue?.sports?.includes(item.name)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="vendor-field vendor-span" htmlFor="tournament-title">Tournament name<input id="tournament-title" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} maxLength={180} minLength={2} required /></label>
      <Field id="tournament-start" label="Starts" type="datetime-local" value={form.startsAt} onChange={event => setForm({ ...form, startsAt: event.target.value })} required />
      <Field id="tournament-end" label="Ends" type="datetime-local" value={form.endsAt} onChange={event => setForm({ ...form, endsAt: event.target.value })} required />
      <Field id="tournament-team-size" label="Players per team" type="number" min="1" max="50" value={form.teamSize} onChange={event => setForm({ ...form, teamSize: event.target.value })} required />
      <Field id="tournament-max-teams" label="Team capacity" type="number" min="2" max="64" value={form.maxTeams} onChange={event => setForm({ ...form, maxTeams: event.target.value })} required />
      <Field id="tournament-entry-fee" label="Entry fee per player (PKR)" type="number" min="0" value={form.entryFeePKR} onChange={event => setForm({ ...form, entryFeePKR: event.target.value })} required />
      <Field id="tournament-prize" label="Prize (PKR)" type="number" min="0" value={form.prizePKR} onChange={event => setForm({ ...form, prizePKR: event.target.value })} required />
      <fieldset className="vendor-check-group vendor-span"><legend>Reserve courts</legend>{courts.length ? <div className="vendor-check-list">{courts.map(item => <label key={item.id}><input type="checkbox" checked={courtIds.includes(item.id)} onChange={() => toggleCourt(item.id)} />{item.name} · {money(item.hourlyPricePKR)}/hour</label>)}</div> : <p>Select a venue and sport that has active courts.</p>}</fieldset>
      <p className="vendor-note vendor-span">The backend validates venue ownership, court sport, schedules, overlap and the start time. The server remains authoritative for tournament bookings.</p>
      <div className="vendor-form-actions vendor-span"><Button disabled={saving || !sportId || !courtIds.length}>{saving ? 'Creating tournament…' : 'Create tournament'}</Button></div>
    </form></Card>
  </VendorPage>;
}

export function VendorTournamentDetailPage() {
  const { tournamentId } = useParams(); const { state } = useLocation(); const result = useLoad(`/tournaments/${tournamentId}`); const tournament = result.data;
  const [conversations, setConversations] = useState([]); const [scores, setScores] = useState({}); const [status, setStatus] = useState('ACTIVE'); const [winner, setWinner] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [duePayments, setDuePayments] = useState([]); const [transferPayments, setTransferPayments] = useState([]); const navigate = useNavigate();
  useEffect(() => { if (!tournament) return; setScores(Object.fromEntries((tournament.participants || []).map(item => [item.id, { wins: String(item.wins || 0), points: String(item.points || 0) }]))); }, [tournament?.id, tournament?.participants]);
  const refreshRelated = useCallback(async () => {
    const [chats, due, transfers] = await Promise.all([apiRequest('/conversations'), apiRequest('/vendors/me/payments/venue-due?limit=50'), apiRequest('/vendors/me/payments/transfers?limit=50')]);
    setConversations(chats); setDuePayments((Array.isArray(due) ? due : []).filter(item => item.tournament?.id === tournamentId));
    setTransferPayments((Array.isArray(transfers) ? transfers : []).filter(item => item.tournament?.id === tournamentId));
    return Array.isArray(chats) ? chats : [];
  }, [tournamentId]);
  useEffect(() => {
    refreshRelated().catch(() => {});
    const onFocus = () => { if (document.visibilityState === 'visible') { result.load(); refreshRelated().catch(() => {}); } };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshRelated, result.load]);
  const chat = conversations.find(item => item.tournament?.id === tournamentId);
  async function setRegistration(open) {
    setBusy(true); setError(''); setNotice('');
    try { await apiRequest(`/tournaments/${tournamentId}/registration`, { method: 'PATCH', body: { open } }); setNotice(open ? 'Registration reopened for players.' : 'Registration closed.'); await result.load(); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  async function saveScores(event) {
    event.preventDefault(); if (!tournament?.participants?.length) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await apiRequest(`/tournaments/${tournamentId}/standings`, { method: 'PUT', body: {
        status, ...(winner ? { winnerTeamName: winner } : {}),
        results: tournament.participants.map(item => ({ participantId: item.id, wins: Number(scores[item.id]?.wins || 0), points: Number(scores[item.id]?.points || 0) })),
      } });
      setNotice('Tournament scores saved. Player and common leaderboards now use these standings.'); await result.load();
    } catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  async function openChat() {
    try { const latest = await refreshRelated(); const current = latest.find(item => item.tournament?.id === tournamentId); if (!current) throw new Error('Tournament chat is not available for this vendor account.'); navigate(`/vendor/chat/${current.id}`); }
    catch (requestError) { setError(requestError.message); }
  }
  async function markTournamentCash(item) {
    setBusy(true); setError('');
    try { await apiRequest(`/vendors/me/payments/${item.payment.id}/mark-cash-received`, { method: 'POST', body: { amountPaisa: item.payment.amountPaisa } }); setNotice('Tournament entry payment recorded.'); await refreshRelated(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function reviewTournamentTransfer(item, approve) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (approve) await apiRequest(`/vendors/me/payments/${item.payment.id}/approve-transfer`, { method: 'POST', body: {} });
      else {
        const reason = window.prompt('Reason for rejecting this transfer receipt (at least 5 characters):');
        if (reason === null) return;
        if (reason.trim().length < 5) throw new Error('Enter a rejection reason of at least 5 characters.');
        await apiRequest(`/vendors/me/payments/${item.payment.id}/reject-transfer`, { method: 'POST', body: { reason: reason.trim() } });
      }
      setNotice(approve ? 'Tournament bank transfer approved.' : 'Tournament transfer receipt rejected.'); await refreshRelated();
    } catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  async function viewTournamentReceipt(paymentId) {
    try { const result = await apiRequest(`/payments/${paymentId}/receipt`); if (!result.signedUrl) throw new Error('The receipt preview link was not returned.'); window.open(backendUrl(result.signedUrl), '_blank', 'noopener,noreferrer'); }
    catch (requestError) { setError(requestError.message); }
  }
  async function cancelTournament() {
    if (!window.confirm('Cancel this tournament? The backend will update its status and handle payment audit records.')) return;
    setBusy(true); setError('');
    try { await apiRequest(`/tournaments/${tournamentId}/cancel`, { method: 'POST', body: {} }); setNotice('Tournament cancelled.'); await result.load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }
  return <VendorPage title={tournament?.title || 'Tournament'} subtitle="Registration, scores, entry payments and group chat are connected to the same tournament record." actions={<><Button as={Link} to="/vendor/tournaments" variant="secondary">Back to tournaments</Button><Button variant="secondary" onClick={() => { result.load(); refreshRelated(); }}>Refresh</Button></>}>
    {state?.notice && <div role="status" className="form-message form-message-success">{state.notice}</div>}{notice && <div role="status" className="form-message form-message-success">{notice}</div>}<ErrorCard error={error || result.error} retry={result.load} />
    {result.loading ? <Card className="vendor-empty">Loading tournament…</Card> : tournament && <>
      <Card className="vendor-panel"><div className="vendor-panel-heading"><div><p className="account-kicker">{tournament.sport?.name} · {tournament.venue?.name}</p><h2>{tournament.title}</h2></div><span className="status-pill">{statusLabel(tournament.status)}</span></div>
        <p>{new Date(tournament.startsAt).toLocaleString()} – {new Date(tournament.endsAt).toLocaleString()}</p><p>{tournament.participants?.length || 0}/{tournament.maxTeams} teams · Registration {tournament.registrationOpen ? 'open' : 'closed'} · Team size {tournament.teamSize}</p>
        <div className="button-row"><Button type="button" onClick={openChat}>Open tournament group chat</Button>{tournament.status === 'UPCOMING' && <Button type="button" variant="secondary" disabled={busy} onClick={() => setRegistration(!tournament.registrationOpen)}>{tournament.registrationOpen ? 'Close registration' : 'Reopen team registration'}</Button>}<Button type="button" variant="quiet" onClick={cancelTournament} disabled={busy || ['CANCELLED', 'COMPLETED'].includes(tournament.status)}>Cancel tournament</Button></div>
      </Card>
      <Card className="vendor-panel"><div className="vendor-panel-heading"><div><h2>Registered teams and scores</h2><p>Scores are the source for tournament and common sport leaderboards.</p></div><Button as={Link} to="/vendor/leaderboards" variant="secondary">Common leaderboard</Button></div>
        {tournament.participants?.length ? <form onSubmit={saveScores}><div className="vendor-score-list">{tournament.participants.map(item => <div className="vendor-score-row" key={item.id}><div><strong>{item.teamName}</strong><small>{item.user?.name || 'Team lead'} · {(item.teamMemberNames || []).join(', ') || 'Individual'}</small></div><label>Wins<input type="number" min="0" max="1000" value={scores[item.id]?.wins ?? 0} onChange={event => setScores(current => ({ ...current, [item.id]: { ...current[item.id], wins: event.target.value } }))} /></label><label>Points<input type="number" min="0" max="1000000" value={scores[item.id]?.points ?? 0} onChange={event => setScores(current => ({ ...current, [item.id]: { ...current[item.id], points: event.target.value } }))} /></label></div>)}</div>
          <div className="vendor-form two-up"><label className="vendor-field" htmlFor="tournament-score-status">Tournament status<select id="tournament-score-status" value={status} onChange={event => setStatus(event.target.value)}><option value="ACTIVE">Active</option><option value="COMPLETED">Completed</option></select></label><label className="vendor-field" htmlFor="tournament-winner">Winner team (optional)<select id="tournament-winner" value={winner} onChange={event => setWinner(event.target.value)}><option value="">Choose winner</option>{tournament.participants.map(item => <option key={item.id} value={item.teamName}>{item.teamName}</option>)}</select></label></div>
          <Button disabled={busy}>{busy ? 'Saving scores…' : 'Save standings'}</Button></form> : <p className="empty-inline">No teams have registered yet. Registration counts update from the server when players join.</p>}
      </Card>
      <Card className="vendor-panel"><h2>Entry payments due at the venue</h2>{duePayments.length ? duePayments.map(item => <article className="vendor-payment-row" key={item.payment.id}><div><strong>{item.payer?.name || 'Team lead'} · {item.tournament?.title}</strong><p>{money(Number(item.payment.amountPaisa || 0) / 100)} · {statusLabel(item.payment.status)}</p></div><Button type="button" disabled={busy} onClick={() => markTournamentCash(item)}>Record cash received</Button></article>) : <p className="empty-inline">No tournament cash payments are waiting for confirmation.</p>}</Card>
      <Card className="vendor-panel"><h2>Bank transfer receipts awaiting review</h2>{transferPayments.length ? transferPayments.map(item => <article className="vendor-payment-row" key={item.payment.id}><div><strong>{item.payer?.name || 'Team lead'} · {item.tournament?.title}</strong><p>{money(Number(item.payment.amountPaisa || 0) / 100)} · {statusLabel(item.payment.status)}</p></div><div className="button-row"><Button type="button" variant="secondary" onClick={() => viewTournamentReceipt(item.payment.id)}>View receipt</Button><Button type="button" disabled={busy} onClick={() => reviewTournamentTransfer(item, true)}>Approve transfer</Button><Button type="button" variant="quiet" disabled={busy} onClick={() => reviewTournamentTransfer(item, false)}>Reject</Button></div></article>) : <p className="empty-inline">No tournament transfer receipts are waiting for review.</p>}</Card>
    </>}
  </VendorPage>;
}

export function VendorLeaderboardsPage() {
  const [sports, setSports] = useState([]); const [sportId, setSportId] = useState(''); const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  useEffect(() => { apiRequest('/sports', { auth: false }).then(data => setSports(Array.isArray(data) ? data : [])).catch(requestError => setError(requestError.message)); }, []);
  const load = useCallback(async () => { setLoading(true); setError(''); try { const query = new URLSearchParams({ limit: '100' }); if (sportId) query.set('sportId', sportId); setRows(await apiRequest(`/leaderboards?${query}`, { auth: false })); } catch (requestError) { setError(requestError.message); } finally { setLoading(false); } }, [sportId]);
  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);
  return <VendorPage title="Common leaderboard" subtitle="Players are ranked by the scores entered in hosted tournaments." actions={<Button variant="secondary" onClick={load}>Refresh</Button>}><ErrorCard error={error} />{loading ? <Card className="vendor-empty">Loading leaderboard…</Card> : rows.length ? <Card className="vendor-panel"><label className="vendor-field leaderboard-filter" htmlFor="leaderboard-sport">Sport<select id="leaderboard-sport" value={sportId} onChange={event => setSportId(event.target.value)}><option value="">All sports</option>{sports.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><div className="table-wrap"><table><thead><tr><th>Rank</th><th>Player</th><th>Sport</th><th>Wins</th><th>Points</th></tr></thead><tbody>{rows.map(item => <tr key={`${item.userId}:${item.sportId}`}><td>{item.rank}</td><td>{item.playerName}</td><td>{item.sport}</td><td>{item.wins}</td><td>{item.points}</td></tr>)}</tbody></table></div></Card> : <EmptyCard title="No registered players yet"><p>Players appear here after tournament registration and a vendor records scores for a sport.</p></EmptyCard>}</VendorPage>;
}
