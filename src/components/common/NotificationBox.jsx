import React, { useEffect, useRef } from 'react';
import { parseEmoji } from '../../utils/emoji';

const ICONS = { success: '✅', error: '⚠️', info: 'ℹ️' };

function SafeEmojiSpan({ text, className }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.textContent = text;
    parseEmoji(ref.current);
  }, [text]);
  return <span ref={ref} className={className} />;
}

export default function NotificationBox({ notifications, onDismiss }) {
  if (!notifications || notifications.length === 0) return null;

  return (
    <div id="notificationBox" className="notification-box" role="status" aria-live="polite" aria-atomic="true">
      {notifications.map((n) => (
        <div key={n.id} className={`notification ${n.type || 'info'}${n.hiding ? ' hide' : ''}`}>
          <span className="notification-icon" aria-hidden="true">
            <SafeEmojiSpan text={ICONS[n.type] || ICONS.info} />
          </span>
          <SafeEmojiSpan text={n.message} className="notification-message" />
          <button
            className="notification-close"
            type="button"
            aria-label="Close notification"
            onClick={() => onDismiss?.(n.id)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
