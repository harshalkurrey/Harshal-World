import React from 'react';
import { GAME_TUTORIALS } from '../../data/arcadeData';

export default function TutorialOverlay({ activeTutorial, onContinue }) {
  return (
    <>
      {Object.entries(GAME_TUTORIALS).map(([key, tut]) => {
        const isOpen = activeTutorial === key;
        return (
          <div key={key} className={`tutorial-overlay${isOpen ? '' : ' hidden'}`} id={`${key}Tutorial`}>
            <div className="tutorial-title">{tut.title}</div>
            <div style={{ fontSize: '.8rem', color: 'var(--text2)', textAlign: 'center', maxWidth: '500px' }}>
              {tut.subtitle}
            </div>
            <div className="tutorial-grid">
              {tut.keys.map((item, idx) => (
                <div key={idx} className="tutorial-key">
                  <div className="tutorial-key-icon">{item.icon}</div>
                  <div className="tutorial-key-label">
                    <strong>{item.title}</strong>
                    {item.desc}
                  </div>
                </div>
              ))}
            </div>
            <button className="tutorial-continue" id={`${key}TutorialBtn`} onClick={() => onContinue(key)}>
              {tut.buttonText}
            </button>
          </div>
        );
      })}
    </>
  );
}
