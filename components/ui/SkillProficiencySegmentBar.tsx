import React from 'react';
import { SegmentBar, type SegmentBarOption } from './SegmentBar';

export type SkillProficiencyLevel = 0 | 1 | 2;

interface SkillProficiencySegmentBarProps {
  value: SkillProficiencyLevel;
  onChange: (value: SkillProficiencyLevel) => void;
  className?: string;
  /** 能力/物品賦予的等級；低於它的選項不可點 */
  minValue?: SkillProficiencyLevel;
}

const options: SegmentBarOption<SkillProficiencyLevel>[] = [
  { value: 0, label: '無' },
  { value: 1, label: '熟練' },
  { value: 2, label: '專精' },
];

export const SkillProficiencySegmentBar: React.FC<SkillProficiencySegmentBarProps> = ({
  value,
  onChange,
  className = '',
  minValue = 0,
}) => {
  return (
    <div className={className}>
      <SegmentBar<SkillProficiencyLevel>
        options={options.map((o) => ({ ...o, disabled: o.value < minValue }))}
        value={value}
        onChange={onChange}
      />
    </div>
  );
};

