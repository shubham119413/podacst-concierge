/**
 * Simple file-based storage
 * Reads/writes JSON files for user config and processing status
 */

import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const USER_CONFIG_FILE = path.join(DATA_DIR, 'user_config.json');
const PROCESSING_STATUS_FILE = path.join(DATA_DIR, 'processing_status.json');

export interface UserConfig {
  user_id: string;
  career_goal: string;
  current_role: string;
  target_role?: string;
  llm_instructions?: {
    summary: string;
    day_to_day_actions: string;
    two_year_strategic_moves: string;
  };
  podcasts: Array<{
    podcast_id: string;
    podcast_name: string;
    rss_url: string;
    added_date: string;
    last_checked?: string;
    latest_seen_publish_date?: string;
  }>;
}

export interface ProcessingStatus {
  [episodeId: string]: {
    status: 'pending' | 'processing' | 'completed' | 'failed';
    started_at?: string;
    completed_at?: string;
    current_step?: string;
    progress?: number;
    error?: string;
    transcript_path?: string;
    transcript_filestore_id?: string;
    transcript_filestore_uploaded_at?: string;
    transcript_filestore_verified?: boolean;
    transcript_filestore_verify_error?: string;
    summary_path?: string;
    summary_filestore_id?: string;
    summary_filestore_uploaded_at?: string;
    summary_filestore_verified?: boolean;
    summary_filestore_verify_error?: string;
    recommendation_path?: string;
    recommendation_filestore_id?: string;
    recommendation_filestore_uploaded_at?: string;
    recommendation_filestore_verified?: boolean;
    recommendation_filestore_verify_error?: string;
  };
}

/**
 * Read user config
 */
export async function getUserConfig(): Promise<UserConfig> {
  try {
    const data = await fs.readFile(USER_CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    return ensureDefaults(parsed);
  } catch (error) {
    // Return default if file doesn't exist
    return ensureDefaults({
      user_id: 'demo_user',
      career_goal: '',
      current_role: '',
      podcasts: []
    } as UserConfig);
  }
}

function ensureDefaults(config: UserConfig): UserConfig {
  if (!config.llm_instructions) {
    config.llm_instructions = defaultInstructions();
  } else {
    const d = defaultInstructions();
    config.llm_instructions.summary = config.llm_instructions.summary ?? d.summary;
    config.llm_instructions.day_to_day_actions = config.llm_instructions.day_to_day_actions ?? d.day_to_day_actions;
    config.llm_instructions.two_year_strategic_moves = config.llm_instructions.two_year_strategic_moves ?? d.two_year_strategic_moves;
  }
  return config;
}

function defaultInstructions() {
  return {
    summary: 'Produce a crisp, factual summary with key takeaways for a product/career audience.',
    day_to_day_actions: 'Suggest 3–6 concrete, low-effort actions I can do this week based on the episode.',
    two_year_strategic_moves: 'Propose 2–4 moves that compound over ~2 years, with brief reasons.'
  };
}

/**
 * Save user config
 */
export async function saveUserConfig(config: UserConfig): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(USER_CONFIG_FILE, JSON.stringify(config, null, 2));
}

/**
 * Add podcast to user config
 */
export async function addPodcast(podcast: UserConfig['podcasts'][0]): Promise<void> {
  const config = await getUserConfig();
  
  // Check if podcast already exists
  const exists = config.podcasts.some(p => p.podcast_id === podcast.podcast_id);
  if (!exists) {
    config.podcasts.push(podcast);
    await saveUserConfig(config);
  }
}

/**
 * Remove a podcast from user config by id
 */
export async function removePodcast(podcastId: string): Promise<void> {
  const config = await getUserConfig();
  const next = config.podcasts.filter(p => p.podcast_id !== podcastId);
  if (next.length !== config.podcasts.length) {
    config.podcasts = next;
    await saveUserConfig(config);
  }
}

/**
 * Get processing status for all episodes
 */
export async function getProcessingStatus(): Promise<ProcessingStatus> {
  try {
    const data = await fs.readFile(PROCESSING_STATUS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    return {};
  }
}

/**
 * Get processing status for a specific episode
 */
export async function getEpisodeStatus(episodeId: string) {
  const statuses = await getProcessingStatus();
  return statuses[episodeId] || null;
}

/**
 * Update processing status for an episode
 */
export async function updateEpisodeStatus(
  episodeId: string,
  updates: Partial<ProcessingStatus[string]>
): Promise<void> {
  const statuses = await getProcessingStatus();
  
  statuses[episodeId] = {
    ...statuses[episodeId],
    ...updates,
  };
  
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(PROCESSING_STATUS_FILE, JSON.stringify(statuses, null, 2));
}

/**
 * Get all completed recommendations
 */
export async function getCompletedRecommendations() {
  const statuses = await getProcessingStatus();
  
  return Object.entries(statuses)
    .filter(([_, status]) => status.status === 'completed')
    .map(([episodeId, status]) => ({
      episode_id: episodeId,
      ...status
    }));
}

/**
 * Delete an episode's processing record entirely
 */
export async function deleteEpisodeRecord(episodeId: string): Promise<void> {
  const statuses = await getProcessingStatus();
  if (episodeId in statuses) {
    delete statuses[episodeId];
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(PROCESSING_STATUS_FILE, JSON.stringify(statuses, null, 2));
  }
}
