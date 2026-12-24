-- 遷移: add_character_spells_always_prepared
--
-- 法術新增「永遠準備」標記：這類法術（領域／誓言／種族法術等）不佔準備數量。
-- 預設 false，現有資料行為不變。只是在既有資料表加欄位，不需要另外 GRANT。

ALTER TABLE character_spells
  ADD COLUMN IF NOT EXISTS is_always_prepared BOOLEAN NOT NULL DEFAULT false;
