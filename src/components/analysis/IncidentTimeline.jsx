import React from 'react';

export function IncidentTimeline({ timeline = [] }) {
  return (
    <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
      {timeline.map((item, idx) => {
        let dotColor = 'bg-stone-400 ring-stone-100';
        let badgeStyle = 'bg-stone-100 text-stone-600 border-stone-200';

        if (item.type === 'critical') {
          dotColor = 'bg-rose-500 ring-rose-100';
          badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
        } else if (item.type === 'warning') {
          dotColor = 'bg-amber-500 ring-amber-100';
          badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200';
        } else if (item.type === 'system') {
          dotColor = 'bg-teal-500 ring-teal-100';
          badgeStyle = 'bg-teal-50 text-teal-700 border-teal-200';
        }

        return (
          <div key={idx} className="relative group">
            {/* Timeline Dot */}
            <div
              className={`absolute -left-[19px] top-1 w-3.5 h-3.5 rounded-full ring-4 ${dotColor} transition-transform group-hover:scale-125`}
            />

            {/* Content Card */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 hover:border-stone-300 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-stone-800">{item.time}</span>
                  <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md border uppercase ${badgeStyle}`}>
                    {item.badge}
                  </span>
                </div>
              </div>

              <h5 className="text-xs font-medium text-stone-800">{item.event}</h5>
              {item.detail && (
                <p className="text-[11px] text-stone-500 mt-1 font-mono leading-relaxed">
                  {item.detail}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
