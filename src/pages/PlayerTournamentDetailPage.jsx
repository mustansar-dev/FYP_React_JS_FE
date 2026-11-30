import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { uploadPaymentReceipt } from '../services/uploads';

const money = paisa => `PKR ${(Number(paisa || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase());
const dateTime = value => value ? new Date(value).toLocaleString() : 'Time not available';

export default function PlayerTournamentDetailPage() {
  const { tournamentId } = useParams();
  const navigate = useNavigate();
  const [tournament, setTournament] = useState(null);
  const [team, setTeam] = useState(null);
  const [payment, setPayment] = useState(null);
  const [instructions, setInstructions] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [teamName, setTeamName] = useState('');
  const [memberNames, setMemberNames] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('ONLINE');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [detail, teamResult, chats, standings] = await Promise.all([
        apiRequest(`/tournaments/${tournamentId}`, { auth: false }),
        apiRequest(`/tournaments/${tournamentId}/teams/me`).catch(requestError => requestError.code === 'TEAM_NOT_FOUND' ? null : Promise.reject(requestError)),
        apiRequest('/conversations'),
        apiRequest(`/tournaments/${tournamentId}/leaderboard`, { auth: false }),
      ]);
      setTournament(detail); setTeam(teamResult); setConversations(Array.isArray(chats) ? chats : []); setLeaderboard(Array.isArray(standings) ? standings : []);
      setPayment(teamResult?.activePayment || null);
      setPaymentMethod(teamResult?.activePayment?.method || 'ONLINE');
      setTeamName(teamResult?.participant?.teamName || '');
      setMemberNames((teamResult?.participant?.teamMemberNames || []).join('\n'));
      if (teamResult?.activePayment?.method === 'BANK_TRANSFER') {
        const details = await apiRequest(`/tournaments/${tournamentId}/payment-instructions`);
        setInstructions(details);
      } else setInstructions(null);
    } catch (requestError) { setError(requestError.message); }
    finally { setLoading(false); }
  }, [tournamentId]);
  useEffect(() => {
    load();
    const onFocus = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  const activePayment = payment || team?.activePayment;
  const participant = team?.participant;
  const registered = Boolean(participant);
  const teamSize = Number(tournament?.teamSize || 1);
  const teamTotalPaisa = Number(participant?.totalEntryFeePaisa ?? tournament?.entryFeePerPlayerPaisa * teamSize ?? 0);
  const chat = conversations.find(item => item.tournament?.id === tournamentId);
  const registrations = Number(tournament?.registeredTeams ?? tournament?.participants?.length ?? 0);
  const canRegister = tournament?.status === 'UPCOMING' && tournament?.registrationOpen && registrations < Number(tournament?.maxTeams || 0) && new Date(tournament?.startsAt) > new Date();

  async function startPayment(method) {
    if (teamTotalPaisa <= 0) return;
    const result = await apiRequest(`/tournaments/${tournamentId}/teams/me/payments`, { method: 'POST', body: { method } });
    const next = result.payment || result;
    setPayment(next); setPaymentMethod(method);
    if (method === 'BANK_TRANSFER') {
      const details = await apiRequest(`/tournaments/${tournamentId}/payment-instructions`);
      setInstructions(details);
      setNotice('Team entry is registered. Transfer the full team fee and submit the receipt for vendor review.');
      return;
    }
    setInstructions(null);
    if (method === 'PAY_AT_VENUE') {
      setNotice(`${money(next.amountPaisa)} is due at the tournament venue. The vendor will confirm collection.`);
      return;
    }
    const checkout = await apiRequest(`/payments/${next.id}/checkout`, { method: 'POST', body: {} });
    if (checkout.checkoutUrl) {
      window.location.assign(checkout.checkoutUrl);
      setNotice('Checkout opened. Payment remains pending until the server confirms it.');
    } else if (checkout.simulation || next.provider === 'DEVELOPMENT_MOCK') {
      setNotice('Development payment simulation only. No money moved; choose a result below if you want to demonstrate the flow.');
    } else throw new Error('The server did not return a checkout link. Your team remains registered; retry payment from this screen.');
  }

  async function register(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const names = memberNames.split('\n').map(value => value.trim()).filter(Boolean);
    if (names.length !== teamSize - 1) { setError(`Enter exactly ${teamSize - 1} teammate name(s).`); setBusy(false); return; }
    try {
      await apiRequest(`/tournaments/${tournamentId}/teams`, { method: 'POST', body: { teamName: teamName.trim(), teamMemberNames: names } });
      setNotice('Team registration saved. Set up the team entry payment below.');
      const result = await apiRequest(`/tournaments/${tournamentId}/teams/me`);
      setTeam(result); setPayment(result.activePayment || null);
      await load();
      if (Number(tournament?.entryFeePerPlayerPaisa || 0) > 0) await startPayment(paymentMethod);
    } catch (requestError) { setError(requestError.message); await load(); }
    finally { setBusy(false); }
  }

  async function retryPayment() {
    setBusy(true); setError(''); setNotice('');
    try { await startPayment(paymentMethod); await load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function uploadReceipt(event) {
    event.preventDefault(); const file = event.currentTarget.elements.receipt.files?.[0];
    if (!activePayment?.id || !file) return;
    setBusy(true); setError(''); setNotice('');
    try { await uploadPaymentReceipt(activePayment.id, file); setNotice('Receipt submitted for vendor review. Payment is still pending until the vendor approves it.'); event.currentTarget.reset(); await load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function simulate(result) {
    if (!activePayment?.id) return;
    setBusy(true); setError('');
    try { await apiRequest(`/payments/${activePayment.id}/simulate`, { method: 'POST', body: { result } }); setNotice(`Development simulation recorded: ${result}.`); await load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function withdraw() {
    if (!window.confirm('Withdraw your team? A settled payment may become refund pending.')) return;
    setBusy(true); setError(''); setNotice('');
    try { const result = await apiRequest(`/tournaments/${tournamentId}/teams/me`, { method: 'DELETE' }); setNotice(result.refundStatus === 'REFUND_PENDING' ? 'Team withdrawn. A refund is pending vendor review.' : 'Team withdrawn.'); await load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  function shareBankDetails() {
    if (!instructions) return;
    const message = [
      `Tournament: ${tournament.title}`, `Team: ${participant?.teamName || teamName}`,
      `Team entry total: ${money(teamTotalPaisa)}`, `Bank: ${instructions.bankName}`,
      `Account title: ${instructions.accountTitle}`, instructions.iban && `IBAN: ${instructions.iban}`,
      instructions.accountNumber && `Account number: ${instructions.accountNumber}`, instructions.instructions,
    ].filter(Boolean).join('\n');
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  }

  async function openChat() {
    if (!chat) { setError('Tournament chat is not available for this account yet.'); return; }
    try { await apiRequest('/notifications/read-all', { method: 'POST', body: { conversationId: chat.id } }); navigate(`/player/chat/${chat.id}`); }
    catch (requestError) { setError(requestError.message); }
  }

  return <WorkspaceFrame role="player"><section className="feature-page">
    <Link className="back-link" to="/player/tournaments">← Tournaments</Link>
    <div className="feature-heading"><div><p className="account-kicker">Tournament registration</p><h1>{tournament?.title || 'Tournament details'}</h1><p className="account-subtitle">Registration counts, payment and standings refresh from PlaySpot.</p></div><Button variant="secondary" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</Button></div>
    {(error) && <div role="alert" className="form-message form-message-error">{error}</div>}{notice && <div role="status" className="form-message form-message-success">{notice}</div>}
    {loading ? <Card className="feature-card">Loading tournament…</Card> : tournament && <div className="feature-columns">
      <Card className="feature-card"><p>{tournament.sport?.name} · {tournament.venue?.name} · {label(tournament.status)}</p><h2>{tournament.title}</h2><p>{dateTime(tournament.startsAt)} · {registrations}/{tournament.maxTeams} teams · {Math.max(0, Number(tournament.maxTeams) - registrations)} spots left</p><p>Team size {teamSize} · {money(tournament.entryFeePerPlayerPaisa)} per player · Total team fee {money(teamTotalPaisa)}</p>
        {registered ? <><h3>Your team: {participant.teamName}</h3><p>{participant.teamMemberNames?.join(', ') || 'Individual entry'} · Payment {label(participant.paymentStatus)}</p><Button type="button" variant="secondary" onClick={withdraw} disabled={busy}>Withdraw team</Button>
          {teamTotalPaisa > 0 && <section className="tournament-payment"><h3>Team entry payment</h3>{activePayment ? <p><strong>{label(activePayment.method)} · {label(activePayment.status)}</strong> · {money(activePayment.amountPaisa)}</p> : <>
              <label className="discovery-field" htmlFor="tournament-payment-method">Payment method<select id="tournament-payment-method" value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="ONLINE">Online checkout</option><option value="PAY_AT_VENUE">Pay at venue</option><option value="BANK_TRANSFER">Bank transfer</option></select></label>
              <Button type="button" onClick={retryPayment} disabled={busy}>{busy ? 'Starting payment…' : 'Continue to payment'}</Button>
            </>}
            {activePayment && ['FAILED', 'REJECTED', 'CANCELLED'].includes(activePayment.status) && <><label className="discovery-field" htmlFor="tournament-payment-retry">Choose another method<select id="tournament-payment-retry" value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="ONLINE">Online checkout</option><option value="PAY_AT_VENUE">Pay at venue</option><option value="BANK_TRANSFER">Bank transfer</option></select></label><Button type="button" onClick={retryPayment} disabled={busy}>Retry payment</Button></>}
            {activePayment?.method === 'ONLINE' && activePayment.provider === 'DEVELOPMENT_MOCK' && ['PENDING', 'FAILED', 'CANCELLED'].includes(activePayment.status) && <div className="button-row"><Button type="button" variant="secondary" disabled={busy} onClick={() => simulate('succeeded')}>Simulate success (development)</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => simulate('failed')}>Simulate failure</Button></div>}
            {activePayment?.method === 'PAY_AT_VENUE' && <p className="feature-note">Payment remains due until the vendor records collection.</p>}
            {activePayment?.method === 'BANK_TRANSFER' && instructions && <div className="feature-note"><h4>{instructions.bankName}</h4><p>Account title · {instructions.accountTitle}</p>{instructions.iban && <p>IBAN · {instructions.iban}</p>}{instructions.accountNumber && <p>Account number · {instructions.accountNumber}</p>}{instructions.instructions && <p>{instructions.instructions}</p>}<Button type="button" variant="secondary" onClick={shareBankDetails}>Share bank details on WhatsApp</Button></div>}
            {activePayment?.method === 'BANK_TRANSFER' && ['AWAITING_TRANSFER', 'REJECTED'].includes(activePayment.status) && <form className="receipt-form" onSubmit={uploadReceipt}><label>Upload transfer receipt (PDF, JPG or PNG, max 5 MB)<input type="file" name="receipt" accept="application/pdf,image/jpeg,image/png" required /></label><Button disabled={busy}>{busy ? 'Uploading…' : 'Submit receipt'}</Button></form>}
          </section>}
        </> : canRegister ? <form className="feature-form" onSubmit={register}><h2>Register your team</h2><label>Team name<input value={teamName} onChange={event => setTeamName(event.target.value)} maxLength="120" required /></label>{teamSize > 1 && <label>Teammate names (one per line; {teamSize - 1} required)<textarea rows="4" value={memberNames} onChange={event => setMemberNames(event.target.value)} required /></label>}{teamTotalPaisa > 0 && <label className="form-span">Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="ONLINE">Online checkout</option><option value="PAY_AT_VENUE">Pay at venue</option><option value="BANK_TRANSFER">Bank transfer</option></select></label>}<p className="feature-note form-span">The server confirms the team registration and creates the selected payment method. Team entry payment is based on all players in the team.</p><Button className="form-span" disabled={busy || !canRegister}>{busy ? 'Registering team…' : 'Register team'}</Button></form> : <p className="feature-note">Registration is closed or the tournament has reached its team limit.</p>}
        {registered && chat && <Button type="button" variant="secondary" onClick={openChat}>Open tournament group chat</Button>}
      </Card>
      <Card className="feature-card"><h2>Standings</h2>{leaderboard.length ? <div className="table-wrap"><table><thead><tr><th>Rank</th><th>Team</th><th>Wins</th><th>Points</th></tr></thead><tbody>{leaderboard.map(row => <tr key={row.userId}><td>{row.rank}</td><td>{row.teamName || row.playerName}</td><td>{row.wins}</td><td>{row.points}</td></tr>)}</tbody></table></div> : <p>No standings are available yet.</p>}<h2>Registered teams</h2>{(tournament.participants || []).map(item => <p key={item.id}>{item.teamName} · {item.wins || 0} wins · {item.points || 0} points</p>)}</Card>
    </div>}
  </section></WorkspaceFrame>;
}
