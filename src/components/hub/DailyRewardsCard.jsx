import React from 'react';
import { canClaimDailyReward } from '../../utils/storage';

export default function DailyRewardsCard({ dailyChallenge, onClaim }) {
  const canClaim = canClaimDailyReward(dailyChallenge);

  return (
    <div className="daily-challenge-card reveal-section" id="dailyChallengeCard">
      <div className="daily-challenge-header">
        <div className="daily-challenge-title">
          <span>🎯</span> DAILY REWARDS
        </div>
        <div className="daily-challenge-reward">
          +50 <span>🪙</span>
        </div>
      </div>
      <div className="daily-challenge-content">
        <div className="daily-challenge-task">
          <div className="task-check" id="taskCheck" style={{ color: '#10B981' }}>
            <span>✅</span>
          </div>
          <div className="task-text">
            {canClaim ? 'Daily Reward Available' : 'Daily Reward Claimed — Come back tomorrow!'}
          </div>
        </div>
        <button className="claim-reward-btn" id="claimRewardBtn" disabled={!canClaim} onClick={onClaim}>
          <span key={canClaim ? 'claim' : 'done'}>{canClaim ? '🎁' : '✅'}</span>{' '}
          {canClaim ? 'COLLECT REWARDS' : 'COLLECTED TODAY'}
        </button>
      </div>
    </div>
  );
}
