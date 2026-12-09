import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

const MEDALS = ['🥇', '🥈', '🥉'];

/** Live standings for one tournament, ranked by points then wins (the same order the mobile app uses). */
export default function TournamentLeaderboard({
  tournamentId,
  winnerTeamName,
  highlightUserId,
  refreshKey = 0,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(
        `/tournaments/${tournamentId}/leaderboard`,
        { auth: false },
      );
      setRows(Array.isArray(data) ? data : []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);
  useEffect(() => {
    load();
  }, [load, refreshKey]);
  return (
    <section
      className="tournament-leaderboard"
      aria-labelledby={`leaderboard-${tournamentId}`}
    >
      <div className="tournament-leaderboard-heading">
        <div>
          <p className="account-kicker">Standings</p>
          <h2 id={`leaderboard-${tournamentId}`}>Tournament leaderboard</h2>
        </div>
        <button
          type="button"
          className="text-button"
          onClick={load}
          disabled={loading}
        >
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {error ? (
        <p className="form-message form-message-error" role="alert">
          {error}
        </p>
      ) : loading && !rows.length ? (
        <p className="empty-inline">Loading standings…</p>
      ) : rows.length ? (
        <ol className="leaderboard-list">
          {rows.map(row => {
            const winner = winnerTeamName && row.teamName === winnerTeamName;
            return (
              <li
                key={`${row.userId}:${row.teamName}`}
                className={`${
                  row.rank <= 3 ? `is-top is-rank-${row.rank}` : ''
                }${winner ? ' is-winner' : ''}${
                  highlightUserId === row.userId ? ' is-you' : ''
                }`}
              >
                <span
                  className="leaderboard-rank"
                  aria-label={`Rank ${row.rank}`}
                >
                  {MEDALS[row.rank - 1] || row.rank}
                </span>
                <span className="leaderboard-team">
                  <strong>{row.teamName || row.playerName}</strong>
                  <small>
                    {row.playerName}
                    {highlightUserId === row.userId ? ' · You' : ''}
                    {winner ? ' · Winner' : ''}
                  </small>
                </span>
                <span className="leaderboard-stat">
                  <b>{row.wins}</b>
                  <small>wins</small>
                </span>
                <span className="leaderboard-stat">
                  <b>{row.points}</b>
                  <small>pts</small>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="empty-inline">
          Standings appear once teams register. Scores update as the organizer
          records results.
        </p>
      )}
    </section>
  );
}
