'use client';

import { useState } from 'react';

interface RecommendationCardProps {
  recommendation: any;
  onRemove?: (episodeId: string) => void;
}

function formatDate(d?: string | null) {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString();
}

export default function RecommendationCard({ recommendation, onRemove }: RecommendationCardProps) {
  const [open, setOpen] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryData, setSummaryData] = useState<any>(null);
  // Show only the actual release date of the episode
  const date = recommendation.publish_date || null;

  const score: number | null = typeof recommendation.relevance_score === 'number' ? recommendation.relevance_score : null;

  function RelevanceIndicator({ value }: { value: number }) {
    let level = 1;
    let label = 'Not useful';
    if (value >= 10) {
      level = 4; label = 'Game changer';
    } else if (value > 6) {
      level = 3; label = 'Useful';
    } else if (value > 2) {
      level = 2; label = 'Neutral';
    } else {
      level = 1; label = 'Not useful';
    }

    const barColors = ['bg-red-500','bg-amber-500','bg-green-600','bg-indigo-600'];

    return (
      <div className="mt-2 flex items-center gap-2" aria-label={`Relevance: ${label}`}>
        <div className="flex items-end gap-1">
          {barColors.map((c, i) => {
            const filledIndex = level - 1; // only one active bar
            const isActive = i === filledIndex;
            return (
              <div
                key={i}
                className={`rounded ${isActive ? c : 'border border-gray-300 bg-transparent'}`}
                style={{ width: 12 + i * 4, height: 6 + i * 2 }}
              />
            );
          })}
        </div>
        <span className="text-xs font-medium text-gray-700">{label}</span>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-5 mb-6">
      {/* Header */}
      <div
        className={`w-full ${!open ? 'cursor-pointer' : ''}`}
        onClick={!open ? () => setOpen(true) : undefined}
        role={!open ? 'button' : undefined}
        aria-expanded={open}
      >
        <div className="text-xs text-gray-500 flex items-center justify-between">
          <span>{recommendation.podcast_name}</span>
          <span>Published date: {formatDate(date) || '—'}</span>
        </div>
        <h3 className="mt-1 text-lg font-semibold">{recommendation.episode_title}</h3>
        {typeof score === 'number' && <RelevanceIndicator value={score} />}
        {open && (
          <div className="mt-2 flex justify-end">
            <button
              onClick={() => setOpen(false)}
              className="text-sm text-blue-600 hover:underline"
              aria-expanded={open}
            >
              Hide details
            </button>
          </div>
        )}
      </div>

      {open && (
        <div className="mt-4 space-y-6">
          {recommendation.relevance_explanation && (
            <div>
              <h4 className="font-semibold mb-2">Why is this relevant?</h4>
              <p className="text-gray-700">
                {recommendation.relevance_explanation}
              </p>
            </div>
          )}

          <div>
            <h4 className="font-semibold mb-3">⚡ Day-to-Day Actions</h4>
            <div className="space-y-4">
              {recommendation.day_to_day_actions?.map((action: any, i: number) => (
                <div key={i} className="border-l-4 border-blue-500 pl-4">
                  <p className="font-medium">{action.action}</p>
                  <p className="text-sm text-gray-600 mt-1">Why: {action.why}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-3">🎯 Two-Year Strategic Moves</h4>
            <div className="space-y-4">
              {recommendation.two_year_strategic_moves?.map((move: any, i: number) => (
                <div key={i} className="border-l-4 border-purple-500 pl-4">
                  <p className="font-medium">{move.move}</p>
                  <p className="text-sm text-gray-600 mt-1">{move.why}</p>
                  {move.career_moat_value && (
                    <p className="text-xs text-purple-700 mt-2 font-semibold">
                      Career Moat Value: {move.career_moat_value}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {recommendation.interesting_quotes && recommendation.interesting_quotes.length > 0 && (
            <div>
              <h4 className="font-semibold mb-3">💡 Interesting Quotes / Snippets</h4>
              <div className="space-y-3">
                {recommendation.interesting_quotes.map((q: string, i: number) => (
                  <blockquote key={i} className="border-l-4 border-gray-300 pl-3 text-gray-700 italic">“{q}”</blockquote>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-2 flex items-center justify-between">
        {onRemove ? (
          <button
            onClick={async () => {
              try {
                await fetch('/api/delete-episode', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ episode_id: recommendation.episode_id }),
                });
                onRemove(recommendation.episode_id);
              } catch (e) {
                // ignore
              }
            }}
            aria-label="Remove recommendation"
            title="Remove recommendation"
            className="p-1 text-red-600 hover:text-red-700"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-4">
          {open && (
            <button
              onClick={async () => {
                if (summaryData) {
                  setShowSummary(true);
                  return;
                }
                setSummaryLoading(true);
                try {
                  const res = await fetch(`/api/get-summary?episode_id=${encodeURIComponent(recommendation.episode_id)}`);
                  const data = await res.json();
                  if (res.ok && data.success) {
                    setSummaryData(data);
                    setShowSummary(true);
                  } else {
                    alert('Summary not available');
                  }
                } finally {
                  setSummaryLoading(false);
                }
              }}
              className="text-sm text-blue-600 hover:underline"
            >
              {summaryLoading ? 'Loading…' : 'Read summary'}
            </button>
          )}
          {!open && (
            <button
              onClick={() => setOpen(true)}
              className="text-sm text-blue-600 hover:underline"
              aria-expanded={open}
            >
              View details
            </button>
          )}
        </div>
      </div>

      {showSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => setShowSummary(false)} />
          <div className="relative z-10 bg-white rounded-lg shadow-2xl max-w-3xl w-[92%] max-h-[85vh] overflow-auto p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xl font-bold">{recommendation.episode_title}</h3>
              <button onClick={() => setShowSummary(false)} aria-label="Close" className="text-2xl leading-none">×</button>
            </div>
            <p className="text-xs text-gray-500 mb-4">{recommendation.podcast_name} • Published date: {formatDate(recommendation.publish_date) || '—'}</p>

            <div className="space-y-5">
              {summaryData && (
                <div>
                  <h4 className="font-semibold mb-1">Summary</h4>
                  <div className="prose max-w-none">
                    <p className="text-gray-800 whitespace-pre-line">
                      {summaryData.narrative_summary || summaryData.overview}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
