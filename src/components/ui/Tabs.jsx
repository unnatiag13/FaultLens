import React from 'react';

export function Tabs({ tabs, activeTab, onChange, className = '' }) {
  return (
    <div className={`border-b border-stone-200 flex space-x-1 ${className}`}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-2 py-2.5 px-4 text-xs font-medium border-b-2 transition-all duration-200 ${
              isActive
                ? 'border-brand-primary text-stone-800 bg-orange-50/50 font-semibold'
                : 'border-transparent text-stone-400 hover:text-stone-600 hover:border-stone-300'
            }`}
          >
            {Icon && <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-brand-primary' : 'text-stone-400'}`} />}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                isActive ? 'bg-orange-100 text-orange-700' : 'bg-stone-100 text-stone-500'
              }`}>
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
