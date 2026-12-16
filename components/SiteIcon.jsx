'use client';

import { LuArrowUpRight, LuArrowRight, LuArrowLeft, LuArrowUp,
  LuChevronDown, LuChevronLeft, LuChevronRight, LuX, LuPlus, LuMinus } from 'react-icons/lu';
import styles from './SiteIcon.module.css';

const icons = {
  'arrow-up-right': LuArrowUpRight, 'arrow-right': LuArrowRight,
  'arrow-left': LuArrowLeft, 'arrow-up': LuArrowUp,
  'chevron-down': LuChevronDown, 'chevron-left': LuChevronLeft,
  'chevron-right': LuChevronRight, close: LuX, plus: LuPlus, minus: LuMinus,
};

// Preserve existing button <i> styling while using library-rendered icons.
export default function SiteIcon({ name, className = '' }) {
  const Icon = icons[name];
  return <i className={`${styles.icon} ${className}`} data-site-icon={name} aria-hidden="true"><Icon focusable="false" /></i>;
}
