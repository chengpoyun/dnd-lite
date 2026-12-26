import { useState } from 'react';
import type { CharacterStats } from '../types';
import type { AutoLearnState } from '../components/AutoLearnModal';
import { applyAutoLearn, haveClassesChanged } from '../services/autoLearn';
import { unlearnAbility } from '../services/abilityService';
import { getErrorMessage } from '../utils/common';

/** 彈窗狀態放在 App：重新載入角色時 CharacterSheet 會被卸掉 */
export function useAutoLearn(characterId: string | undefined, reload: () => Promise<void>) {
  const [state, setState] = useState<AutoLearnState | null>(null);

  const run = async (before: CharacterStats, after: CharacterStats) => {
    if (!characterId || !haveClassesChanged(before, after)) return;
    setState({ working: true });
    try {
      const report = await applyAutoLearn(characterId, before, after);
      setState(report && { report });
    } catch (error) {
      console.error('自動學習能力失敗:', error);
      setState({ error: `自動學習能力失敗：${getErrorMessage(error)}` });
    }
  };

  const remove = async (ids: string[]) => {
    setState(null);
    if (!ids.length) return;
    try {
      for (const id of ids) await unlearnAbility(id);
    } catch (error) {
      setState({ error: `移除能力失敗：${getErrorMessage(error)}` });
    }
    await reload();
  };

  return { run, modalProps: { state, onClose: () => setState(null), onRemove: remove } };
}
