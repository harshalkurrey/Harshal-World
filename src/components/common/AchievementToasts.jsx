import React, { useEffect, useRef } from 'react';
import { parseEmoji } from '../../utils/emoji';

function SafeEmoji({ symbol }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.textContent = symbol;
    parseEmoji(ref.current);
  }, [symbol]);
  return <span ref={ref} aria-hidden="true" />;
}

export default function AchievementToasts({ toasts, onDismiss, onClearAll }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      id="achievement-toast-container"
      style={{
        position: 'fixed',
        bottom: '18px',
        right: '18px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '8px',
        zIndex: 1000,
        pointerEvents: 'none',
        maxWidth: 'calc(100vw - 32px)',
      }}
    >
      {toasts.length > 1 && (
        <button
          type="button"
          className="toast-clear-all"
          onClick={() => onClearAll?.()}
        >
          ✕ Clear All ({toasts.length})
        </button>
      )}
      {toasts.map((ach) => (
        <div
          key={ach.id}
          className={`achievement-toast${ach.hiding ? ' hide' : ''}`}
          role="status"
        >
          <div className="toast-icon">
            <SafeEmoji symbol={ach.icon} />
          </div>
          <div className="toast-content">
            <div className="toast-title">Achievement Unlocked!</div>
            <div className="toast-name">{ach.name}</div>
          </div>
          <button
            type="button"
            className="toast-close-btn"
            aria-label={`Dismiss ${ach.name}`}
            onClick={() => onDismiss?.(ach.id)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
