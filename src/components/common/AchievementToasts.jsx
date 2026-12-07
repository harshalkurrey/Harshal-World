import React from 'react';

export default function AchievementToasts({ toasts }) {
  return (
    <div
      id="achievement-toast-container"
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        zIndex: 1000,
        pointerEvents: 'none',
      }}
    >
      {toasts.map((ach) => (
        <div key={ach.id} className={`achievement-toast${ach.hiding ? ' hide' : ''}`}>
          <div className="toast-icon">{ach.icon}</div>
          <div className="toast-content">
            <div className="toast-title">Achievement Unlocked!</div>
            <div className="toast-name">{ach.name}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
