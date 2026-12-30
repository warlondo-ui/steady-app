import React, { useEffect, useState } from 'react';
import { HistoryItem } from '../data/steadyData';

interface AnchorViewProps {
  savedAnchor: string;
  history: HistoryItem[];
  onSaveAnchor: (text: string) => void;
}

export function AnchorView({ savedAnchor, history, onSaveAnchor }: AnchorViewProps) {
  const [draft, setDraft] = useState(savedAnchor);

  useEffect(() => {
    setDraft(savedAnchor);
  }, [savedAnchor]);

  return (
    <section id="view-anchor" className="space-y-4">
      <div className="p-5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-slate-700/60 space-y-4 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-100 tracking-tight">My Anchor</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Saved privately on your device only. What do you want to remember when the pull gets loud?
          </p>
        </div>

        <textarea
          id="anchor-input"
          rows={4}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Example: What I actually lose when I cave, who counts on me, or what tomorrow morning feels like..."
          className="w-full p-3.5 rounded-xl bg-slate-900/75 border border-slate-700/70 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-teal-400 leading-relaxed resize-none"
        />

        <button
          type="button"
          onClick={() => onSaveAnchor(draft.trim())}
          className="w-full py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-sm transition shadow-md cursor-pointer"
        >
          Save Anchor
        </button>
      </div>

      <div className="p-5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-slate-700/60 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
            Recent Pauses &amp; Wins
          </span>
          <span className="text-[11px] text-teal-400 font-medium">Local Log</span>
        </div>
        <div id="history-list" className="space-y-2 text-xs text-slate-300 max-h-[220px] overflow-y-auto pr-1">
          {history.length === 0 ? (
            <div className="text-slate-500 italic">No recorded pauses yet.</div>
          ) : (
            history.map((item, index) => (
              <div
                key={`${item.date}-${index}`}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80"
              >
                <span className="text-slate-200">{item.text}</span>
                <span className="text-[10px] text-slate-500 shrink-0">{item.date}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
