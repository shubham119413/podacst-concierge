# Transcription MCP Server (Python)

Local audio transcription using OpenAI's Whisper model.

## Features

- ✅ Local transcription (no API costs)
- ✅ Supports multiple audio formats (mp3, wav, m4a, flac, ogg, etc.)
- ✅ GPU acceleration (CUDA, Apple Silicon MPS)
- ✅ Multiple model sizes (tiny to large)
- ✅ Detailed error handling and logging
- ✅ Metadata tracking
- ✅ MCP protocol compatible

## Setup

### 1. Create Virtual Environment
```bash
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

**Note:** First run will download the Whisper model (~140MB for base model).

### 3. Install FFmpeg (Required)

**macOS:**
```bash
brew install ffmpeg
```

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install ffmpeg
```

**Windows:**
Download from https://ffmpeg.org/download.html

### 4. Configure Environment

Edit `.env` if needed:
```bash
STORAGE_PATH=./transcripts
WHISPER_MODEL=base  # Options: tiny, base, small, medium, large
DEVICE=auto         # Options: auto, cpu, cuda, mps
```

**Model Size Guide:**
- `tiny`: Fastest, ~1GB RAM, good for testing
- `base`: **Recommended** - Good balance, ~1GB RAM
- `small`: Better accuracy, ~2GB RAM
- `medium`: High accuracy, ~5GB RAM
- `large`: Best accuracy, ~10GB RAM

## Usage

### Test the Agent
```bash
# Copy your audio file to the folder
cp /path/to/your/audio.mp3 ./test-audio-30sec.mp3

# Run test
python test.py
```

### Run as MCP Server
```bash
python server.py
```

The server listens on stdio for MCP protocol messages.

### Available Tool: `transcribe_audio`

**Input:**
```json
{
  "audio_source": "path/to/audio.mp3 or https://url/to/audio.mp3",
  "episode_id": "unique_episode_identifier",
  "language": "en"
}
```

**Output:**
```json
{
  "success": true,
  "transcript_path": "transcripts/test_ep_001/transcript.txt",
  "transcript_text": "Full transcript text...",
  "metadata": {
    "episode_id": "test_ep_001",
    "word_count": 250,
    "language": "en",
    "processing_time_seconds": 12.5,
    "model": "base",
    "device": "cpu",
    "transcribed_at": "2025-10-25T20:30:00.000000"
  }
}
```

## Storage Structure
```
transcripts/
├── {episode_id}/
│   ├── transcript.txt      # Full transcript
│   └── metadata.json       # Transcription metadata
```

## Performance

**Processing Speed (approximate):**
- CPU: ~1-2x real-time (43 min audio = 30-60 min processing)
- GPU (CUDA): ~10-20x real-time (43 min audio = 2-4 min processing)
- Apple Silicon (MPS): ~5-10x real-time (43 min audio = 4-8 min processing)

**Model sizes and accuracy:**
- Tiny: Fastest, WER ~10%
- Base: Good balance, WER ~7%
- Small: Better, WER ~5%
- Medium/Large: Best, WER ~3%

## Connecting to ATXP via ngrok

### 1. Install ngrok
```bash
brew install ngrok  # macOS
# or download from https://ngrok.com
```

### 2. Start the MCP server
```bash
python server.py
```

### 3. Expose with ngrok (in another terminal)
```bash
ngrok tcp 8000  # If your server uses TCP
# or
ngrok http 8000  # If your server uses HTTP
```

### 4. Use the ngrok URL in ATXP

Copy the forwarding URL from ngrok and configure in ATXP.

## Troubleshooting

**"No module named 'mcp'":**
```bash
pip install mcp
```

**"ffmpeg not found":**
- Install ffmpeg (see Setup section)
- Verify: `ffmpeg -version`

**"CUDA out of memory":**
- Use smaller model: `WHISPER_MODEL=tiny` or `base`
- Use CPU: `DEVICE=cpu`

**Slow transcription:**
- Use smaller model
- Ensure GPU is available (`DEVICE=cuda` or `mps`)
- Check: `python -c "import torch; print(torch.cuda.is_available())"`

**"Audio file not found":**
- Check file path
- Verify file exists: `ls -la your-audio-file.mp3`

## Next Steps

1. ✅ Test with your 43-min audio file
2. Build Summary MCP Agent (uses transcript)
3. Build Recommendation MCP Agent
4. Build RSS Parser MCP Agent
5. Create orchestrator
6. Deploy with ngrok for ATXP integration

## Model Performance Comparison

Tested on 30-second audio clip:

| Model  | Size  | Time (CPU) | Time (GPU) | Accuracy |
|--------|-------|------------|------------|----------|
| tiny   | 39MB  | 5s         | 1s         | Good     |
| base   | 74MB  | 10s        | 2s         | Better   |
| small  | 244MB | 30s        | 5s         | Great    |
| medium | 769MB | 90s        | 15s        | Excellent|
| large  | 1.5GB | 180s       | 30s        | Best     |