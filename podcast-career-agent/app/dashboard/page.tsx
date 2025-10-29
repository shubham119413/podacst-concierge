'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ProcessingStatus from '@/components/ProcessingStatus';
import RecommendationCard from '@/components/RecommendationCard';

export default function Dashboard() {
  const router = useRouter();
  const [userConfig, setUserConfig] = useState<any>(null);
  const [podcasts, setPodcasts] = useState<any[]>([]);
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [processing, setProcessing] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // State for adding podcast
  const [showAddPodcast, setShowAddPodcast] = useState(false);
  const [rssUrl, setRssUrl] = useState('');
  const [addingPodcast, setAddingPodcast] = useState(false);
  const [activeSection, setActiveSection] = useState<'preferences' | 'podcasts' | 'recommendations'>('preferences');
  const [episodesByPodcast, setEpisodesByPodcast] = useState<Record<string, any[]>>({});
  const [expandedPodcasts, setExpandedPodcasts] = useState<Record<string, boolean>>({});
  const [queuedEpisodeIds, setQueuedEpisodeIds] = useState<Set<string>>(new Set());
  const [completedEpisodeIds, setCompletedEpisodeIds] = useState<Set<string>>(new Set());
  const [updateStatus, setUpdateStatus] = useState<Record<string, { status: 'idle' | 'checking' | 'none' | 'updated'; newCount?: number }>>({});
  const PAGE_SIZE = 5;
  const [pageByPodcast, setPageByPodcast] = useState<Record<string, number>>({});
  const [editingPrefs, setEditingPrefs] = useState(false);
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [formCareerGoal, setFormCareerGoal] = useState('');
  const [formCurrentRole, setFormCurrentRole] = useState('');
  const [formTargetRole, setFormTargetRole] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);
  const [instSummary, setInstSummary] = useState('');
  const [instD2D, setInstD2D] = useState('');
  const [instTwoYear, setInstTwoYear] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Load user config
      const configRes = await fetch('/api/get-config');
      const config = await configRes.json();
      
      if (!config.career_goal) {
        router.push('/');
        return;
      }

      setUserConfig(config);
      setPodcasts(config.podcasts || []);
      setFormCareerGoal(config.career_goal || '');
      setFormCurrentRole(config.current_role || '');
      setFormTargetRole(config.target_role || '');
      setInstSummary(config.llm_instructions?.summary || '');
      setInstD2D(config.llm_instructions?.day_to_day_actions || '');
      setInstTwoYear(config.llm_instructions?.two_year_strategic_moves || '');

      // Load completed recommendations
      const recsRes = await fetch('/api/status');
      const recs = await recsRes.json();
      setRecommendations(recs);
      try {
        setCompletedEpisodeIds(new Set<string>((recs || []).map((r: any) => r.episode_id)));
      } catch {
        setCompletedEpisodeIds(new Set());
      }

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddPodcast = async () => {
    if (!rssUrl.trim()) return;
    
    setAddingPodcast(true);
    
    try {
      // Generate podcast ID from URL
      const podcastId = rssUrl.split('/').pop()?.replace(/[^a-z0-9]/gi, '_') || 'podcast_' + Date.now();
      
      // Fetch episodes to get podcast name
      const episodesRes = await fetch('/api/get-episodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rss_url: rssUrl, podcast_id: podcastId })
      });
      
      const episodesData = await episodesRes.json();
      
      if (episodesData.success) {
        // Save podcast
        await fetch('/api/add-podcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            podcast_id: podcastId,
            podcast_name: episodesData.podcast_name,
            rss_url: rssUrl
          })
        });

        // Add to local state
        setPodcasts([...podcasts, {
          podcast_id: podcastId,
          podcast_name: episodesData.podcast_name,
          rss_url: rssUrl
        }]);

        setRssUrl('');
        setShowAddPodcast(false);
      }
    } catch (error) {
      console.error('Error adding podcast:', error);
      alert('Failed to add podcast. Please check the RSS URL.');
    } finally {
      setAddingPodcast(false);
    }
  };

  const loadEpisodes = async (podcastId: string, rssUrl: string) => {
    // Collapse if already expanded and have episodes
    if (expandedPodcasts[podcastId] && episodesByPodcast[podcastId]?.length) {
      setExpandedPodcasts({ ...expandedPodcasts, [podcastId]: false });
      return;
    }
    try {
      const res = await fetch('/api/get-episodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rss_url: rssUrl, podcast_id: podcastId })
      });
      const data = await res.json();
      if (data.success) {
        setEpisodesByPodcast({ ...episodesByPodcast, [podcastId]: data.episodes });
        setExpandedPodcasts({ ...expandedPodcasts, [podcastId]: true });
        setPageByPodcast(prev => ({ ...prev, [podcastId]: 0 }));
      }
    } catch (error) {
      console.error('Error loading episodes:', error);
    }
  };

  const checkForUpdates = async (podcastId: string, rssUrl: string) => {
    setUpdateStatus(prev => ({ ...prev, [podcastId]: { status: 'checking' } }));
    try {
      // Determine cutoff: max(latest_seen_publish_date, now - 30 days)
      const pInfo = podcasts.find(p => p.podcast_id === podcastId);
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const latestSeen = pInfo?.latest_seen_publish_date ? new Date(pInfo.latest_seen_publish_date) : null;
      const cutoffDate = new Date(Math.max(latestSeen ? latestSeen.getTime() : 0, thirtyDaysAgo.getTime()));

      const res = await fetch('/api/get-episodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rss_url: rssUrl, podcast_id: podcastId, last_checked: cutoffDate.toISOString() })
      });
      const data = await res.json();
      if (!data.success) throw new Error('Failed to fetch episodes');

      const existing = new Set((episodesByPodcast[podcastId] || []).map((e:any) => e.episode_id));
      const newOnes = (data.episodes || []).filter((e:any) => !existing.has(e.episode_id));

      if (newOnes.length > 0) {
        setEpisodesByPodcast(prev => ({ ...prev, [podcastId]: data.episodes }));
        setExpandedPodcasts(prev => ({ ...prev, [podcastId]: true }));
        setUpdateStatus(prev => ({ ...prev, [podcastId]: { status: 'updated', newCount: newOnes.length } }));
        setPageByPodcast(prev => ({ ...prev, [podcastId]: 0 }));
        // Update last_checked and latest_seen_publish_date on the server
        const newest = newOnes
          .map((e:any) => e.publish_date ? new Date(e.publish_date).getTime() : 0)
          .reduce((a:number,b:number)=>Math.max(a,b), 0);
        const patch:any = { last_checked: new Date().toISOString() };
        if (newest) patch.latest_seen_publish_date = new Date(newest).toISOString();
        await fetch('/api/update-podcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ podcast_id: podcastId, patch })
        });
        // Reflect patch locally
        setPodcasts(prev => prev.map(p => p.podcast_id === podcastId ? { ...p, ...patch } : p));
      } else {
        setUpdateStatus(prev => ({ ...prev, [podcastId]: { status: 'none', newCount: 0 } }));
        // Even if none, update last_checked so next cutoff is fresh
        const patch:any = { last_checked: new Date().toISOString() };
        await fetch('/api/update-podcast', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ podcast_id: podcastId, patch })
        });
        setPodcasts(prev => prev.map(p => p.podcast_id === podcastId ? { ...p, ...patch } : p));
      }
    } catch (e) {
      setUpdateStatus(prev => ({ ...prev, [podcastId]: { status: 'none', newCount: 0 } }));
    }
  };

  const handleProcessEpisode = async (episode: any, podcastName: string) => {
    setProcessing(episode.episode_id);
    setQueuedEpisodeIds(prev => new Set([...Array.from(prev), episode.episode_id]));
    
    try {
      // Start processing
      const res = await fetch('/api/process-episode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          episode_id: episode.episode_id,
          audio_url: episode.audio_url,
          episode_metadata: {
            title: episode.title,
            podcast: podcastName || 'Podcast',
            episode_id: episode.episode_id,
            publish_date: episode.publish_date
          }
        })
      });

      if (res.ok) {
        // Processing started, status component will poll for updates
      } else {
        alert('Failed to start processing');
        setProcessing(null);
        setQueuedEpisodeIds(prev => {
          const next = new Set(prev);
          next.delete(episode.episode_id);
          return next;
        });
      }
    } catch (error) {
      console.error('Error processing episode:', error);
      alert('Failed to start processing');
      setProcessing(null);
      setQueuedEpisodeIds(prev => {
        const next = new Set(prev);
        next.delete(episode.episode_id);
        return next;
      });
    }
  };

  const handleProcessingComplete = () => {
    setQueuedEpisodeIds(prev => {
      const next = new Set(prev);
      if (processing) next.delete(processing);
      return next;
    });
    setProcessing(null);
    loadData(); // Reload recommendations
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-6xl mx-auto px-4 grid grid-cols-12 gap-6">
        {/* Sidebar */}
        <aside className="col-span-12 lg:col-span-3">
          <div className="bg-white rounded-lg shadow-lg p-5 sticky top-6 max-h-[calc(100vh-2rem)] overflow-auto">
            <h2 className="text-xl font-bold mb-4">Navigation</h2>
            <nav className="space-y-2 text-base">
              <button
                onClick={() => setActiveSection('preferences')}
                className={`w-full text-left px-4 py-3 rounded hover:bg-gray-100 ${activeSection === 'preferences' ? 'bg-gray-100 font-semibold' : ''}`}
              >
                🎯 Career Preferences
              </button>
              <button
                onClick={() => setActiveSection('podcasts')}
                className={`w-full text-left px-4 py-3 rounded hover:bg-gray-100 ${activeSection === 'podcasts' ? 'bg-gray-100 font-semibold' : ''}`}
              >
                📻 Podcasts
              </button>
              {/* Episodes tab removed: episodes are expanded within Podcasts */}
              <button
                onClick={() => setActiveSection('recommendations')}
                className={`w-full text-left px-4 py-3 rounded hover:bg-gray-100 ${activeSection === 'recommendations' ? 'bg-gray-100 font-semibold' : ''}`}
              >
                📊 Recommendations
              </button>
            </nav>
            {processing && (
              <div className="mt-6">
                <ProcessingStatus 
                  episodeId={processing} 
                  onComplete={handleProcessingComplete}
                  compact
                />
              </div>
            )}
          </div>
        </aside>

        {/* Main content */}
        <section className="col-span-12 lg:col-span-9 space-y-8">
          {/* Career Preferences */}
          {activeSection === 'preferences' && (
          <div id="career-prefs" className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold mb-2">🎯 Career Preferences</h1>
                {!editingPrefs ? (
                  <div className="space-y-1">
                    <p className="text-gray-600">Goal: <span className="font-semibold">{userConfig?.career_goal}</span></p>
                    <p className="text-gray-600">Current Role: <span className="font-semibold">{userConfig?.current_role}</span></p>
                    {userConfig?.target_role && (
                      <p className="text-gray-600">Target Role: <span className="font-semibold">{userConfig?.target_role}</span></p>
                    )}
                  </div>
                ) : (
                  <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
                    <div>
                      <label className="block text-sm font-medium mb-1">Career goal</label>
                      <input value={formCareerGoal} onChange={(e)=>setFormCareerGoal(e.target.value)} className="w-full px-3 py-2 border rounded" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Current role</label>
                      <input value={formCurrentRole} onChange={(e)=>setFormCurrentRole(e.target.value)} className="w-full px-3 py-2 border rounded" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Target role (optional)</label>
                      <input value={formTargetRole} onChange={(e)=>setFormTargetRole(e.target.value)} className="w-full px-3 py-2 border rounded" />
                    </div>

                    <div className="mt-2 bg-amber-50 border border-amber-200 rounded p-3 text-sm text-amber-800">
                      Updating preferences affects only new recommendations. Existing ones remain unchanged.
                    </div>

                    <div className="mt-2">
                      <button type="button" onClick={()=>setShowInstructions(!showInstructions)} className="text-sm text-blue-600 hover:underline">
                        {showInstructions ? 'Hide agent instructions' : 'Show agent instructions'}
                      </button>
                    </div>

                    {showInstructions && (
                      <div className="mt-3 space-y-3">
                        <div>
                          <label className="block text-sm font-medium mb-1">Summary instructions</label>
                          <textarea value={instSummary} onChange={(e)=>setInstSummary(e.target.value)} rows={3} className="w-full px-3 py-2 border rounded"></textarea>
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">Day-to-day actions instructions</label>
                          <textarea value={instD2D} onChange={(e)=>setInstD2D(e.target.value)} rows={3} className="w-full px-3 py-2 border rounded"></textarea>
                        </div>
                        <div>
                          <label className="block text-sm font-medium mb-1">Two-year strategic moves instructions</label>
                          <textarea value={instTwoYear} onChange={(e)=>setInstTwoYear(e.target.value)} rows={3} className="w-full px-3 py-2 border rounded"></textarea>
                        </div>
                      </div>
                    )}
                  </form>
                )}
              </div>
              {!editingPrefs ? (
                <button
                  onClick={() => setEditingPrefs(true)}
                  className="text-sm bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded"
                >
                  Edit
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={async () => {
                      setPrefsSaving(true);
                      setPrefsSaved(false);
                      try {
                        const body = {
                          career_goal: formCareerGoal,
                          current_role: formCurrentRole,
                          target_role: formTargetRole,
                          llm_instructions: {
                            summary: instSummary,
                            day_to_day_actions: instD2D,
                            two_year_strategic_moves: instTwoYear
                          }
                        };
                        const res = await fetch('/api/save-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                        if (res.ok) {
                          setUserConfig((prev:any)=> ({...prev, career_goal: formCareerGoal, current_role: formCurrentRole, target_role: formTargetRole, llm_instructions: { summary: instSummary, day_to_day_actions: instD2D, two_year_strategic_moves: instTwoYear }}));
                          setPrefsSaved(true);
                          setEditingPrefs(false);
                        } else {
                          alert('Failed to save preferences');
                        }
                      } finally {
                        setPrefsSaving(false);
                      }
                    }}
                    disabled={prefsSaving}
                    className="text-sm bg-blue-600 text-white hover:bg-blue-700 px-3 py-2 rounded disabled:bg-gray-400"
                  >
                    {prefsSaving ? 'Saving...' : 'Save'}
                  </button>
                  <button onClick={()=>{ setEditingPrefs(false); setPrefsSaved(false); }} className="text-sm bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded">Cancel</button>
                </div>
              )}
            </div>

            {prefsSaved && (
              <p className="mt-3 text-sm text-green-700">Preferences saved.</p>
            )}
          </div>
          )}

          {/* Podcasts Section */}
          {activeSection === 'podcasts' && (
          <div id="podcasts" className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">📻 Podcasts</h2>
              <button
                onClick={() => setShowAddPodcast(!showAddPodcast)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
              >
                + Add Podcast
              </button>
            </div>

            {showAddPodcast && (
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <label className="block text-sm font-medium mb-2">
                  RSS Feed URL:
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={rssUrl}
                    onChange={(e) => setRssUrl(e.target.value)}
                    placeholder="https://api.substack.com/feed/podcast/10845.rss"
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={handleAddPodcast}
                    disabled={addingPodcast}
                    className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-400 transition"
                  >
                    {addingPodcast ? 'Adding...' : 'Add'}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Example: Lenny's Podcast - https://api.substack.com/feed/podcast/10845.rss
                </p>
              </div>
            )}

            {podcasts.length === 0 ? (
              <p className="text-gray-600">No podcasts added yet. Add one to get started!</p>
            ) : (
              <div className="space-y-4">
                {podcasts.map((podcast) => {
                  const isExpanded = !!expandedPodcasts[podcast.podcast_id];
                  const eps = episodesByPodcast[podcast.podcast_id] || [];
                  const pageIndex = pageByPodcast[podcast.podcast_id] ?? 0;
                  const start = pageIndex * PAGE_SIZE;
                  const end = Math.min(start + PAGE_SIZE, eps.length);
                  const canPrev = pageIndex > 0;
                  const canNext = end < eps.length;
                  const noEpisodes = eps.length === 0;
                  return (
                    <div key={podcast.podcast_id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="font-semibold text-lg">{podcast.podcast_name}</h3>
                          <p className="text-xs text-gray-500 mb-3">
                            Last checked: {podcast.last_checked ? new Date(podcast.last_checked).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Never'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => checkForUpdates(podcast.podcast_id, podcast.rss_url)}
                            disabled={updateStatus[podcast.podcast_id]?.status === 'checking'}
                            className={`px-3 py-2 rounded transition text-sm whitespace-nowrap ${updateStatus[podcast.podcast_id]?.status === 'checking' ? 'bg-gray-300 text-gray-600 cursor-not-allowed' : 'bg-emerald-600 text-white hover:bg-emerald-700'}`}
                          >
                            {updateStatus[podcast.podcast_id]?.status === 'checking' && 'Checking...'}
                            {updateStatus[podcast.podcast_id]?.status === 'none' && 'No new episodes'}
                            {updateStatus[podcast.podcast_id]?.status === 'updated' && `${updateStatus[podcast.podcast_id]?.newCount || ''} new`}
                            {!updateStatus[podcast.podcast_id] && 'Check for updates'}
                            {updateStatus[podcast.podcast_id]?.status === 'idle' && 'Check for updates'}
                          </button>
                          <button
                            onClick={() => loadEpisodes(podcast.podcast_id, podcast.rss_url)}
                            className="bg-blue-600 text-white px-3 py-2 rounded hover:bg-blue-700 transition text-sm whitespace-nowrap"
                          >
                            {isExpanded && eps.length ? 'Hide Episodes' : 'Load Episodes'}
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm('Remove this podcast from your list?')) return;
                              try {
                                const res = await fetch('/api/remove-podcast', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ podcast_id: podcast.podcast_id })
                                });
                                if (res.ok) {
                                  setPodcasts(prev => prev.filter(p => p.podcast_id !== podcast.podcast_id));
                                  setExpandedPodcasts(prev => { const n = { ...prev }; delete n[podcast.podcast_id]; return n; });
                                  setEpisodesByPodcast(prev => { const n:any = { ...prev }; delete n[podcast.podcast_id]; return n; });
                                  setUpdateStatus(prev => { const n:any = { ...prev }; delete n[podcast.podcast_id]; return n; });
                                } else {
                                  alert('Failed to remove podcast');
                                }
                              } catch {
                                alert('Failed to remove podcast');
                              }
                            }}
                            aria-label="Remove podcast"
                            title="Remove podcast"
                            className="p-2 text-red-600 hover:text-red-700"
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
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-4 space-y-4">
                          {eps.length === 0 ? (
                            <p className="text-gray-600">Loading episodes...</p>
                          ) : (
                            eps.slice(start, end).map((episode: any) => {
                              const id = episode.episode_id;
                              const isQueued = queuedEpisodeIds.has(id);
                              const isProcessing = processing === id;
                              const isCompleted = completedEpisodeIds.has(id);
                              return (
                                <div key={id} className="border rounded-lg p-4">
                                  <div className="flex items-start justify-between">
                                    <div>
                                      <h4 className="font-semibold">{episode.title}</h4>
                                      <p className="text-sm text-gray-600 mb-2">
                                        Published: {new Date(episode.publish_date).toLocaleDateString()}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {isCompleted && (
                                        <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">Completed</span>
                                      )}
                                      {isProcessing && (
                                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">Processing…</span>
                                      )}
                                      {!isCompleted && isQueued && !isProcessing && (
                                        <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded">Added</span>
                                      )}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => handleProcessEpisode(episode, podcast.podcast_name)}
                                    disabled={isProcessing || isCompleted}
                                    className="mt-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:bg-gray-400 transition text-sm"
                                  >
                                    {isCompleted ? 'Already Processed' : isProcessing ? 'Processing…' : 'Process This Episode (~2 min)'}
                                  </button>
                                </div>
                              );
                            })
                          )}
                          {eps.length > 0 && (
                            <div className="pt-2 flex items-center gap-2">
                              <button
                                onClick={() => setPageByPodcast(prev => ({ ...prev, [podcast.podcast_id]: Math.max(0, (prev[podcast.podcast_id] ?? 0) - 1) }))}
                                disabled={!canPrev}
                                className={`text-sm px-3 py-2 rounded ${canPrev ? 'bg-gray-100 hover:bg-gray-200' : 'bg-gray-200 text-gray-500 cursor-not-allowed'}`}
                              >
                                Previous 5
                              </button>
                              <span className="text-xs text-gray-600">Page {pageIndex + 1} / {Math.max(1, Math.ceil(eps.length / PAGE_SIZE))}</span>
                              <button
                                onClick={() => setPageByPodcast(prev => ({ ...prev, [podcast.podcast_id]: (prev[podcast.podcast_id] ?? 0) + 1 }))}
                                disabled={!canNext}
                                className={`text-sm px-3 py-2 rounded ${canNext ? 'bg-gray-100 hover:bg-gray-200' : 'bg-gray-200 text-gray-500 cursor-not-allowed'}`}
                              >
                                Next 5
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* Episodes section removed – episodes live within each podcast card */}

          {/* Recommendations */}
          {activeSection === 'recommendations' && (
          <div id="recommendations" className="bg-white rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-bold mb-4">📊 Your Recommendations</h2>
            {recommendations.length === 0 ? (
              <p className="text-gray-600">No recommendations yet. Process an episode to generate insights.</p>
            ) : (
              <div>
                {recommendations.map((rec, i) => (
                  <RecommendationCard
                    key={i}
                    recommendation={rec}
                    onRemove={(episodeId) => {
                      // remove locally and sync completed ids so podcast badges update
                      setRecommendations(prev => prev.filter(r => r.episode_id !== episodeId));
                      setCompletedEpisodeIds(prev => {
                        const next = new Set(prev);
                        next.delete(episodeId);
                        return next;
                      });
                    }}
                  />
                ))}
              </div>
            )}
          </div>
          )}
        </section>
      </div>
    </main>
  );
}
