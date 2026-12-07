import React from 'react';
import { GAME_NAMES } from '../../data/arcadeData';

export default function HubBottomSection({ leaderboard, totalScore, gamesPlayed, bestCombo, xp }) {
  const top = (leaderboard || []).slice(0, 5);

  return (
    <div className="hub-bottom reveal-section">
      <div className="leaderboard-card">
        <div className="section-title" style={{ marginBottom: '.8rem' }}>
          TOP SCORES
        </div>
        <div id="leaderboardList">
          {!top.length ? (
            <div style={{ color: 'var(--text2)', fontSize: '.8rem', textAlign: 'center', padding: '1rem' }}>
              No scores yet. Play some games!
            </div>
          ) : (
            top.map((e, i) => {
              const rankClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
              const gameName = GAME_NAMES[e.game] || e.game;
              return (
                <div key={`${e.game}-${e.date || i}-${i}`} className="lb-entry">
                  <div className={`lb-rank ${rankClass}`.trim()}>
                    {i === 0 ? <span key="crown">👑</span> : i + 1}
                  </div>
                  <div className="lb-name">
                    {gameName} — {e.name}
                  </div>
                  <div className="lb-score">{e.score}</div>
                </div>
              );
            })
          )}
        </div>
      </div>
      <div className="stats-card">
        <div className="section-title" style={{ marginBottom: '.8rem' }}>
          YOUR STATS
        </div>
        <div className="stats-grid">
          <div className="stat-box">
            <div className="stat-box-val" id="totalScore">
              {totalScore}
            </div>
            <div className="stat-box-label">Total Score</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-val" id="totalGames">
              {gamesPlayed}
            </div>
            <div className="stat-box-label">Games Played</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-val" id="bestCombo">
              {bestCombo}x
            </div>
            <div className="stat-box-label">Best Combo</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-val" id="totalXp">
              {xp}
            </div>
            <div className="stat-box-label">Total XP</div>
          </div>
        </div>
      </div>
    </div>
  );
}
