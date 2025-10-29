/**
 * Orchestrator - Chains all MCP agents together
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { updateEpisodeStatus, getEpisodeStatus } from './storage';
import { filestoreWriteNode, filestoreReadNode } from './filestore';

const execAsync = promisify(exec);

export interface EpisodeMetadata {
  title: string;
  podcast: string;
  episode_id: string;
}

export interface CareerPreference {
  goal: string;
  current_role: string;
  target_role?: string;
}

export class Orchestrator {
  private agentsDir: string;

  constructor() {
    // Assumes mcp-agents are in parent directory
    this.agentsDir = path.join(process.cwd(), '..');
  }

  /**
   * Re-evaluate recommendation using existing summary (skip transcription)
   */
  async reevaluateRecommendation(
    episodeId: string,
    careerPreference: CareerPreference,
    userId: string = 'demo_user'
  ) {
    // Load summary path from status
    const status = await getEpisodeStatus(episodeId);
    if (!status?.summary_path) {
      throw new Error('Missing summary for this episode. Process the episode first.');
    }

    // Mark as processing recommendation
    await updateEpisodeStatus(episodeId, {
      status: 'processing',
      current_step: 'recommendation',
      progress: 66
    });

    // Run recommendation using existing summary
    const recommendationPath = await this.recommend(status.summary_path, careerPreference, userId);

    // Upload recommedation JSON to filestore (best-effort)
    let recommendationFilestoreId: string | undefined;
    try {
      const recommendationDir = path.join(this.agentsDir, 'recommendation-mcp');
      const fullRec = await fs.readFile(path.join(recommendationDir, 'recommendations', recommendationPath), 'utf-8');
      const res = await filestoreWriteNode({ content: fullRec, contentType: 'application/json', fileExtension: 'json', makePublic: false });
      recommendationFilestoreId = res.filename;
    } catch (e) {
      console.warn('Filestore upload failed for recommendation (reevaluate):', (e as any)?.message || e);
    }

    // Update final status
    await updateEpisodeStatus(episodeId, {
      status: 'completed',
      current_step: 'recommendation',
      progress: 100,
      completed_at: new Date().toISOString(),
      recommendation_path: recommendationPath,
      recommendation_filestore_id: recommendationFilestoreId
    });

    return {
      success: true,
      episode_id: episodeId,
      recommendation_path: recommendationPath,
      recommendation_filestore_id: recommendationFilestoreId
    };
  }

  /**
   * Process a single episode through the full pipeline
   */
  async processEpisode(
    episodeId: string,
    audioUrl: string,
    episodeMetadata: EpisodeMetadata,
    careerPreference: CareerPreference
  ) {
    console.log(`📦 Orchestrator: Processing episode ${episodeId}`);

    try {
      // Update status: Starting
      await updateEpisodeStatus(episodeId, {
        status: 'processing',
        current_step: 'transcription',
        progress: 0,
        started_at: new Date().toISOString()
      });

      // Step 1: Transcription
      console.log('Step 1: Transcription...');
      const transcriptPath = await this.transcribe(audioUrl, episodeId);
      // Upload transcript to Filestore (best-effort)
      let transcriptFilestoreId: string | undefined;
      let transcriptUploadedAt: string | undefined;
      let transcriptVerified: boolean | undefined;
      let transcriptVerifyError: string | undefined;
      try {
        const transcriptionDir = path.join(this.agentsDir, 'transcription-mcp-python');
        const fullTranscript = await fs.readFile(path.join(transcriptionDir, transcriptPath), 'utf-8');
        const res = await filestoreWriteNode({ content: fullTranscript, contentType: 'text/plain', fileExtension: 'txt', makePublic: false });
        transcriptFilestoreId = res.filename;
        transcriptUploadedAt = new Date().toISOString();
        if (String(process.env.FILESTORE_VERIFY_UPLOADS).toLowerCase() === 'true') {
          try {
            const back = await filestoreReadNode(transcriptFilestoreId);
            transcriptVerified = back === fullTranscript;
            if (!transcriptVerified) transcriptVerifyError = 'mismatch after read';
          } catch (ve: any) {
            transcriptVerified = false;
            transcriptVerifyError = ve?.message || 'verify failed';
          }
        }
      } catch (e) {
        console.warn('Filestore upload failed for transcript:', (e as any)?.message || e);
      }
      
      await updateEpisodeStatus(episodeId, {
        current_step: 'transcription',
        progress: 33,
        transcript_path: transcriptPath,
        transcript_filestore_id: transcriptFilestoreId,
        transcript_filestore_uploaded_at: transcriptUploadedAt,
        transcript_filestore_verified: transcriptVerified,
        transcript_filestore_verify_error: transcriptVerifyError
      });

      // Step 2: Summary
      console.log('Step 2: Summary...');
      await updateEpisodeStatus(episodeId, {
        current_step: 'summarization',
        progress: 33
      });
      
      const summaryPath = await this.summarize(transcriptPath, episodeMetadata);
      // Upload summary JSON to Filestore
      let summaryFilestoreId: string | undefined;
      let summaryUploadedAt: string | undefined;
      let summaryVerified: boolean | undefined;
      let summaryVerifyError: string | undefined;
      try {
        const summaryDir = path.join(this.agentsDir, 'summary-mcp');
        const fullSummary = await fs.readFile(path.join(summaryDir, 'summaries', summaryPath), 'utf-8');
        const res = await filestoreWriteNode({ content: fullSummary, contentType: 'application/json', fileExtension: 'json', makePublic: false });
        summaryFilestoreId = res.filename;
        summaryUploadedAt = new Date().toISOString();
        if (String(process.env.FILESTORE_VERIFY_UPLOADS).toLowerCase() === 'true') {
          try {
            const back = await filestoreReadNode(summaryFilestoreId);
            // Basic check: JSON parse both
            JSON.parse(back); JSON.parse(fullSummary);
            summaryVerified = true;
          } catch (ve: any) {
            summaryVerified = false;
            summaryVerifyError = ve?.message || 'verify failed';
          }
        }
      } catch (e) {
        console.warn('Filestore upload failed for summary:', (e as any)?.message || e);
      }
      
      await updateEpisodeStatus(episodeId, {
        current_step: 'summarization',
        progress: 66,
        summary_path: summaryPath,
        summary_filestore_id: summaryFilestoreId,
        summary_filestore_uploaded_at: summaryUploadedAt,
        summary_filestore_verified: summaryVerified,
        summary_filestore_verify_error: summaryVerifyError
      });

      // Step 3: Recommendation
      console.log('Step 3: Recommendation...');
      await updateEpisodeStatus(episodeId, {
        current_step: 'recommendation',
        progress: 66
      });
      
      const recommendationPath = await this.recommend(
        summaryPath,
        careerPreference,
        'demo_user'
      );
      let recommendationFilestoreId: string | undefined;
      let recommendationUploadedAt: string | undefined;
      let recommendationVerified: boolean | undefined;
      let recommendationVerifyError: string | undefined;
      try {
        const recommendationDir = path.join(this.agentsDir, 'recommendation-mcp');
        const fullRec = await fs.readFile(path.join(recommendationDir, 'recommendations', recommendationPath), 'utf-8');
        const res = await filestoreWriteNode({ content: fullRec, contentType: 'application/json', fileExtension: 'json', makePublic: false });
        recommendationFilestoreId = res.filename;
        recommendationUploadedAt = new Date().toISOString();
        if (String(process.env.FILESTORE_VERIFY_UPLOADS).toLowerCase() === 'true') {
          try {
            const back = await filestoreReadNode(recommendationFilestoreId);
            JSON.parse(back); JSON.parse(fullRec);
            recommendationVerified = true;
          } catch (ve: any) {
            recommendationVerified = false;
            recommendationVerifyError = ve?.message || 'verify failed';
          }
        }
      } catch (e) {
        console.warn('Filestore upload failed for recommendation:', (e as any)?.message || e);
      }
      
      // Update status: Completed
      await updateEpisodeStatus(episodeId, {
        status: 'completed',
        current_step: 'recommendation',
        progress: 100,
        completed_at: new Date().toISOString(),
        recommendation_path: recommendationPath,
        recommendation_filestore_id: recommendationFilestoreId,
        recommendation_filestore_uploaded_at: recommendationUploadedAt,
        recommendation_filestore_verified: recommendationVerified,
        recommendation_filestore_verify_error: recommendationVerifyError
      });

      console.log('✅ Orchestrator: Processing complete!');

      return {
        success: true,
        episode_id: episodeId,
        recommendation_path: recommendationPath
      };

    } catch (error: any) {
      console.error('❌ Orchestrator: Processing failed:', error);
      
      await updateEpisodeStatus(episodeId, {
        status: 'failed',
        error: error.message
      });
      
      throw error;
    }
  }

  /**
   * Call transcription MCP agent (Python)
   */
  private async transcribe(audioUrl: string, episodeId: string): Promise<string> {
    const transcriptionDir = path.join(this.agentsDir, 'transcription-mcp-python');
    
    // Create a temporary Python script to call the agent
    const scriptPath = path.join(transcriptionDir, 'run_transcription.py');
    const script = `
import sys
import json
from agent import TranscriptionAgent

agent = TranscriptionAgent()
result = agent.transcribe(
    audio_source='${audioUrl}',
    episode_id='${episodeId}',
    language='en'
)
print(json.dumps(result))
`;

    await fs.writeFile(scriptPath, script);

    try {
      // Use quoted path to handle spaces
      const { stdout } = await execAsync(
        `cd "${transcriptionDir}" && source venv/bin/activate && python run_transcription.py`,
        { maxBuffer: 10 * 1024 * 1024 } // 10MB buffer
      );

      const result = JSON.parse(stdout);
      return result.transcript_path;
    } finally {
      // Cleanup
      await fs.unlink(scriptPath).catch(() => {});
    }
  }

  /**
   * Call summary MCP agent (Node.js)
   */
  private async summarize(transcriptPath: string, metadata: EpisodeMetadata): Promise<string> {
    const summaryDir = path.join(this.agentsDir, 'summary-mcp');
    const transcriptionDir = path.join(this.agentsDir, 'transcription-mcp-python');
    
    // Read transcript
    const fullTranscriptPath = path.join(transcriptionDir, transcriptPath);
    const transcript = await fs.readFile(fullTranscriptPath, 'utf-8');

    // Create temp script to call summary agent
    const outputFile = path.join(summaryDir, `output_${Date.now()}.json`);
    const tempScriptPath = path.join(summaryDir, `temp_${Date.now()}.js`);
    
    const tempScript = `
import { summaryAgent } from './agent.js';
import fs from 'fs/promises';

const transcript = ${JSON.stringify(transcript)};
const metadata = ${JSON.stringify(metadata)};

summaryAgent({
  transcript_text: transcript,
  episode_metadata: metadata
}).then(async result => {
  await fs.writeFile('${outputFile.replace(/'/g, "\\'")}', JSON.stringify(result));
  process.exit(0);
}).catch(error => {
  console.error('Summary error:', error);
  process.exit(1);
});
`;

    await fs.writeFile(tempScriptPath, tempScript);

    try {
      await execAsync(
        `cd "${summaryDir}" && node "${tempScriptPath}"`,
        { maxBuffer: 10 * 1024 * 1024, shell: '/bin/bash' }
      );

      const resultText = await fs.readFile(outputFile, 'utf-8');
      const result = JSON.parse(resultText);
      
      return result.summary_path;

    } finally {
      await fs.unlink(tempScriptPath).catch(() => {});
      await fs.unlink(outputFile).catch(() => {});
    }
  }

  /**
   * Call recommendation MCP agent (Node.js)
   */
  private async recommend(
    summaryPath: string,
    careerPreference: CareerPreference,
    userId: string
  ): Promise<string> {
    const recommendationDir = path.join(this.agentsDir, 'recommendation-mcp');
    const summaryDir = path.join(this.agentsDir, 'summary-mcp');
    
    // Read summary
    const fullSummaryPath = path.join(summaryDir, 'summaries', summaryPath);
    const summaryJson = await fs.readFile(fullSummaryPath, 'utf-8');
    const summary = JSON.parse(summaryJson);

    // Create temp script to call recommendation agent
    const outputFile = path.join(recommendationDir, `output_${Date.now()}.json`);
    const tempScriptPath = path.join(recommendationDir, `temp_${Date.now()}.js`);
    
    const tempScript = `
import { recommendationAgent } from './agent.js';
import fs from 'fs/promises';

const summary = ${JSON.stringify(summary)};
const careerPreference = ${JSON.stringify(careerPreference)};
const userId = ${JSON.stringify(userId)};

recommendationAgent({
  summary,
  career_preference: careerPreference,
  user_id: userId
}).then(async result => {
  await fs.writeFile('${outputFile.replace(/'/g, "\\'")}', JSON.stringify(result));
  process.exit(0);
}).catch(error => {
  console.error('Recommendation error:', error);
  process.exit(1);
});
`;

    await fs.writeFile(tempScriptPath, tempScript);

    try {
      await execAsync(
        `cd "${recommendationDir}" && node "${tempScriptPath}"`,
        { maxBuffer: 10 * 1024 * 1024, shell: '/bin/bash' }
      );

      const resultText = await fs.readFile(outputFile, 'utf-8');
      const result = JSON.parse(resultText);
      
      return result.recommendation_path;

    } finally {
      await fs.unlink(tempScriptPath).catch(() => {});
      await fs.unlink(outputFile).catch(() => {});
    }
  }
}
