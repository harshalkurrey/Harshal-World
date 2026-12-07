import React from 'react';

const ICONS = { success: '✅', error: '⚠️', info: 'ℹ️' };

export default function NotificationBox({ notifications, onDismiss }) {
  return (
    <div id="notificationBox" className="notification-box" role="status" aria-live="polite" aria-atomic="true">
      {notifications.map((n) => (
        <div key={n.id} className={`notification ${n.type || 'info'}${n.hiding ? ' hide' : ''}`}>
          <span className="notification-icon" aria-hidden="true">
            {ICONS[n.type] || ICONS.info}
          </span>
          <span className="notification-message">{n.message}</span>
          <button
            className="notification-close"
            type="button"
            aria-label="Close notification"
            onClick={() => onDismiss(n.id)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
