import React from 'react';
import { ACHIEVEMENTS_LIST } from '../../data/arcadeData';

export default function AchievementsSection({ unlockedIds }) {
  const unlockedSet = new Set(unlockedIds || []);

  return (
    <div className="hub-bottom reveal-section" style={{ marginTop: '1.5rem', marginBottom: 0 }}>
      <div className="achievements-card" style={{ gridColumn: '1 / -1', width: '100%' }}>
        <div className="section-title" style={{ marginBottom: '.8rem' }}>
          ACHIEVEMENTS
        </div>
        <div className="achievements-grid" id="achievementsList">
          {ACHIEVEMENTS_LIST.map((ach) => {
            const unlocked = unlockedSet.has(ach.id);
            return (
              <div key={ach.id} className={`achievement-item${unlocked ? ' unlocked' : ' locked'}`}>
                <div className="achievement-icon">{ach.icon}</div>
                <div className="achievement-info">
                  <div className="achievement-name">{ach.name}</div>
                  <div className="achievement-desc">{ach.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
