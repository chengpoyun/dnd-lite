/**
 * AbilitiesPage - 特殊能力管理頁面
 * 
 * 功能：
 * - 顯示所有特殊能力列表
 * - 新增/編輯/刪除特殊能力
 * - 學習/移除能力
 * - 使用能力（扣除次數）
 * - 拖拉左側把手調整能力卡順序（依角色儲存）
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useToast } from '../hooks/useToast';
import * as AbilityService from '../services/abilityService';
import { ABILITY_SOURCE_ORDER } from '../services/abilityService';
import { abilityToCreateData } from '../services/abilityCatalog';
import type { AbilityDef } from '../types/ability';
import { planReorder } from '../utils/fractionalOrder';
import { matchesSearch } from '../utils/common';
import type { CharacterAbilityWithDetails } from '../lib/supabase';
import { FilterBar } from './ui/FilterBar';
import { SearchInput } from './ui/SearchInput';
import { AbilityCard } from './AbilityCard';
import { AbilityFormModal } from './AbilityFormModal';
import AbilityDetailModal from './AbilityDetailModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { LearnAbilityModal } from './LearnAbilityModal';
import { AddPersonalAbilityModal } from './AddPersonalAbilityModal';
import type { CharacterStats } from '../types';

interface AbilitiesPageProps {
  characterId: string;
  /** 手動學習時用來帶入使用次數 */
  stats?: CharacterStats;
  /** 當角色能力異動後呼叫，以刷新角色數據（含加值列表） */
  onCharacterDataChanged?: () => void;
}

/** 單一能力卡的可排序包裝（僅左側把手可拖曳） */
function SortableAbilityCard({
  characterAbility,
  onClick,
}: {
  characterAbility: CharacterAbilityWithDetails;
  onClick: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: characterAbility.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const dragHandle = (
    <div
      ref={setActivatorNodeRef}
      {...listeners}
      {...attributes}
      className="flex items-center justify-center w-full h-full py-2"
      aria-label="拖曳以調整順序"
    >
      <span className="text-slate-400 select-none" style={{ fontSize: '1rem' }}>⋮⋮</span>
    </div>
  );

  return (
    <div ref={setNodeRef} style={style}>
      <AbilityCard
        characterAbility={characterAbility}
        onClick={onClick}
        dragHandle={dragHandle}
        isDragging={isDragging}
      />
    </div>
  );
}

export default function AbilitiesPage({ characterId, stats, onCharacterDataChanged }: AbilitiesPageProps) {
  const { showSuccess, showError } = useToast();

  const [characterAbilities, setCharacterAbilities] = useState<CharacterAbilityWithDetails[]>([]);
  const [selectedSource, setSelectedSource] = useState<'all' | (typeof ABILITY_SOURCE_ORDER)[number]>('all');
  const [searchText, setSearchText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  // Modal 狀態
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isLearnModalOpen, setIsLearnModalOpen] = useState(false);
  const [isAddPersonalModalOpen, setIsAddPersonalModalOpen] = useState(false);
  const [addPersonalInitialName, setAddPersonalInitialName] = useState('');
  const [selectedCharacterAbility, setSelectedCharacterAbility] = useState<CharacterAbilityWithDetails | null>(null);
  const [editingCharacterAbility, setEditingCharacterAbility] = useState<CharacterAbilityWithDetails | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const charAbilities = await AbilityService.getCharacterAbilities(characterId);
      setCharacterAbilities(charAbilities);
    } catch (error) {
      console.error('載入特殊能力失敗:', error);
      showError('載入特殊能力失敗');
    } finally {
      setIsLoading(false);
    }
  }, [characterId, showError]);

  useEffect(() => {
    if (characterId) loadData();
  }, [characterId, loadData]);

  // 依來源篩選 + 搜尋：有搜尋文字時一律全域搜尋，忽略來源篩選
  const filteredAbilities = React.useMemo(() => {
    let result = characterAbilities;
    if (!searchText.trim() && selectedSource !== 'all') {
      result = result.filter((ca) => AbilityService.getDisplayValues(ca).source === selectedSource);
    }
    return result.filter((ca) => {
      const display = AbilityService.getDisplayValues(ca);
      return matchesSearch(searchText, display.name, display.description);
    });
  }, [characterAbilities, selectedSource, searchText]);

  const filterOptions = React.useMemo(
    () => [
      { label: '全部', value: 'all' },
      ...ABILITY_SOURCE_ORDER.map((s) => ({ label: s, value: s })),
    ],
    []
  );

  const closeFormModal = useCallback(() => {
    setIsFormModalOpen(false);
    setEditingCharacterAbility(null);
  }, []);

  const closeAddPersonalModal = useCallback(() => {
    setIsAddPersonalModalOpen(false);
    setAddPersonalInitialName('');
  }, []);

  const closeDetailModal = useCallback(() => {
    setIsDetailModalOpen(false);
    setSelectedCharacterAbility(null);
  }, []);

  const closeDeleteModal = useCallback(() => setIsDeleteModalOpen(false), []);
  const closeLearnModal = useCallback(() => setIsLearnModalOpen(false), []);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const visibleOldIndex = filteredAbilities.findIndex((ca) => ca.id === active.id);
      const visibleNewIndex = filteredAbilities.findIndex((ca) => ca.id === over.id);
      if (visibleOldIndex === -1 || visibleNewIndex === -1) return;

      const visibleReordered = [...filteredAbilities];
      const [removed] = visibleReordered.splice(visibleOldIndex, 1);
      visibleReordered.splice(visibleNewIndex, 0, removed);

      const updates = planReorder(characterAbilities, visibleReordered, String(active.id));
      if (!updates) return;

      // 樂觀更新本地 sort_order 並依新值重新排序，讓畫面立即反映結果
      const updated = characterAbilities.map((ca) =>
        updates[ca.id] !== undefined ? { ...ca, sort_order: updates[ca.id] } : ca
      );
      updated.sort((a, b) => {
        // 與 getCharacterAbilities 一致：沒有排序值的排最前面
        const av = a.sort_order ?? Number.MIN_SAFE_INTEGER;
        const bv = b.sort_order ?? Number.MIN_SAFE_INTEGER;
        return av - bv;
      });
      setCharacterAbilities(updated);

      setIsSavingOrder(true);
      try {
        const result = await AbilityService.updateCharacterAbilityOrder(characterId, updates);
        if (!result.success) {
          showError(result.error || '儲存順序失敗，已還原');
          const restored = await AbilityService.getCharacterAbilities(characterId);
          setCharacterAbilities(restored);
        }
      } catch (error) {
        console.error('儲存能力順序失敗:', error);
        showError('儲存順序失敗，已還原');
        const restored = await AbilityService.getCharacterAbilities(characterId);
        setCharacterAbilities(restored);
      } finally {
        setIsSavingOrder(false);
      }
    },
    [characterId, characterAbilities, filteredAbilities, showError]
  );

  // 新增個人能力（不寫入 abilities）
  const handleAddPersonalAbility = async (data: AbilityService.CreateCharacterAbilityData) => {
    const result = await AbilityService.createCharacterAbility(characterId, data);
    if (result.success) {
      showSuccess('已新增個人能力');
      setIsAddPersonalModalOpen(false);
      loadData();
    } else {
      showError(result.error || '新增能力失敗');
    }
  };

  // 更新能力（更新角色的客製化資料）
  const handleUpdate = async (data: AbilityService.CreateAbilityData & { maxUses?: number }) => {
    if (!editingCharacterAbility) return;

    try {
      await AbilityService.updateCharacterAbility(editingCharacterAbility.id, {
        name: data.name,
        name_en: data.name_en,
        description: data.description,
        source: data.source,
        recovery_type: data.recovery_type,
        max_uses: data.maxUses,
        affects_stats: data.affects_stats,
        stat_bonuses: data.stat_bonuses,
      });

      showSuccess('特殊能力已更新');
      setIsFormModalOpen(false);
      setEditingCharacterAbility(null);
      loadData();
      onCharacterDataChanged?.();
    } catch (error) {
      console.error('更新特殊能力失敗:', error);
      showError('更新特殊能力失敗');
    }
  };

  // 移除能力（從角色移除）
  const handleUnlearn = async () => {
    if (!selectedCharacterAbility) return;

    try {
      await AbilityService.unlearnAbility(selectedCharacterAbility.id);
      showSuccess('已移除此能力');
      setIsDeleteModalOpen(false);
      setIsDetailModalOpen(false);
      setSelectedCharacterAbility(null);
      loadData();
      onCharacterDataChanged?.();
    } catch (error) {
      console.error('移除特殊能力失敗:', error);
      showError('移除特殊能力失敗');
    }
  };

  // 使用能力
  const handleUse = async () => {
    if (!selectedCharacterAbility) return;

    try {
      await AbilityService.useAbility(selectedCharacterAbility.id);
      showSuccess(`已使用 ${AbilityService.getDisplayValues(selectedCharacterAbility).name}`);
      loadData();
      // 保持 modal 開啟，只更新資料
      // 重新找到更新後的能力
      const updatedCharAbilities = await AbilityService.getCharacterAbilities(characterId);
      const updated = updatedCharAbilities.find(ca => ca.id === selectedCharacterAbility.id);
      if (updated) {
        setSelectedCharacterAbility(updated);
      }
    } catch (error) {
      console.error('使用特殊能力失敗:', error);
      showError(error instanceof Error ? error.message : '使用特殊能力失敗');
    }
  };

  // 點擊能力卡片（只會是已學習的能力）
  const handleAbilityClick = (charAbility: CharacterAbilityWithDetails) => {
    setSelectedCharacterAbility(charAbility);
    setIsDetailModalOpen(true);
  };

  // 學習能力（從本地能力目錄選取，直接以目錄資料建立角色能力）
  const handleLearn = async (ability: AbilityDef, maxUses: number) => {
    try {
      const result = await AbilityService.createCharacterAbility(
        characterId,
        abilityToCreateData(ability, maxUses)
      );
      if (!result.success) {
        showError(result.error || '學習特殊能力失敗');
        return;
      }
      showSuccess('已學習此能力');
      loadData();
      onCharacterDataChanged?.();
    } catch (error) {
      console.error('學習特殊能力失敗:', error);
      showError('學習特殊能力失敗');
    }
  };

  // 開啟編輯
  const handleEditClick = () => {
    if (!selectedCharacterAbility) return;
    setEditingCharacterAbility(selectedCharacterAbility);
    setIsDetailModalOpen(false);
    setIsFormModalOpen(true);
  };

  // 開啟刪除確認
  const handleDeleteClick = () => {
    setIsDetailModalOpen(false);
    setIsDeleteModalOpen(true);
  };

  // 開啟學習 modal
  const handleAddClick = () => {
    setIsLearnModalOpen(true);
  };

  // 從 learn modal 開啟新增 modal（可帶入搜尋欄名稱）
  const handleOpenCreateModal = (initialName?: string) => {
    setAddPersonalInitialName(initialName ?? '');
    setEditingCharacterAbility(null);
    setIsAddPersonalModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="max-w-4xl mx-auto p-4">
        {/* 標題列 */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold text-slate-100">特殊能力</h1>
          <button
            onClick={handleAddClick}
            className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors font-bold shadow-md"
          >
            + 新增能力
          </button>
        </div>

        {/* 來源篩選 */}
        <FilterBar
          options={filterOptions}
          selectedValue={selectedSource}
          onSelect={(v) => setSelectedSource(v as typeof selectedSource)}
        />

        {/* 搜尋 */}
        <SearchInput
          value={searchText}
          onChange={setSearchText}
          placeholder="搜尋能力..."
          className="mb-4"
        />

        {/* 能力列表 */}
        {isLoading ? (
          <div className="text-center py-12 text-slate-400">載入中...</div>
        ) : filteredAbilities.length === 0 ? (
          <div className="text-center py-12 bg-slate-800 border border-slate-700 rounded-lg">
            <div className="text-slate-500 text-4xl mb-3">✨</div>
            <p className="text-slate-400">
              {searchText.trim()
                ? '找不到符合的能力'
                : selectedSource === 'all'
                ? '還沒有特殊能力'
                : `尚無「${selectedSource}」來源的能力`}
            </p>
            {!searchText.trim() && (
            <button
              onClick={handleAddClick}
              className="mt-4 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors font-medium"
            >
              {selectedSource === 'all' ? '新增第一個能力' : '獲得能力'}
            </button>
            )}
          </div>
        ) : (
          <div className="space-y-3 relative">
            {isSavingOrder && (
              <>
                <div className="flex items-center gap-2 text-sm text-slate-400 mb-1">
                  <span className="animate-spin rounded-full h-4 w-4 border-2 border-amber-500 border-t-transparent flex-shrink-0" aria-hidden />
                  <span>正在儲存順序…</span>
                </div>
                <div className="absolute inset-0 bg-slate-950/40 z-10 rounded-lg" aria-hidden />
              </>
            )}
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext
                items={filteredAbilities.map((ca) => ca.id)}
                strategy={verticalListSortingStrategy}
              >
                {filteredAbilities.map((charAbility) => (
                  <SortableAbilityCard
                    key={charAbility.id}
                    characterAbility={charAbility}
                    onClick={() => handleAbilityClick(charAbility)}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </div>
        )}
      </div>

      {/* Modals */}
      <AbilityFormModal
        isOpen={isFormModalOpen}
        onClose={closeFormModal}
        onSubmit={handleUpdate}
        editingAbility={editingCharacterAbility}
      />

      <AddPersonalAbilityModal
        isOpen={isAddPersonalModalOpen}
        onClose={closeAddPersonalModal}
        onSubmit={handleAddPersonalAbility}
        initialName={addPersonalInitialName}
      />

      <AbilityDetailModal
        isOpen={isDetailModalOpen}
        onClose={closeDetailModal}
        characterAbility={selectedCharacterAbility}
        highlight={searchText}
        onEdit={handleEditClick}
        onDelete={handleDeleteClick}
        onUse={handleUse}
      />

      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={handleUnlearn}
        itemName={selectedCharacterAbility ? AbilityService.getDisplayValues(selectedCharacterAbility).name : ''}
        itemType="特殊能力"
      />

      <LearnAbilityModal
        isOpen={isLearnModalOpen}
        onClose={closeLearnModal}
        onLearnAbility={handleLearn}
        onCreateNew={handleOpenCreateModal}
        stats={stats}
        learnedAbilityNames={characterAbilities.map(ca => AbilityService.getDisplayValues(ca).name)}
      />
    </div>
  );
}
