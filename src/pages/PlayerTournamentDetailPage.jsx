import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import WorkspaceFrame from '../components/WorkspaceFrame';
import { Button, Card } from '../components/ui';
import { apiRequest } from '../services/apiClient';
import { uploadPaymentReceipt } from '../services/uploads';
import { useAuth } from '../auth/AuthContext';
import { useDialog } from '../components/Dialog';
import TournamentLeaderboard from '../components/TournamentLeaderboard';
import Icon, { SportLabel } from '../components/Icon';

const money = paisa => `PKR ${(Number(paisa || 0) / 100).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^\w/, character => character.toUpperCase());
const dateTime = value => value ? new Date(value).toLocaleString() : 'Time not available';

export default function PlayerTournamentDetailPage() {
  const { tournamentId } = useParams();
  const { user } = useAuth();
  const dialog = useDialog();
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
  const loadVersion = useRef(0);
  const receiptUploadInProgress = useRef(false);

  const load = useCallback(async ({ silent = false } = {}) => {
    const version = ++loadVersion.current;
    if (!silent) setLoading(true);
    setError('');
    try {
      const [detail, teamResult, chats, standings] = await Promise.all([
        apiRequest(`/tournaments/${tournamentId}`, { auth: false }),
        apiRequest(`/tournaments/${tournamentId}/teams/me`).catch(requestError => requestError.code === 'TEAM_NOT_FOUND' ? null : Promise.reject(requestError)),
        apiRequest('/conversations'),
        apiRequest(`/tournaments/${tournamentId}/leaderboard`, { auth: false }),
      ]);
      if (version !== loadVersion.current) return;
      setTournament(detail); setTeam(teamResult); setConversations(Array.isArray(chats) ? chats : []); setLeaderboard(Array.isArray(standings) ? standings : []);
      setPayment(teamResult?.activePayment || null);
      setPaymentMethod(teamResult?.activePayment?.method || 'ONLINE');
      setTeamName(teamResult?.participant?.teamName || '');
      setMemberNames((teamResult?.participant?.teamMemberNames || []).join('\n'));
      if (teamResult?.activePayment?.method === 'BANK_TRANSFER') {
        const details = await apiRequest(`/tournaments/${tournamentId}/payment-instructions`);
        if (version === loadVersion.current) setInstructions(details);
      } else setInstructions(null);
    } catch (requestError) { if (version === loadVersion.current) setError(requestError.message); }
    finally { if (version === loadVersion.current && !silent) setLoading(false); }
  }, [tournamentId]);
  useEffect(() => {
    load();
    // Returning from the file chooser also focuses the window. Refresh silently so the
    // tournament card and its selected file input stay mounted while a receipt is chosen.
    const onFocus = () => {
      if (document.visibilityState === 'visible' && !receiptUploadInProgress.current) load({ silent: true });
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  const activePayment = payment || team?.activePayment;
  const participant = team?.participant;
  const registered = Boolean(participant);
  const teamSize = Number(tournament?.teamSize || 1);
  const teamTotalPaisa = Number(participant?.totalEntryFeePaisa ?? (tournament?.entryFeePerPlayerPaisa ?? 0) * teamSize);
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
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.receipt.files?.[0];
    if (!activePayment?.id || !file) return;
    const uploadVersion = ++loadVersion.current;
    receiptUploadInProgress.current = true;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await uploadPaymentReceipt(activePayment.id, file);
      if (uploadVersion !== loadVersion.current) return;
      setPayment(result.payment || {
        ...activePayment,
        status: 'PROOF_SUBMITTED',
        receipts: [{ fileName: file.name, status: 'SUBMITTED', submittedAt: new Date().toISOString() }],
      });
      setNotice('Receipt submitted for vendor review. Payment is still pending until the vendor approves it.');
      form.reset();
    }
    catch (requestError) { setError(requestError.message); }
    finally { receiptUploadInProgress.current = false; setBusy(false); }
  }

  async function simulate(result) {
    if (!activePayment?.id) return;
    setBusy(true); setError('');
    try { await apiRequest(`/payments/${activePayment.id}/simulate`, { method: 'POST', body: { result } }); setNotice(`Development simulation recorded: ${result}.`); await load(); }
    catch (requestError) { setError(requestError.message); }
    finally { setBusy(false); }
  }

  async function withdraw() {
    if (!await dialog.confirm({ title: 'Withdraw your team?', message: 'Your team leaves the tournament and its group chat. If you already paid, the organizer is asked to refund you.', confirmLabel: 'Withdraw team', cancelLabel: 'Stay registered', tone: 'danger' })) return;
    setBusy(true); setError(''); setNotice('');
    try { const result = await apiRequest(`/tournaments/${tournamentId}/teams/me`, { method: 'DELETE' }); setNotice(result.refundStatus === 'REFUNDED' ? 'Team withdrawn and your entry fee was refunded.' : result.refundStatus === 'REFUND_PENDING' ? 'Team withdrawn. The organizer has been asked to refund your entry fee; you will be notified when it is sent.' : 'Team withdrawn.'); await load(); }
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
    <div className="feature-heading"><div><p className="account-kicker">Tournament registration</p><h1>{tournament?.title || 'Tournament details'}</h1><p className="account-subtitle">Registration counts, payment and standings refresh from PlaySpot.</p></div><Button variant="secondary" onClick={load} disabled={loading || busy}>{loading ? 'Refreshing…' : 'Refresh'}</Button></div>
    {(error) && <div role="alert" className="form-message form-message-error">{error}</div>}{notice && <div role="status" className="form-message form-message-success">{notice}</div>}
    {loading ? <Card className="feature-card">Loading tournament…</Card> : tournament && <div className="feature-columns">
      <Card className="feature-card"><p className="icon-line"><SportLabel sport={tournament.sport} /> · {tournament.venue?.name} · {label(tournament.status)}</p><h2>{tournament.title}</h2>{tournament.status === 'ACTIVE' && <p className="feature-note">This tournament is in progress. Registration closed at the start time.</p>}{tournament.status === 'COMPLETED' && <p className="feature-note">This tournament is completed{tournament.winnerTeamName ? ` · Winner: ${tournament.winnerTeamName}` : ''}.</p>}<p>{dateTime(tournament.startsAt)} · {registrations}/{tournament.maxTeams} teams · {Math.max(0, Number(tournament.maxTeams) - registrations)} spots left</p><p>Team size {teamSize} · {money(tournament.entryFeePerPlayerPaisa)} per player · Total team fee {money(teamTotalPaisa)}</p>
        {registered ? <><h3>Your team: {participant.teamName}</h3><p>{participant.teamMemberNames?.join(', ') || 'Individual entry'} · Payment {label(participant.paymentStatus)}</p><Button type="button" variant="secondary" onClick={withdraw} disabled={busy}>Withdraw team</Button>
          {teamTotalPaisa > 0 && <section className="tournament-payment"><h3>Team entry payment</h3>{activePayment ? <p><strong>{label(activePayment.method)} · {label(activePayment.status)}</strong> · {money(activePayment.amountPaisa)}</p> : <>
              <label className="discovery-field" htmlFor="tournament-payment-method">Payment method<select id="tournament-payment-method" value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="ONLINE">Online checkout</option><option value="PAY_AT_VENUE">Pay at venue</option><option value="BANK_TRANSFER">Bank transfer</option></select></label>
              <Button type="button" onClick={retryPayment} disabled={busy}>{busy ? 'Starting payment…' : 'Continue to payment'}</Button>
            </>}
            {activePayment && ['FAILED', 'REJECTED', 'CANCELLED'].includes(activePayment.status) && <><label className="discovery-field" htmlFor="tournament-payment-retry">Choose another method<select id="tournament-payment-retry" value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="ONLINE">Online checkout</option><option value="PAY_AT_VENUE">Pay at venue</option><option value="BANK_TRANSFER">Bank transfer</option></select></label><Button type="button" onClick={retryPayment} disabled={busy}>Retry payment</Button></>}
            {activePayment?.method === 'ONLINE' && activePayment.provider === 'DEVELOPMENT_MOCK' && ['PENDING', 'FAILED', 'CANCELLED'].includes(activePayment.status) && <div className="button-row"><Button type="button" variant="secondary" disabled={busy} onClick={() => simulate('succeeded')}>Simulate success (development)</Button><Button type="button" variant="secondary" disabled={busy} onClick={() => simulate('failed')}>Simulate failure</Button></div>}
            {activePayment?.method === 'PAY_AT_VENUE' && <p className="feature-note">Payment remains due until the vendor records collection.</p>}
            {activePayment?.method === 'BANK_TRANSFER' && instructions && <div className="feature-note"><h4>{instructions.bankName}</h4><p>Account title · {instructions.accountTitle}</p>{instructions.iban && <p>IBAN · {instructions.iban}</p>}{instructions.accountNumber && <p>Account number · {instructions.accountNumber}</p>}{instructions.instructions && <p>{instructions.instructions}</p>}<Button type="button" variant="secondary" onClick={shareBankDetails}>Share bank details on WhatsApp</Button></div>}
            {activePayment?.method === 'BANK_TRANSFER' && activePayment.status === 'PROOF_SUBMITTED' && <div className="feature-note" role="status"><strong>Receipt submitted · awaiting vendor review</strong>{activePayment.receipts?.[0]?.fileName && <p>{activePayment.receipts[0].fileName}</p>}</div>}
            {activePayment?.method === 'BANK_TRANSFER' && ['AWAITING_TRANSFER', 'REJECTED'].includes(activePayment.status) && <form className="receipt-form" onSubmit={uploadReceipt}><label>Upload transfer receipt (PDF, JPG or PNG, max 5 MB)<input type="file" name="receipt" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required /></label><Button type="submit" disabled={busy}>{busy ? 'Uploading…' : 'Submit receipt'}</Button></form>}
          </section>}
        </> : canRegister ? <form className="feature-form" onSubmit={register}><h2>Register your team</h2><label>Team name<input value={teamName} onChange={event => setTeamName(event.target.value)} maxLength="120" required /></label>{teamSize > 1 && <label>Teammate names (one per line; {teamSize - 1} required)<textarea rows="4" value={memberNames} onChange={event => setMemberNames(event.target.value)} required /></label>}{teamTotalPaisa > 0 && <label className="form-span">Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)}><option value="ONLINE">Online checkout</option><option value="PAY_AT_VENUE">Pay at venue</option><option value="BANK_TRANSFER">Bank transfer</option></select></label>}<p className="feature-note form-span">The server confirms the team registration and creates the selected payment method. Team entry payment is based on all players in the team.</p><Button type="submit" className="form-span" disabled={busy || !canRegister}>{busy ? 'Registering team…' : 'Register team'}</Button></form> : <p className="feature-note">{tournament.status === 'UPCOMING' ? 'Registration is closed or the tournament has reached its team limit.' : 'Registration is closed for this tournament.'}</p>}
        {registered && chat && <Button type="button" variant="secondary" onClick={openChat}>Open tournament group chat</Button>}
      </Card>
      {tournament.status === 'COMPLETED' && tournament.prizePaisa > 0 && tournament.winnerTeamName && <Card className={`feature-card prize-card${tournament.prizeRecipientUserId === user?.id ? ' is-you' : ''}`}><p className="account-kicker">Prize · {money(tournament.prizePaisa)}</p><h2><Icon name="trophy" size={23} /> {tournament.winnerTeamName}</h2><p>{tournament.prizeStatus === 'PAID' ? `Prize paid${tournament.prizePaidAt ? ` on ${new Date(tournament.prizePaidAt).toLocaleDateString()}` : ''}.` : tournament.prizeRecipientUserId === user?.id ? 'Congratulations! The organizer will send your prize; you will be notified when it is paid.' : 'The organizer is arranging the prize payout.'}</p></Card>}
      <Card className="feature-card"><TournamentLeaderboard tournamentId={tournamentId} winnerTeamName={tournament.winnerTeamName} highlightUserId={user?.id} refreshKey={leaderboard.length} /></Card>
    </div>}
  </section></WorkspaceFrame>;
}
