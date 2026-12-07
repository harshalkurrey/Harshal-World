import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { EXPERIENCE_LEVELS } from '../../data/arcadeData';
import { SFX } from '../../utils/audio';

export default function LevelScreen({ visible, currentLevel, onSelectLevel }) {
  const [selected, setSelected] = useState(currentLevel || '');
  const rootRef = useRef(null);

  useEffect(() => {
    if (visible && rootRef.current) {
      gsap.fromTo(
        rootRef.current.querySelectorAll('.level-title, .level-card'),
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.09, ease: 'power3.out' }
      );
    }
  }, [visible]);

  const handleChoose = (levelId) => {
    setSelected(levelId);
    SFX.levelUp();
    setTimeout(() => {
      onSelectLevel(levelId);
    }, 400);
  };

  return (
    <div ref={rootRef} className={`screen${visible ? '' : ' hidden'}`} id="level-screen">
      <div className="level-title">CHOOSE YOUR PATH</div>
      <div style={{ fontSize: '.85rem', color: 'var(--text2)', textAlign: 'center', margin: '-1rem 0 1rem' }}>
        Select your experience level
      </div>
      <div className="level-cards">
        {EXPERIENCE_LEVELS.map((lvl) => (
          <div
            key={lvl.id}
            className={`level-card${selected === lvl.id ? ' selected' : ''}`}
            data-level={lvl.id}
            onClick={() => handleChoose(lvl.id)}
          >
            <div className="level-icon">{lvl.icon}</div>
            <div className="level-name">{lvl.name}</div>
            <div className="level-desc">{lvl.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
