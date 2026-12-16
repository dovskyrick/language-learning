FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    ffmpeg \
    espeak-ng \
    mbrola \
    mbrola-gr2 \
    mbrola-fr4 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY manifest.json /app/manifest.json
COPY AudioGeneration/package.json AudioGeneration/package-lock.json /app/AudioGeneration/
RUN cd /app/AudioGeneration && npm ci --no-audit --no-fund

COPY AudioGeneration /app/AudioGeneration
RUN chmod +x /app/AudioGeneration/docker-entrypoint.sh

ENV FFMPEG_BIN=/usr/bin/ffmpeg \
    TTS_CACHE_DIR=/data/tts-cache \
    COST_TRACKER_PATH=/data/cost-tracker.json \
    MANIFEST_PATH=/data/manifest.json \
    POLL_INTERVAL_MS=300000

ENTRYPOINT ["/app/AudioGeneration/docker-entrypoint.sh"]
CMD ["npm", "run", "remote:poller"]
