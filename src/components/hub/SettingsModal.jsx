import React, { useEffect, useState } from 'react';
import { QUICK_EMOJIS } from '../../data/arcadeData';
import { SFX } from '../../utils/audio';
import { validateName } from '../../utils/validation';

export default function SettingsModal({
  open,
  state,
  onClose,
  onToggleSound,
  onChangeVolume,
  onSaveName,
  onSelectEmojiAvatar,
  onResetScores,
  showToast,
}) {
  const [draftName, setDraftName] = useState(state.name || '');
  const [nameError, setNameError] = useState('');
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (open) {
      setDraftName(state.name || '');
      setNameError('');
    }
  }, [open, state.name]);

  const handleSaveName = () => {
    const trimmed = draftName.trim();
    const validation = validateName(trimmed);
    if (!validation.isValid) {
      setNameError(validation.message);
      setShaking(false);
      requestAnimationFrame(() => setShaking(true));
      setTimeout(() => setShaking(false), 260);
      SFX.die();
      return;
    }
    onSaveName(trimmed);
    showToast('🎉 Name updated successfully!', 'success');
    setTimeout(() => {
      onClose();
    }, 400);
  };

  const handleReset = () => {
    const confirmReset = window.confirm(
      '⚠️ Are you sure you want to reset ALL scores, XP, achievements, and progress?\n\nThis action is permanent and cannot be undone.'
    );
    if (!confirmReset) return;
    onResetScores();
  };

  return (
    <div className={`settings-overlay${open ? '' : ' hidden'}`} id="settingsOverlay">
      <div className={`settings-panel${shaking ? ' shaking' : ''}`}>
        <div className="settings-title">
          <span>⚙️ SETTINGS</span>
          <button className="close-btn" id="closeSettings" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className="settings-row">
          <span className="settings-label">Sound Effects</span>
          <button
            className={`toggle${state.soundOn ? ' on' : ''}`}
            id="soundToggle"
            onClick={onToggleSound}
            aria-label="Toggle Sound Effects"
          />
        </div>
        <div className="settings-row">
          <span className="settings-label">Volume</span>
          <input
            type="range"
            className="volume-slider"
            id="volumeSlider"
            min="0"
            max="1"
            step="0.05"
            value={state.volume}
            onChange={(e) => onChangeVolume(+e.target.value)}
          />
          <span id="volumeValue">{Math.round(state.volume * 100)}%</span>
        </div>
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '.5rem' }}>
          <span className="settings-label">Player Name</span>
          <div style={{ display: 'flex', gap: '.5rem', width: '100%' }}>
            <input
              className="name-input"
              id="settingsName"
              style={{
                flex: 1,
                padding: '.5rem .8rem',
                fontSize: '.85rem',
                ...(nameError ? { borderColor: 'var(--red)' } : {}),
              }}
              type="text"
              maxLength={20}
              value={draftName}
              onChange={(e) => {
                setDraftName(e.target.value);
                if (nameError) setNameError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveName();
              }}
            />
            <button className="btn" style={{ padding: '.5rem .8rem', fontSize: '.75rem' }} id="saveName" onClick={handleSaveName}>
              SAVE
            </button>
          </div>
          <div
            className="name-error-msg"
            id="settingsNameError"
            role="alert"
            aria-live="polite"
            style={{ display: nameError ? 'block' : 'none' }}
          >
            {nameError}
          </div>
        </div>
        <div className="settings-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '.5rem' }}>
          <span className="settings-label">Quick Avatar (emoji)</span>
          <div className="emoji-pick" id="emojiPick">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                className={`emoji-btn${state.emojiAvatar === emoji ? ' active' : ''}`}
                onClick={() => onSelectEmojiAvatar(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <span className="settings-label">Reset All Scores</span>
          <button className="btn-danger" id="resetScores" onClick={handleReset}>
            RESET
          </button>
        </div>
      </div>
    </div>
  );
}
