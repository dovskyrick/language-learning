FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive

# Ubuntu multiverse carries mbrola and the Greek/French voice packages.
RUN echo "deb http://archive.ubuntu.com/ubuntu noble universe multiverse" > /etc/apt/sources.list.d/audio-extra.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    ffmpeg \
    espeak-ng \
    mbrola \
    mbrola-gr2 \
    mbrola-fr4 \
  && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
  && apt-get install -y --no-install-recommends nodejs \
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
