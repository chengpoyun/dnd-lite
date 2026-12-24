import React from 'react';
import { CharacterSpell, getDisplayValues } from '../services/spellService';
import { getSchoolColor } from '../utils/spellUtils';

interface SpellCardProps {
  characterSpell: CharacterSpell;
  onTogglePrepared: (characterSpellId: string, isPrepared: boolean, needsWarning: boolean) => void;
  onClick: () => void;
  canPrepareMore: boolean;
  isCantrip: boolean;
}

export const SpellCard: React.FC<SpellCardProps> = ({
  characterSpell,
  onTogglePrepared,
  onClick,
  canPrepareMore,
  isCantrip
}) => {
  const display = getDisplayValues(characterSpell);
  const schoolColor = getSchoolColor(display.displaySchool);
  const isAlways = !!characterSpell.is_always_prepared;

  const handleTogglePrepared = () => {
    const needsWarning = !characterSpell.is_prepared && !canPrepareMore && !isCantrip;
    onTogglePrepared(characterSpell.id, !characterSpell.is_prepared, needsWarning);
  };

  return (
    <div className={`bg-slate-800/30 rounded-xl border ${isAlways ? 'border-amber-400' : characterSpell.is_prepared ? 'border-amber-500/50' : 'border-slate-700'} overflow-hidden`}>
      <div className="flex items-center">
        {/* 準備狀態圓點；永遠準備的法術改為不可點的鎖頭（在詳情彈窗開關） */}
        {isAlways ? (
          <div role="img" aria-label="永遠準備" className="flex-shrink-0 p-4 text-amber-400">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </div>
        ) : (
          <button
            aria-label="切換準備狀態"
            onClick={(e) => {
              e.stopPropagation();
              handleTogglePrepared();
            }}
            className="flex-shrink-0 p-4 active:bg-slate-700/30"
          >
            <div className={`w-4 h-4 rounded-full border-2 transition-all ${
              characterSpell.is_prepared
                ? 'bg-emerald-500 border-emerald-500'
                : 'border-slate-500'
            }`} />
          </button>
        )}
        
        {/* 法術資訊 - 點擊顯示詳細 */}
        <div 
          className="flex-1 p-4 cursor-pointer active:bg-slate-700/30"
          onClick={onClick}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="flex-1 min-w-0">
                <h3 className="text-[20px] font-bold text-slate-200 truncate">{display.displayName}</h3>
                <div className="flex items-center gap-2 mt-1">
                  {isAlways && (
                    <span className="text-[12px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-bold">永遠準備</span>
                  )}
                  {display.displayConcentration && (
                    <span className="text-[12px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-bold">專注</span>
                  )}
                  {display.displayRitual && (
                    <span className="text-[12px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400 font-bold">儀式</span>
                  )}
                </div>
              </div>

              {/* 學派標籤 */}
              <div className={`px-3 py-1 rounded-lg ${schoolColor.bgLight} ${schoolColor.text} text-[14px] font-bold flex-shrink-0`}>
                {display.displaySchool}
              </div>
            </div>

            {/* 箭頭圖示 */}
            <div className="text-slate-500 flex-shrink-0">▶</div>
          </div>
        </div>
      </div>
    </div>
  );
};
