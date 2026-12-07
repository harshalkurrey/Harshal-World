import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { AVATAR_STYLES, dicebearUrl, FALLBACK_AVATAR } from '../../data/arcadeData';
import { SFX } from '../../utils/audio';
import { validateName } from '../../utils/validation';

export default function NameScreen({ visible, onSubmit }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [currentStyle, setCurrentStyle] = useState(AVATAR_STYLES[6]);
  const [selectedSeed, setSelectedSeed] = useState('user0');
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState(() => dicebearUrl(AVATAR_STYLES[6], 'user0'));
  const cardRef = useRef(null);

  useEffect(() => {
    if (visible && cardRef.current) {
      gsap.fromTo(cardRef.current, { opacity: 0, y: 24, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' });
    }
  }, [visible]);

  const seeds = useMemo(() => Array.from({ length: 18 }, (_, i) => `user${i}`), []);

  const handleToggleAvatar = () => {
    const next = !avatarOpen;
    setAvatarOpen(next);
    if (next && !hasOpenedOnce) setHasOpenedOnce(true);
    SFX.click();
  };

  const handleSelectAvatar = (seed) => {
    const url = dicebearUrl(currentStyle, seed);
    setSelectedSeed(seed);
    setCurrentAvatarUrl(url);
    SFX.select();
    setTimeout(() => setAvatarOpen(false), 600);
  };

  const handleSubmit = () => {
    const trimmed = name.trim();
    const validation = validateName(trimmed);
    if (!validation.isValid) {
      setError(validation.message);
      setShaking(false);
      requestAnimationFrame(() => setShaking(true));
      setTimeout(() => setShaking(false), 260);
      SFX.die();
      return;
    }
    SFX.select();
    onSubmit(trimmed, currentAvatarUrl || dicebearUrl('fun-emoji', 'user0'));
  };

  return (
    <div className={`screen${visible ? '' : ' hidden'}`} id="name-screen">
      <div ref={cardRef} className={`entry-card${shaking ? ' shaking' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.2rem' }}>
          <div className="selected-avatar" id="selectedAvatarPreview">
            <img
              id="selectedAvatarImg"
              src={currentAvatarUrl}
              alt="avatar"
              onError={(e) => {
                if (e.currentTarget.src !== FALLBACK_AVATAR) e.currentTarget.src = FALLBACK_AVATAR;
              }}
            />
          </div>
          <div>
            <div className="entry-title">Who are you, player ?</div>
            <div className="entry-sub">Enter your name to begin the journey ...</div>
          </div>
        </div>
        <div className="name">
          <input
            className="name-input"
            id="nameInput"
            type="text"
            placeholder="Enter your player name..."
            maxLength={20}
            autoComplete="off"
            value={name}
            style={error ? { borderColor: 'var(--red)' } : undefined}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSubmit();
            }}
          />
          <div
            className="name-error-msg"
            id="nameError"
            role="alert"
            aria-live="polite"
            style={{ display: error ? 'block' : 'none' }}
          >
            {error}
          </div>
          <div className="avatar-toggle" id="avatarToggle" onClick={handleToggleAvatar}>
            <span>🎨</span>
            <span id="avatarToggleText">
              {avatarOpen ? 'Close' : hasOpenedOnce ? 'Change avatar' : 'Choose avatar'}
            </span>
            <span id="avatarToggleArrow">{avatarOpen ? '▲' : '▼'}</span>
          </div>
          <div className={`avatar-section${avatarOpen ? ' open' : ''}`} id="avatarSection">
            <div className="avatar-style-tabs" id="styleTabs">
              {AVATAR_STYLES.map((s) => (
                <div
                  key={s}
                  className={`style-tab${currentStyle === s ? ' active' : ''}`}
                  data-style={s}
                  onClick={() => {
                    setCurrentStyle(s);
                    SFX.click();
                  }}
                >
                  {s}
                </div>
              ))}
            </div>
            <div className="avatar-grid" id="avatarGrid">
              {hasOpenedOnce &&
                seeds.map((seed) => {
                  const url = dicebearUrl(currentStyle, seed);
                  return (
                    <div
                      key={`${currentStyle}-${seed}`}
                      className={`avatar-item${selectedSeed === seed ? ' selected' : ''}`}
                      onClick={() => handleSelectAvatar(seed)}
                    >
                      <img
                        src={url}
                        alt="avatar"
                        loading="lazy"
                        onError={(e) => {
                          if (e.currentTarget.src !== FALLBACK_AVATAR) e.currentTarget.src = FALLBACK_AVATAR;
                        }}
                      />
                    </div>
                  );
                })}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '.8rem', marginTop: '1.3rem' }}>
            <button className="btn" id="nameSubmitBtn" style={{ flex: 1 }} onClick={handleSubmit}>
              ENTER WORLD →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
