#!/usr/bin/env python3
"""
Test script for transcription agent
Run with: python test.py
"""

import os
import sys
from pathlib import Path
from dotenv import load_dotenv

from agent import TranscriptionAgent, TranscriptionError

# Load environment
load_dotenv()

def test_transcription():
    """Test the transcription agent"""
    
    print("🧪 Testing Transcription Agent\n")
    print("=" * 60)
    
    # Initialize agent
    agent = TranscriptionAgent(
        model_size=os.getenv("WHISPER_MODEL", "base"),
        device=os.getenv("DEVICE", "auto"),
        storage_path=os.getenv("STORAGE_PATH", "./transcripts")
    )
    
    # Test configuration
    test_cases = [
        {
            "name": "Local Audio File Test",
            "audio_source": "./test-audio.mp3",  # Update with your file
            "episode_id": "test_ep_001",
            "language": "en"
        },
        # Add more test cases as needed
    ]
    
    for test_case in test_cases:
        print(f"\n{'=' * 60}")
        print(f"Test: {test_case['name']}")
        print(f"{'=' * 60}\n")
        
        # Check if file exists
        if not test_case['audio_source'].startswith(('http://', 'https://')):
            if not Path(test_case['audio_source']).exists():
                print(f"❌ TEST SKIPPED: Audio file not found")
                print(f"   Expected: {test_case['audio_source']}")
                print(f"   Please place your audio file and update test.py\n")
                continue
        
        try:
            result = agent.transcribe(
                audio_source=test_case['audio_source'],
                episode_id=test_case['episode_id'],
                language=test_case['language']
            )
            
            print("\n✅ TEST PASSED\n")
            print("Result:")
            print(f"  Success: {result['success']}")
            print(f"  Transcript path: {result['transcript_path']}")
            print(f"  Word count: {result['metadata']['word_count']}")
            print(f"  Language: {result['metadata']['language']}")
            print(f"  Processing time: {result['metadata']['processing_time_seconds']}s")
            
            # Show transcript preview
            if result.get('transcript_text'):
                preview = result['transcript_text'][:200]
                print(f"\n📝 Transcript Preview:")
                print(f"  {preview}...")
            
        except TranscriptionError as e:
            print("\n❌ TEST FAILED\n")
            print(f"Error: {e.message}")
            print(f"Episode ID: {e.episode_id}")
            print(f"Timestamp: {e.timestamp}")
            
        except Exception as e:
            print("\n❌ TEST FAILED (Unexpected Error)\n")
            print(f"Error: {e}")
    
    print(f"\n{'=' * 60}")
    print("Testing complete!")
    print(f"{'=' * 60}\n")


if __name__ == "__main__":
    try:
        test_transcription()
    except KeyboardInterrupt:
        print("\n\n👋 Test interrupted by user")
        sys.exit(0)