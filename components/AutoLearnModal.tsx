import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import { MODAL_CONTAINER_CLASS, BUTTON_PRIMARY_CLASS } from '../styles/modalStyles';
import type { AutoLearnReport, ReportItem } from '../services/autoLearn';

export type AutoLearnState = { working: true } | { error: string } | { report: AutoLearnReport };

interface AutoLearnModalProps {
  state: AutoLearnState | null;
  onClose: () => void;
  onRemove: (characterAbilityIds: string[]) => void;
}

const SECTION_TITLE = 'text-sm font-bold mb-2';

/** 名稱可點開看說明的一列；children 放在名稱前面（勾選框） */
const Row: React.FC<{ item: ReportItem; children?: React.ReactNode }> = ({ item, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <li className="bg-slate-800/60 rounded-lg px-3 py-2">
      <div className="flex items-center gap-2">
        {children}
        <button type="button" onClick={() => setOpen(!open)} className="flex-1 min-w-0 flex items-center gap-2 text-left">
          <span className="text-slate-200 break-words min-w-0">{item.name}</span>
          {item.maxUses > 0 && <span className="text-amber-400 text-sm shrink-0">×{item.maxUses}</span>}
          <span className="ml-auto text-[12px] text-slate-500 shrink-0">{item.tag}</span>
        </button>
      </div>
      {open && <p className="mt-2 text-sm text-slate-400 whitespace-pre-line break-words">{item.description}</p>}
    </li>
  );
};

const Report: React.FC<{ report: AutoLearnReport } & Pick<AutoLearnModalProps, 'onClose' | 'onRemove'>> = ({
  report, onClose, onRemove,
}) => {
  const [showExtras, setShowExtras] = useState(false);
  const [kept, setKept] = useState<Set<string>>(new Set());
  const toggle = (id: string) => {
    const next = new Set(kept);
    if (!next.delete(id)) next.add(id);
    setKept(next);
  };
  const toRemove = report.removable.filter((i) => !kept.has(i.id)).map((i) => i.id);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-400">{report.title}</p>
      <div className="max-h-[45vh] overflow-y-auto space-y-4">
        {report.failed.length > 0 && (
          <p className="text-sm text-red-400">寫入失敗：{report.failed.join('、')}（下次調整職業或等級時會再補學）</p>
        )}
        {report.learned.length > 0 && (
          <section>
            <h3 className={`${SECTION_TITLE} text-emerald-400`}>已幫你學會 {report.learned.length} 項（點名稱看說明）</h3>
            <ul className="space-y-1.5">{report.learned.map((i) => <Row key={i.id} item={i} />)}</ul>
          </section>
        )}
        {report.updated.length > 0 && (
          <section>
            <h3 className={`${SECTION_TITLE} text-sky-400`}>次數更新</h3>
            <ul className="space-y-1.5">
              {report.updated.map((u) => (
                <li key={u.name} className="flex justify-between gap-2 bg-slate-800/60 rounded-lg px-3 py-2">
                  <span className="text-slate-200">{u.name}</span>
                  <span className="text-amber-400 shrink-0">{u.from} → {u.to}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {report.extras.length > 0 && (
          <section>
            <button type="button" onClick={() => setShowExtras(!showExtras)} className="text-sm font-bold text-slate-400">
              {showExtras ? '▾' : '▸'} 熟練與表格 {report.extras.length} 項
            </button>
            {showExtras && <ul className="space-y-1.5 mt-2">{report.extras.map((i) => <Row key={i.id} item={i} />)}</ul>}
          </section>
        )}
        {report.removable.length > 0 && (
          <section>
            <h3 className={`${SECTION_TITLE} text-amber-400`}>這些已不符合目前的職業</h3>
            <ul className="space-y-1.5">
              {report.removable.map((i) => (
                <Row key={i.id} item={i}>
                  <input
                    type="checkbox"
                    aria-label={`移除 ${i.name}`}
                    checked={!kept.has(i.id)}
                    onChange={() => toggle(i.id)}
                    className="w-5 h-5 shrink-0 accent-amber-500"
                  />
                </Row>
              ))}
            </ul>
          </section>
        )}
      </div>
      {report.removable.length > 0 ? (
        <div className="space-y-2">
          <button type="button" className={`w-full ${BUTTON_PRIMARY_CLASS}`} onClick={() => onRemove(toRemove)}>
            移除勾選的項目並完成
          </button>
          <button type="button" className="w-full py-2 text-slate-400" onClick={onClose}>
            保留舊能力，直接完成
          </button>
        </div>
      ) : (
        <button type="button" className={`w-full ${BUTTON_PRIMARY_CLASS}`} onClick={onClose}>完成</button>
      )}
    </div>
  );
};

export const AutoLearnModal: React.FC<AutoLearnModalProps> = ({ state, onClose, onRemove }) => {
  if (!state) return null;
  const working = 'working' in state;
  return (
    <Modal isOpen onClose={onClose} disableBackdropClose size="md">
      <div className={MODAL_CONTAINER_CLASS}>
        <h2 className="text-xl font-bold text-amber-500 mb-3">能力已更新</h2>
        {working && <p className="text-slate-300 py-6 text-center">正在學習能力…</p>}
        {'error' in state && (
          <div className="space-y-4">
            <p className="text-red-400">{state.error}</p>
            <button type="button" className={`w-full ${BUTTON_PRIMARY_CLASS}`} onClick={onClose}>完成</button>
          </div>
        )}
        {'report' in state && <Report report={state.report} onClose={onClose} onRemove={onRemove} />}
      </div>
    </Modal>
  );
};
