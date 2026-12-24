import type { ComponentType, SVGProps } from 'react';
import HeadIcon from '@/assets/icons/head.svg?react';
import HeldIcon from '@/assets/icons/held.svg?react';
import LegsIcon from '@/assets/icons/legs.svg?react';
import TorsoIcon from '@/assets/icons/torso.svg?react';
import { IconName } from '@/types/icon';
import styles from './ZoneIcon.module.css';

const ICON_COMPONENTS: Record<IconName, ComponentType<SVGProps<SVGSVGElement>>> = {
  [IconName.Head]: HeadIcon,
  [IconName.Torso]: TorsoIcon,
  [IconName.Legs]: LegsIcon,
  [IconName.Held]: HeldIcon,
};

export interface ZoneIconProps {
  icon: IconName;
  size?: number;
  className?: string;
}

export function ZoneIcon({ icon, size = 18, className }: ZoneIconProps) {
  const SvgIcon = ICON_COMPONENTS[icon];

  return (
    <SvgIcon
      width={size}
      height={size}
      className={className ? `${styles.icon} ${className}` : styles.icon}
      aria-hidden="true"
    />
  );
}
