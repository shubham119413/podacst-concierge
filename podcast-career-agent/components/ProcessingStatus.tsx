'use client';

import { useEffect, useState } from 'react';

interface ProcessingStatusProps {
  episodeId: string;
  onComplete?: () => void;
  compact?: boolean;
}

export default function ProcessingStatus({ episodeId, onComplete, compact = false }: ProcessingStatusProps) {
  const [status, setStatus] = useState<any>(null);

  useEffect(() => {
    // Poll for status updates
    const interval = setInterval(async () => {
      const response = await fetch(`/api/status?episode_id=${episodeId}`);
      const data = await response.json();
      
      setStatus(data);

      if (data.status === 'completed' || data.status === 'failed') {
        clearInterval(interval);
        if (data.status === 'completed' && onComplete) {
          onComplete();
        }
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(interval);
  }, [episodeId, onComplete]);

  if (!status) {
    return <div className="text-center py-4">Loading...</div>;
  }

  const getStepStatus = (step: string) => {
    if (!status.current_step) return 'pending';
    
    const steps = ['transcription', 'summarization', 'recommendation'];
    const currentIndex = steps.indexOf(status.current_step);
    const stepIndex = steps.indexOf(step);

    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'processing';
    return 'pending';
  };

  const getStepIcon = (stepStatus: string) => {
    if (stepStatus === 'completed') return '✅';
    if (stepStatus === 'processing') return '⏳';
    return '⏸️';
  };

  return (
    <div className={`bg-white rounded-lg shadow-lg ${compact ? 'p-4' : 'p-8'}`}>
      <h2 className={`${compact ? 'text-lg' : 'text-2xl'} font-bold mb-4`}>Processing Episode...</h2>

      {status.status === 'failed' && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <p className="text-red-800 font-semibold">Processing failed</p>
          <p className="text-red-600 text-sm">{status.error}</p>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-center gap-4">
          <span className={`${compact ? 'text-xl' : 'text-2xl'}`}>{getStepIcon(getStepStatus('transcription'))}</span>
          <div className="flex-1">
            <p className={`${compact ? 'text-sm' : 'text-base'} font-semibold`}>Step 1: Transcription</p>
            <p className="text-sm text-gray-600">Converting audio to text (~90 seconds)</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className={`${compact ? 'text-xl' : 'text-2xl'}`}>{getStepIcon(getStepStatus('summarization'))}</span>
          <div className="flex-1">
            <p className={`${compact ? 'text-sm' : 'text-base'} font-semibold`}>Step 2: Summary</p>
            <p className="text-sm text-gray-600">Extracting key topics and takeaways (~10 seconds)</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className={`${compact ? 'text-xl' : 'text-2xl'}`}>{getStepIcon(getStepStatus('recommendation'))}</span>
          <div className="flex-1">
            <p className={`${compact ? 'text-sm' : 'text-base'} font-semibold`}>Step 3: Career Recommendations</p>
            <p className="text-sm text-gray-600">Generating personalized advice (~5 seconds)</p>
          </div>
        </div>
      </div>

      {status.progress !== undefined && (
        <div className="mt-4">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-500"
              style={{ width: `${status.progress}%` }}
            />
          </div>
          <p className="text-sm text-gray-600 mt-2 text-center">{status.progress}% complete</p>
        </div>
      )}

      {status.status === 'completed' && (
        <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-3">
          <p className="text-green-800 font-semibold">✅ Processing complete!</p>
        </div>
      )}
    </div>
  );
}
