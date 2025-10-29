"""
Transcription Agent - Core Logic
Uses OpenAI Whisper model for local transcription
"""

import os
import json
import time
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, Optional
import logging

import whisper
import torch

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class TranscriptionAgent:
    """Agent for transcribing audio files using Whisper"""
    
    def __init__(
        self,
        model_size: str = "base",
        device: str = "auto",
        storage_path: str = "./transcripts"
    ):
        """
        Initialize the transcription agent
        
        Args:
            model_size: Whisper model size (tiny, base, small, medium, large)
            device: Device to run on (auto, cpu, cuda, mps)
            storage_path: Path to store transcripts
        """
        self.model_size = model_size
        self.storage_path = Path(storage_path)
        self.storage_path.mkdir(parents=True, exist_ok=True)
        
        # Determine device
        if device == "auto":
            if torch.cuda.is_available():
                self.device = "cuda"
            elif torch.backends.mps.is_available():
                self.device = "mps"  # Apple Silicon
            else:
                self.device = "cpu"
        else:
            self.device = device
            
        logger.info(f"🎤 Initializing Whisper model: {model_size}")
        logger.info(f"   Device: {self.device}")
        
        # Load Whisper model
        try:
            self.model = whisper.load_model(model_size, device=self.device)
            logger.info(f"✅ Whisper model loaded successfully")
        except Exception as e:
            logger.error(f"❌ Failed to load Whisper model: {e}")
            raise
    
    def transcribe(
        self,
        audio_source: str,
        episode_id: str,
        language: str = "en",
        **kwargs
    ) -> Dict[str, Any]:
        """
        Transcribe audio file
        
        Args:
            audio_source: Path to audio file or URL
            episode_id: Unique identifier for this episode
            language: Language code (en, es, fr, etc.)
            **kwargs: Additional Whisper parameters
            
        Returns:
            Dict with transcript and metadata
        """
        # Validate inputs
        self._validate_inputs(audio_source, episode_id, language)
        
        logger.info(f"\n🎯 Transcription Agent: Processing episode {episode_id}")
        logger.info(f"   Audio source: {audio_source}")
        logger.info(f"   Language: {language}")
        
        start_time = time.time()
        
        try:
            # Transcribe audio
            logger.info(f"🎤 Starting transcription...")
            
            result = self.model.transcribe(
                audio_source,
                language=language,
                verbose=False,
                **kwargs
            )
            
            transcript_text = result["text"].strip()
            detected_language = result.get("language", language)
            
            # Calculate metrics
            word_count = len(transcript_text.split())
            duration = time.time() - start_time
            
            logger.info(f"✅ Transcription complete!")
            logger.info(f"   Duration: {duration:.2f}s")
            logger.info(f"   Words: {word_count}")
            logger.info(f"   Detected language: {detected_language}")
            
            # Save to storage
            transcript_path, metadata_path = self._save_transcript(
                episode_id=episode_id,
                transcript_text=transcript_text,
                audio_source=audio_source,
                language=detected_language,
                word_count=word_count,
                processing_time=duration,
                segments=result.get("segments", [])
            )
            
            # Return result
            return {
                "success": True,
                "transcript_path": str(transcript_path),
                "metadata_path": str(metadata_path),
                "transcript_text": transcript_text,
                "metadata": {
                    "episode_id": episode_id,
                    "audio_source": audio_source,
                    "word_count": word_count,
                    "language": detected_language,
                    "processing_time_seconds": round(duration, 2),
                    "model": self.model_size,
                    "device": self.device,
                    "transcribed_at": datetime.utcnow().isoformat()
                }
            }
            
        except Exception as e:
            logger.error(f"❌ Transcription failed: {e}")
            raise TranscriptionError(
                message=str(e),
                episode_id=episode_id,
                audio_source=audio_source
            )
    
    def _save_transcript(
        self,
        episode_id: str,
        transcript_text: str,
        audio_source: str,
        language: str,
        word_count: int,
        processing_time: float,
        segments: list
    ) -> tuple[Path, Path]:
        """Save transcript and metadata to storage"""
        
        # Create episode directory
        episode_dir = self.storage_path / episode_id
        episode_dir.mkdir(parents=True, exist_ok=True)
        
        # Save transcript
        transcript_path = episode_dir / "transcript.txt"
        with open(transcript_path, 'w', encoding='utf-8') as f:
            f.write(transcript_text)
        
        logger.info(f"💾 Saved transcript: {transcript_path}")
        
        # Save metadata
        metadata = {
            "episode_id": episode_id,
            "audio_source": audio_source,
            "transcribed_at": datetime.utcnow().isoformat(),
            "word_count": word_count,
            "language": language,
            "processing_time_seconds": round(processing_time, 2),
            "model": self.model_size,
            "device": self.device,
            "transcript_path": str(transcript_path),
            "segments_count": len(segments)
        }
        
        metadata_path = episode_dir / "metadata.json"
        with open(metadata_path, 'w', encoding='utf-8') as f:
            json.dump(metadata, f, indent=2)
        
        logger.info(f"💾 Saved metadata: {metadata_path}")
        
        return transcript_path, metadata_path
    
    def _validate_inputs(
        self,
        audio_source: str,
        episode_id: str,
        language: str
    ):
        """Validate input parameters"""
        
        if not audio_source:
            raise ValueError("audio_source is required")
        
        if not episode_id:
            raise ValueError("episode_id is required")
        
        # Validate episode_id format
        if not episode_id.replace('-', '').replace('_', '').isalnum():
            raise ValueError(
                "episode_id must contain only alphanumeric characters, "
                "dashes, and underscores"
            )
        
        # Validate language code (basic check)
        if len(language) != 2:
            raise ValueError("language must be a 2-letter ISO 639-1 code")
        
        # Check if audio file exists (if local path)
        if not audio_source.startswith(('http://', 'https://')):
            audio_path = Path(audio_source)
            if not audio_path.exists():
                raise FileNotFoundError(f"Audio file not found: {audio_source}")


class TranscriptionError(Exception):
    """Custom exception for transcription errors"""
    
    def __init__(self, message: str, episode_id: str, audio_source: str):
        self.message = message
        self.episode_id = episode_id
        self.audio_source = audio_source
        self.timestamp = datetime.utcnow().isoformat()
        
        super().__init__(self.message)
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert error to dictionary"""
        return {
            "success": False,
            "error": self.message,
            "code": "TRANSCRIPTION_ERROR",
            "episode_id": self.episode_id,
            "audio_source": self.audio_source,
            "timestamp": self.timestamp
        }