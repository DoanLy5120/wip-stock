import React from 'react';
import { T } from '@/constants/wipLabels';
import LanguageSwitcher from './LanguageSwitcher';

export default function AppHeader() {
  return (
    <header className="topbar dashboard-topbar">
      <div className="dashboard-heading">
        <h1 className="brand-title">{T.titleMain}</h1>
      </div>
      <LanguageSwitcher />
    </header>
  );
}
