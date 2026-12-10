import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, Field } from '../../components/ui';
import { apiRequest } from '../../services/apiClient';
import { useDialog } from '../../components/Dialog';
import TournamentLeaderboard from '../../components/TournamentLeaderboard';
import { RefundForm } from './RefundsPage';
import { backendUrl, EmptyCard, ErrorCard, VendorPage, formatError, money, rowsOf, statusLabel, useLoad } from './shared';
import Icon, { SportLabel } from '../../components/Icon';

const STATUS_FILTERS = [['ALL', 'All'], ['UPCOMING', 'Upcoming'], ['ACTIVE', 'Active'], ['COMPLETED', 'Completed'], ['CANCELLED', 'Cancelled']];
const statusOrder = { ACTIVE: 0, UPCOMING: 1, COMPLETED: 2, CANCELLED: 3 };

export function VendorTournamentsPage() {
  const { user } = useAuth(); const result = useLoad('/tournaments?limit=50', []); const [filter, setFilter] = useState('ALL');
  const all = rowsOf(result.data, 'tournaments').filter(item => item.organizerUserId === user?.id || item.organizer?.id === user?.id);
  const tournaments = all.filter(item => filter === 'ALL' || item.status === filter)
    .sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9) || (a.status === 'UPCOMING' ? String(a.startsAt).localeCompare(String(b.startsAt)) : String(b.startsAt).localeCompare(String(a.startsAt))));
  return <VendorPage title="Tournament management" subtitle="Create competitions at your venue, reopen registration and record scores." actions={<><Button as={Link} to="/vendor/leaderboards" variant="secondary">Common leaderboard</Button><Button as={Link} to="/vendor/tournaments/new">Create tournament</Button></>}>
    <ErrorCard error={result.error} retry={result.load} />
    <div className="analytics-presets tournament-status-filter" role="group" aria-label="Filter tournaments by status">{STATUS_FILTERS.map(([value, text]) => <button key={value} type="button" className={filter === value ? 'selected' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{text} ({value === 'ALL' ? all.length : all.filter(item => item.status === value).length})</button>)}</div>
    {result.loading ? <Card className="vendor-empty">Loading your tournaments…</Card> : tournaments.length ? <div className="vendor-card-grid">{tournaments.map(item => <Card className="vendor-tournament-card" key={item.id}><span className={`status-pill${item.status === 'ACTIVE' ? ' status-live' : ''}`}>{statusLabel(item.status)}</span><h2>{item.title}</h2><p className="icon-line">{item.sport?.name && <SportLabel sport={item.sport} />}<span className="icon-label"><Icon name="venue" size={15} />{item.venue?.name}</span></p><p className="icon-line"><Icon name="calendar" size={15} />{new Date(item.startsAt).toLocaleString()}</p><p className="icon-line"><Icon name="users" size={15} />{item.registeredTeams || item.participants?.length || 0}/{item.maxTeams} teams · Registration {item.registrationOpen ? 'open' : 'closed'}</p><Button as={Link} to={`/vendor/tournaments/${item.id}`} variant="secondary">Manage tournament</Button></Card>)}</div> : all.length ? <EmptyCard title="No tournaments in this filter"><p>Choose another status to see your other tournaments.</p></EmptyCard> : <EmptyCard title="No tournaments hosted yet"><p>Create a tournament to reserve courts and invite players to register teams.</p></EmptyCard>}
  </VendorPage>;
}

export function VendorTournamentCreatePage() {
  const navigate = useNavigate(); const venuesResult = useLoad('/vendors/me/venues', []); const venues = rowsOf(venuesResult.data, 'venues'); const [sports, setSports] = useState([]); const [venueId, setVenueId] = useState(''); const [sportId, setSportId] = useState(''); const [courtIds, setCourtIds] = useState([]); const [form, setForm] = useState({ title: '', startsAt: '', endsAt: '', maxTeams: '8', teamSize: '1', entryFeePKR: '0', prizePKR: '0' }); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  useEffect(() => { apiRequest('/sports', { auth: false }).then(data => setSports(Array.isArray(data) ? data : [])).catch(requestError => setError(requestError.message)); }, []);
  useEffect(() => { if (!venueId && venues[0]) setVenueId(venues[0].id); }, [venueId, venues]);
  const venue = venues.find(item => item.id === venueId); const sport = sports.find(item => item.id === sportId); const courts = useMemo(() => (venue?.grounds || []).filter(item => item.isActive !== false && (!sport || item.sport.toLowerCase() === sport.name.toLowerCase())), [venue, sport]);
  useEffect(() => { setCourtIds(current => current.filter(id => courts.some(item => item.id === id))); }, [courts]);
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
      <div className="vendor-form-actions vendor-span"><Button type="submit" disabled={saving || !sportId || !courtIds.length}>{saving ? 'Creating tournament…' : 'Create tournament'}</Button></div>
    </form></Card>
  </VendorPage>;
}

const toLocalInput = iso => { if (!iso) return ''; const date = new Date(iso); const pad = value => String(value).padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`; };
const PRIZE_METHODS = [['CASH', 'Cash'], ['BANK_TRANSFER', 'Bank transfer'], ['JAZZCASH', 'JazzCash'], ['EASYPAISA', 'Easypaisa'], ['OTHER', 'Other']];

function TournamentEditor({ tournament, onSaved, onCancel }) {
  const venues = useLoad('/vendors/me/venues', []);
  const venue = rowsOf(venues.data, 'venues').find(item => item.id === tournament.venue?.id);
  const courts = (venue?.grounds || []).filter(item => item.isActive !== false && item.sport?.toLowerCase() === tournament.sport?.name?.toLowerCase());
  const teams = tournament.participants?.length || 0;
  const [form, setForm] = useState({
    title: tournament.title, startsAt: toLocalInput(tournament.startsAt), endsAt: toLocalInput(tournament.endsAt),
    maxTeams: String(tournament.maxTeams), teamSize: String(tournament.teamSize),
    entryFeePKR: String((tournament.entryFeePerPlayerPaisa || 0) / 100), prizePKR: String((tournament.prizePaisa || 0) / 100),
    courtIds: [...new Set((tournament.reservations || []).map(item => item.court?.id || item.courtId).filter(Boolean))],
  });
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  async function save(event) {
    event.preventDefault();
    if (!form.courtIds.length) { setError('Keep at least one court reserved.'); return; }
    setBusy(true); setError('');
    const body = {};
    if (form.title.trim() !== tournament.title) body.title = form.title.trim();
    const startsAt = new Date(form.startsAt).toISOString(); const endsAt = new Date(form.endsAt).toISOString();
    if (startsAt !== tournament.startsAt || endsAt !== tournament.endsAt) { body.startsAt = startsAt; body.endsAt = endsAt; }
    const currentCourts = [...new Set((tournament.reservations || []).map(item => item.court?.id || item.courtId))].sort().join(',');
    if ([...form.courtIds].sort().join(',') !== currentCourts) body.courtIds = form.courtIds;
    if (Number(form.maxTeams) !== tournament.maxTeams) body.maxTeams = Number(form.maxTeams);
    if (!teams && Number(form.teamSize) !== tournament.teamSize) body.teamSize = Number(form.teamSize);
    if (!teams && Math.round(Number(form.entryFeePKR) * 100) !== tournament.entryFeePerPlayerPaisa) body.entryFeePerPlayerPaisa = Math.round(Number(form.entryFeePKR) * 100);
    if (Math.round(Number(form.prizePKR) * 100) !== tournament.prizePaisa) body.prizePaisa = Math.round(Number(form.prizePKR) * 100);
    if (!Object.keys(body).length) { setBusy(false); onCancel(); return; }
    try { await apiRequest(`/tournaments/${tournament.id}`, { method: 'PATCH', body }); onSaved(teams ? 'Tournament updated. Registered teams were notified.' : 'Tournament updated.'); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  return <Card className="vendor-panel"><div className="vendor-panel-heading"><div><h2>Edit tournament</h2><p>Changes are checked against your courts’ hours, blocks and other bookings.</p></div><Button type="button" variant="quiet" onClick={onCancel}>Close</Button></div>
    <form className="vendor-form" onSubmit={save}>
      <label className="vendor-field vendor-span" htmlFor="edit-tournament-title">Tournament name<input id="edit-tournament-title" value={form.title} minLength={2} maxLength={180} required onChange={event => set('title', event.target.value)} /></label>
      <Field id="edit-tournament-start" label="Starts" type="datetime-local" value={form.startsAt} onChange={event => set('startsAt', event.target.value)} required />
      <Field id="edit-tournament-end" label="Ends" type="datetime-local" value={form.endsAt} onChange={event => set('endsAt', event.target.value)} required />
      <Field id="edit-tournament-max" label="Team capacity" type="number" min={Math.max(2, teams)} max="64" value={form.maxTeams} onChange={event => set('maxTeams', event.target.value)} required hint={teams ? `${teams} teams already registered.` : undefined} />
      <Field id="edit-tournament-size" label="Players per team" type="number" min="1" max="50" value={form.teamSize} disabled={teams > 0} onChange={event => set('teamSize', event.target.value)} hint={teams ? 'Locked after teams register.' : undefined} />
      <Field id="edit-tournament-fee" label="Entry fee per player (PKR)" type="number" min="0" value={form.entryFeePKR} disabled={teams > 0} onChange={event => set('entryFeePKR', event.target.value)} hint={teams ? 'Locked after teams register and pay.' : undefined} />
      <Field id="edit-tournament-prize" label="Prize (PKR)" type="number" min="0" value={form.prizePKR} onChange={event => set('prizePKR', event.target.value)} />
      <fieldset className="vendor-check-group vendor-span"><legend>Reserved courts</legend>{venues.loading ? <p>Loading courts…</p> : courts.length ? <div className="vendor-check-list">{courts.map(item => <label key={item.id}><input type="checkbox" checked={form.courtIds.includes(item.id)} onChange={() => set('courtIds', form.courtIds.includes(item.id) ? form.courtIds.filter(id => id !== item.id) : [...form.courtIds, item.id])} />{item.name}</label>)}</div> : <p>No active courts for this sport at the venue.</p>}</fieldset>
      {error && <p className="form-message form-message-error vendor-span" role="alert">{error}</p>}
      <div className="vendor-form-actions vendor-span"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button></div>
    </form>
  </Card>;
}

function PrizePanel({ tournament, onSaved }) {
  const [method, setMethod] = useState('BANK_TRANSFER'); const [reference, setReference] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const teams = tournament.participants || [];
  const recorded = teams.find(item => item.teamName === tournament.winnerTeamName);
  const [chosenTeam, setChosenTeam] = useState(recorded?.teamName || '');
  const winner = teams.find(item => item.teamName === (recorded ? recorded.teamName : chosenTeam));
  async function pay(event) {
    event.preventDefault(); setBusy(true); setError('');
    if (!winner) { setError('Choose the team that won.'); setBusy(false); return; }
    try { await apiRequest(`/tournaments/${tournament.id}/prize-payout`, { method: 'POST', body: { method, ...(reference.trim() ? { reference: reference.trim() } : {}), ...(!recorded ? { winnerTeamName: winner.teamName } : {}) } }); onSaved('Prize payout recorded. The winner has been notified.'); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  return <Card className="vendor-panel prize-panel"><div className="vendor-panel-heading"><div><p className="account-kicker">Prize</p><h2>{money(tournament.prizePaisa / 100)} {tournament.prizeStatus === 'PAID' ? 'paid' : 'to pay'}</h2></div><span className={`status-pill${tournament.prizeStatus === 'PAID' ? ' status-live' : ''}`}>{tournament.prizeStatus === 'PAID' ? 'Paid' : 'Waiting'}</span></div>
    {tournament.prizeStatus === 'PAID' ? <p>Sent to {recorded?.user?.name || tournament.winnerTeamName || 'the winner'} via {PRIZE_METHODS.find(([value]) => value === tournament.prizePayoutMethod)?.[1] || statusLabel(tournament.prizePayoutMethod)}{tournament.prizePayoutReference ? ` · ref ${tournament.prizePayoutReference}` : ''}{tournament.prizePaidAt ? ` on ${new Date(tournament.prizePaidAt).toLocaleDateString()}` : ''}.</p>
      : !teams.length ? <p>No teams registered, so there is no prize to pay.</p>
        : <form className="vendor-form two-up" onSubmit={pay}>{recorded ? <p className="vendor-span">Send the prize to <strong>{recorded.teamName}</strong>{recorded.user?.name ? ` (captain ${recorded.user.name})` : ''}, then record it here so they are notified.</p>
          : <label className="vendor-field vendor-span" htmlFor="prize-winner">Winning team{tournament.winnerTeamName ? ` (recorded as “${tournament.winnerTeamName}”, which is not a registered team)` : ''}<select id="prize-winner" value={chosenTeam} onChange={event => setChosenTeam(event.target.value)} required><option value="">Choose the winner</option>{teams.map(item => <option key={item.id} value={item.teamName}>{item.teamName} · {item.user?.name}</option>)}</select></label>}
          <label className="vendor-field" htmlFor="prize-method">Paid by<select id="prize-method" value={method} onChange={event => setMethod(event.target.value)}>{PRIZE_METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="vendor-field" htmlFor="prize-reference">Reference (optional)<input id="prize-reference" value={reference} maxLength={120} onChange={event => setReference(event.target.value)} placeholder="Transaction ID" /></label>
          {error && <p className="form-message form-message-error vendor-span" role="alert">{error}</p>}
          <div className="vendor-form-actions vendor-span"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Record prize payout'}</Button></div></form>}
  </Card>;
}

export function VendorTournamentDetailPage() {
  const { tournamentId } = useParams(); const { state } = useLocation(); const result = useLoad(`/tournaments/${tournamentId}`); const tournament = result.data;
  const dialog = useDialog();
  const [scores, setScores] = useState({}); const [winner, setWinner] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [duePayments, setDuePayments] = useState([]); const [transferPayments, setTransferPayments] = useState([]); const [refunds, setRefunds] = useState([]); const [editing, setEditing] = useState(false); const [boardKey, setBoardKey] = useState(0); const navigate = useNavigate();
  useEffect(() => { if (!tournament) return; setScores(Object.fromEntries((tournament.participants || []).map(item => [item.id, { wins: String(item.wins || 0), points: String(item.points || 0) }]))); }, [tournament]);
  const refreshRelated = useCallback(async () => {
    const [chats, due, transfers, pendingRefunds] = await Promise.all([apiRequest('/conversations'), apiRequest('/vendors/me/payments/venue-due?limit=50'), apiRequest('/vendors/me/payments/transfers?limit=50'), apiRequest('/vendors/me/payments/refunds?limit=50').catch(() => [])]);
    setDuePayments((Array.isArray(due) ? due : []).filter(item => item.tournament?.id === tournamentId));
    setTransferPayments((Array.isArray(transfers) ? transfers : []).filter(item => item.tournament?.id === tournamentId));
    setRefunds((Array.isArray(pendingRefunds) ? pendingRefunds : []).filter(item => item.tournament?.id === tournamentId));
    return Array.isArray(chats) ? chats : [];
  }, [tournamentId]);
  const reload = result.load;
  useEffect(() => {
    refreshRelated().catch(() => {});
    const onFocus = () => { if (document.visibilityState === 'visible') { reload(); refreshRelated().catch(() => {}); } };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshRelated, reload]);
  async function act(action, success) {
    setBusy(true); setError(''); setNotice('');
    try { const done = await action(); if (done === false) return; setNotice(success); await result.load(); await refreshRelated(); setBoardKey(key => key + 1); }
    catch (requestError) { setError(formatError(requestError)); }
    finally { setBusy(false); }
  }
  const setRegistration = open => act(() => apiRequest(`/tournaments/${tournamentId}/registration`, { method: 'PATCH', body: { open } }), open ? 'Registration reopened for players.' : 'Registration closed.');
  function saveScores(event) {
    event.preventDefault(); if (!tournament?.participants?.length) return;
    act(() => apiRequest(`/tournaments/${tournamentId}/standings`, { method: 'PUT', body: {
      results: tournament.participants.map(item => ({ participantId: item.id, wins: Number(scores[item.id]?.wins || 0), points: Number(scores[item.id]?.points || 0) })),
    } }), 'Scores saved. The tournament leaderboard is updated.');
  }
  const completeTournament = () => act(async () => {
    if (!await dialog.confirm({ title: 'Mark this tournament as completed?', message: `${winner ? `${winner} will be recorded as the winner. ` : ''}Registration stays closed and the result is final.${winner && tournament.prizePaisa > 0 ? ' The prize payout then waits for you below.' : ''}`, confirmLabel: 'Complete tournament' })) return false;
    return apiRequest(`/tournaments/${tournamentId}/complete`, { method: 'POST', body: winner ? { winnerTeamName: winner } : {} });
  }, 'Tournament marked as completed.');
  async function openChat() {
    try { const latest = await refreshRelated(); const current = latest.find(item => item.tournament?.id === tournamentId); if (!current) throw new Error('Tournament chat is not available for this vendor account.'); navigate(`/vendor/chat/${current.id}`); }
    catch (requestError) { setError(requestError.message); }
  }
  const markTournamentCash = item => act(() => apiRequest(`/vendors/me/payments/${item.payment.id}/mark-cash-received`, { method: 'POST', body: { amountPaisa: item.payment.amountPaisa } }), 'Tournament entry payment recorded.');
  const reviewTournamentTransfer = (item, approve) => act(async () => {
    if (approve) return apiRequest(`/vendors/me/payments/${item.payment.id}/approve-transfer`, { method: 'POST', body: {} });
    const reason = await dialog.prompt({ title: 'Reject this transfer receipt?', message: 'The team captain sees your reason and can upload a new receipt.', label: 'Reason', minLength: 5, confirmLabel: 'Reject receipt', tone: 'danger' });
    if (reason === null) return false;
    return apiRequest(`/vendors/me/payments/${item.payment.id}/reject-transfer`, { method: 'POST', body: { reason } });
  }, approve ? 'Tournament bank transfer approved.' : 'Tournament transfer receipt rejected.');
  async function viewTournamentReceipt(paymentId) {
    try { const receipt = await apiRequest(`/payments/${paymentId}/receipt`); if (!receipt.signedUrl) throw new Error('The receipt preview link was not returned.'); window.open(backendUrl(receipt.signedUrl), '_blank', 'noopener,noreferrer'); }
    catch (requestError) { setError(requestError.message); }
  }
  const cancelTournament = () => act(async () => {
    const reason = await dialog.prompt({ title: 'Cancel this tournament?', message: 'Courts are released and every team is notified. Paid entry fees go to your refund queue (online test payments refund automatically).', label: 'Reason for teams (optional)', minLength: 0, confirmLabel: 'Cancel tournament', cancelLabel: 'Keep tournament', tone: 'danger' });
    if (reason === null) return false;
    return apiRequest(`/tournaments/${tournamentId}/cancel`, { method: 'POST', body: reason ? { reason } : {} });
  }, 'Tournament cancelled. Teams were notified.');
  const editable = tournament?.status === 'UPCOMING' && new Date(tournament.startsAt) > new Date();
  return <VendorPage title={tournament?.title || 'Tournament'} subtitle="Registration, scores, standings, payments and group chat for this tournament." actions={<><Button as={Link} to="/vendor/tournaments" variant="secondary">Back to tournaments</Button><Button variant="secondary" onClick={() => { result.load(); refreshRelated(); setBoardKey(key => key + 1); }}>Refresh</Button></>}>
    {state?.notice && <div role="status" className="form-message form-message-success">{state.notice}</div>}{notice && <div role="status" className="form-message form-message-success">{notice}</div>}<ErrorCard error={error || result.error} retry={result.load} />
    {result.loading && !tournament ? <Card className="vendor-empty">Loading tournament…</Card> : tournament && <>
      <Card className="vendor-panel"><div className="vendor-panel-heading"><div><p className="account-kicker"><SportLabel sport={tournament.sport} /> · {tournament.venue?.name}</p><h2>{tournament.title}</h2></div><span className={`status-pill${tournament.status === 'ACTIVE' ? ' status-live' : ''}`}>{statusLabel(tournament.status)}</span></div>
        <p>{new Date(tournament.startsAt).toLocaleString()} – {new Date(tournament.endsAt).toLocaleString()}</p><p>{tournament.participants?.length || 0}/{tournament.maxTeams} teams · Registration {tournament.registrationOpen ? 'open' : 'closed'} · Team size {tournament.teamSize} · Entry {money((tournament.entryFeePerPlayerPaisa || 0) / 100)} per player · Prize {money((tournament.prizePaisa || 0) / 100)}</p>
        <p className="tournament-courts">Courts: {[...new Set((tournament.reservations || []).map(item => item.court?.name).filter(Boolean))].join(', ') || '—'}</p>
        <div className="button-row"><Button type="button" onClick={openChat}>Open group chat</Button>{editable && <Button type="button" variant="secondary" onClick={() => setEditing(true)} disabled={editing}>Edit tournament</Button>}{tournament.status === 'UPCOMING' && <Button type="button" variant="secondary" disabled={busy} onClick={() => setRegistration(!tournament.registrationOpen)}>{tournament.registrationOpen ? 'Close registration' : 'Reopen registration'}</Button>}<Button type="button" variant="quiet" className="bk-danger" onClick={cancelTournament} disabled={busy || ['CANCELLED', 'COMPLETED'].includes(tournament.status)}>Cancel tournament</Button></div>
      </Card>
      {editing && editable && <TournamentEditor tournament={tournament} onCancel={() => setEditing(false)} onSaved={message => { setEditing(false); setNotice(message); result.load(); }} />}
      <Card className="vendor-panel tournament-status-panel"><div className="vendor-panel-heading"><div><p className="account-kicker">Tournament status</p><h2>{tournament.status === 'UPCOMING' ? 'Upcoming' : tournament.status === 'ACTIVE' ? 'In progress' : tournament.status === 'COMPLETED' ? 'Completed' : 'Cancelled'}</h2></div></div>
        {tournament.status === 'UPCOMING' && <p>It becomes <strong>Active</strong> automatically at {new Date(tournament.startsAt).toLocaleString()}, and team registration closes then. You can edit it until then.</p>}
        {tournament.status === 'ACTIVE' && <><p>Started {new Date(tournament.startsAt).toLocaleString()}. Save the final scores below, then mark the tournament as completed.</p>
          <div className="vendor-form two-up"><label className="vendor-field" htmlFor="tournament-winner">Winner team{tournament.prizePaisa > 0 ? ' (needed to pay the prize)' : ' (optional)'}<select id="tournament-winner" value={winner} onChange={event => setWinner(event.target.value)}><option value="">No winner recorded</option>{(tournament.participants || []).map(item => <option key={item.id} value={item.teamName}>{item.teamName}</option>)}</select></label></div>
          <Button type="button" disabled={busy} onClick={completeTournament}>{busy ? 'Completing…' : 'Mark tournament as completed'}</Button></>}
        {tournament.status === 'COMPLETED' && <p>This tournament is finished{tournament.winnerTeamName ? <> · Winner: <strong>{tournament.winnerTeamName}</strong></> : ''}.</p>}
        {tournament.status === 'CANCELLED' && <p>This tournament was cancelled. Its courts were released.</p>}
      </Card>
      {tournament.status === 'COMPLETED' && tournament.prizePaisa > 0 && <PrizePanel tournament={tournament} onSaved={message => { setNotice(message); result.load(); }} />}
      <Card className="vendor-panel"><TournamentLeaderboard tournamentId={tournament.id} winnerTeamName={tournament.winnerTeamName} refreshKey={boardKey} /></Card>
      <Card className="vendor-panel"><div className="vendor-panel-heading"><div><h2>Record scores</h2><p>Scores feed this tournament’s leaderboard and the common sport leaderboard.</p></div><Button as={Link} to="/vendor/leaderboards" variant="secondary">Common leaderboard</Button></div>
        {tournament.participants?.length ? <form onSubmit={saveScores}><div className="vendor-score-list">{tournament.participants.map(item => <div className="vendor-score-row" key={item.id}><div><strong>{item.teamName}</strong><small>{item.user?.name || 'Team lead'} · {(item.teamMemberNames || []).join(', ') || 'Individual'} · entry {statusLabel(item.paymentStatus)}</small></div><label>Wins<input type="number" min="0" max="1000" value={scores[item.id]?.wins ?? 0} onChange={event => setScores(current => ({ ...current, [item.id]: { ...current[item.id], wins: event.target.value } }))} /></label><label>Points<input type="number" min="0" max="1000000" value={scores[item.id]?.points ?? 0} onChange={event => setScores(current => ({ ...current, [item.id]: { ...current[item.id], points: event.target.value } }))} /></label></div>)}</div>
          <Button type="submit" disabled={busy || tournament.status === 'CANCELLED'}>{busy ? 'Saving scores…' : 'Save scores'}</Button></form> : <p className="empty-inline">No teams have registered yet.</p>}
      </Card>
      {refunds.length > 0 && <Card className="vendor-panel"><h2>Entry fees to refund</h2>{refunds.map(item => <article className="vendor-payment-row" key={item.payment.id}><div><strong>{item.payer?.name || 'Team lead'}{item.tournament?.teamName ? ` · ${item.tournament.teamName}` : ''}</strong><p>{money(Number(item.payment.amountPaisa || 0) / 100)} · paid by {statusLabel(item.payment.method)}</p></div><RefundForm compact payment={item.payment} onDone={() => { setNotice('Refund recorded. The player has been notified.'); refreshRelated(); }} /></article>)}</Card>}
      <Card className="vendor-panel"><h2>Entry payments due at the venue</h2>{duePayments.length ? duePayments.map(item => <article className="vendor-payment-row" key={item.payment.id}><div><strong>{item.payer?.name || 'Team lead'}</strong><p>{money(Number(item.payment.amountPaisa || 0) / 100)} · {statusLabel(item.payment.status)}</p></div><Button type="button" disabled={busy} onClick={() => markTournamentCash(item)}>Record cash received</Button></article>) : <p className="empty-inline">No cash entry fees are waiting.</p>}</Card>
      <Card className="vendor-panel"><h2>Bank transfer receipts awaiting review</h2>{transferPayments.length ? transferPayments.map(item => <article className="vendor-payment-row" key={item.payment.id}><div><strong>{item.payer?.name || 'Team lead'}</strong><p>{money(Number(item.payment.amountPaisa || 0) / 100)} · {statusLabel(item.payment.status)}</p></div><div className="button-row"><Button type="button" variant="secondary" onClick={() => viewTournamentReceipt(item.payment.id)}>View receipt</Button><Button type="button" disabled={busy} onClick={() => reviewTournamentTransfer(item, true)}>Approve</Button><Button type="button" variant="quiet" disabled={busy} onClick={() => reviewTournamentTransfer(item, false)}>Reject</Button></div></article>) : <p className="empty-inline">No transfer receipts are waiting for review.</p>}</Card>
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
