import React, { useMemo, useRef } from 'react';
import { ALL_GAMES, FILTER_OPTIONS, POPULAR_GAMES } from '../../data/arcadeData';
import { SFX } from '../../utils/audio';

function GameCard({ game, bestScore, onLaunchGame }) {
  const cardRef = useRef(null);

  const handlePointerMove = (e) => {
    const el = cardRef.current;
    if (!el || window.innerWidth <= 768) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / (rect.width || 1) - 0.5;
    const y = (e.clientY - rect.top) / (rect.height || 1) - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 11).toFixed(2)}deg) translateY(-6px)`;
  };

  const handlePointerLeave = () => {
    if (cardRef.current) cardRef.current.style.transform = '';
  };

  return (
    <div
      ref={cardRef}
      className="game-card"
      data-game={game.id}
      data-category={game.category}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
    >
      <div className={`game-banner ${game.bannerClass}`}>
        <span>{game.emoji}</span>
        {game.extraDecor && (
          <span style={{ position: 'absolute', fontSize: '1rem', bottom: '8px', left: '10px', opacity: 0.5 }}>
            {game.extraDecor}
          </span>
        )}
      </div>
      <div className="game-card-info">
        <div className="game-name">{game.name}</div>
        <div className="game-desc">{game.desc}</div>
        <div className="game-best">
          BEST: <span className="best-score" data-game={game.id}>{bestScore}</span>
        </div>
        <button
          className="play-now-btn"
          onClick={() => {
            SFX.select();
            onLaunchGame(game.id);
          }}
        >
          ▶ PLAY NOW
        </button>
      </div>
    </div>
  );
}

export default function GameGridSection({
  searchTerm,
  onSearchChange,
  activeFilter,
  onFilterChange,
  searchInputRef,
  bestScores,
  onOpenSpin,
  onLaunchGame,
}) {
  const internalInputRef = useRef(null);
  const inputRef = searchInputRef || internalInputRef;

  const filterList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const match = (g) => {
      const matchesSearch = g.name.toLowerCase().includes(q);
      const matchesFilter = activeFilter === 'all' || g.category === activeFilter;
      return matchesSearch && matchesFilter;
    };
    return {
      popular: POPULAR_GAMES.filter(match),
      all: ALL_GAMES.filter(match),
    };
  }, [searchTerm, activeFilter]);

  const totalVisible = filterList.popular.length + filterList.all.length;

  return (
    <>
      <div className="hub-controls reveal-section">
        <div className="search-wrapper">
          <span className="search-icon">🔍</span>
          <input
            ref={inputRef}
            type="text"
            id="gameSearch"
            placeholder="Search games (Press '/' to focus)..."
            autoComplete="off"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <button className="spin-to-play-btn" id="spinToPlayBtn" onClick={onOpenSpin}>
          <span>🎡</span> SPIN TO PLAY
        </button>
      </div>

      <div className="filter-pills reveal-section" id="filterPills">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            className={`filter-btn${activeFilter === opt.id ? ' active' : ''}`}
            data-filter={opt.id}
            onClick={() => onFilterChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div id="noResults" className={totalVisible === 0 ? '' : 'hidden'}>
        <p>No games found matching your search!</p>
      </div>

      {filterList.popular.length > 0 && (
        <>
          <div className="section-title reveal-section">POPULAR &amp; MOST PLAYED GAMES</div>
          <div className="games-grid" id="popularGamesGrid">
            {filterList.popular.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                bestScore={bestScores?.[game.id] || 0}
                onLaunchGame={onLaunchGame}
              />
            ))}
          </div>
        </>
      )}

      {filterList.all.length > 0 && (
        <>
          <div className="section-title reveal-section">ALL GAMES</div>
          <div className="games-grid" id="allGamesGrid">
            {filterList.all.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                bestScore={bestScores?.[game.id] || 0}
                onLaunchGame={onLaunchGame}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}
