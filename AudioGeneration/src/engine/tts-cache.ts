/**
 * Bounded, frequency-aware disk cache for OpenAI TTS clips.
 * Cached clips are scored by hits / bytes, so frequently reused short clips
 * survive when the volume fills. All cache operations are best-effort:
 * a failed read, eviction, or write never stops audio generation.
 * Robot-voice clips never enter this cache; they are generated on the fly.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'fs';
import { join } from 'path';

interface CacheEntry {
  size: number;
  hits: number;
  lastUsed: number;
  createdAt: number;
}

interface CacheIndexFile {
  version: 1;
  entries: Record<string, CacheEntry>;
}

export interface TtsCacheOptions {
  maxBytes?: number;
  now?: () => number;
}

const CLIP_FILE = /^([a-f0-9]{16})\.mp3$/;

export class TtsCache {
  private indexPath: string;
  private entries: Record<string, CacheEntry> = {};
  private readonly maxBytes: number;
  private readonly now: () => number;

  constructor(private dir: string, options: TtsCacheOptions = {}) {
    this.maxBytes = options.maxBytes && options.maxBytes > 0 ? options.maxBytes : 0;
    this.now = options.now ?? (() => Date.now());
    this.indexPath = join(this.dir, '.tts-cache-index.json');
    this.load();
  }

  pathFor(key: string): string {
    return join(this.dir, `${key}.mp3`);
  }

  has(key: string): boolean {
    return existsSync(this.pathFor(key));
  }

  /** Return a cached clip path and record a cache hit, or null on a miss. */
  lookup(key: string): string | null {
    const path = this.pathFor(key);
    let stat;
    try {
      stat = statSync(path);
    } catch {
      if (this.entries[key]) {
        delete this.entries[key];
        this.save();
      }
      return null;
    }
    const existing = this.entries[key];
    const ts = this.now();
    this.entries[key] = {
      size: stat.size,
      hits: (existing?.hits ?? 0) + 1,
      lastUsed: ts,
      createdAt: existing?.createdAt ?? stat.mtimeMs ?? ts,
    };
    this.save();
    return path;
  }

  /** Best-effort store; returns true only when the clip was cached. */
  store(key: string, data: Buffer): boolean {
    try {
      mkdirSync(this.dir, { recursive: true });
      if (this.maxBytes > 0) {
        this.evictFor(data.length, key);
        if (this.totalBytes() + data.length > this.maxBytes) return false;
      }
      const path = this.pathFor(key);
      const tmp = `${path}.tmp-${process.pid}`;
      try {
        writeFileSync(tmp, data);
        renameSync(tmp, path);
      } catch (error) {
        rmSync(tmp, { force: true });
        throw error;
      }
      const ts = this.now();
      const existing = this.entries[key];
      this.entries[key] = {
        size: data.length,
        hits: existing?.hits ?? 1,
        lastUsed: ts,
        createdAt: existing?.createdAt ?? ts,
      };
      this.save();
      return true;
    } catch (error) {
      console.warn(`⚠️  Could not cache TTS clip (continuing without cache): ${error instanceof Error ? error.message : error}`);
      return false;
    }
  }

  remove(key: string): void {
    try {
      rmSync(this.pathFor(key), { force: true });
    } catch {
      // best effort
    }
    if (this.entries[key]) {
      delete this.entries[key];
      this.save();
    }
  }

  private totalBytes(): number {
    return Object.values(this.entries).reduce((sum, entry) => sum + entry.size, 0);
  }

  private score(entry: CacheEntry): number {
    return (entry.hits || 1) / Math.max(entry.size, 1);
  }

  private evictFor(incomingBytes: number, keepKey: string): void {
    if (this.maxBytes <= 0) return;
    let total = this.totalBytes();
    if (total + incomingBytes <= this.maxBytes) return;

    const candidates = Object.entries(this.entries)
      .filter(([key]) => key !== keepKey)
      .sort((a, b) => this.score(a[1]) - this.score(b[1]) || a[1].lastUsed - b[1].lastUsed);

    for (const [key, entry] of candidates) {
      if (total + incomingBytes <= this.maxBytes) break;
      try {
        rmSync(this.pathFor(key), { force: true });
      } catch {
        // best effort; entry is removed from the index anyway
      }
      delete this.entries[key];
      total -= entry.size;
    }
    this.save();
  }

  private load(): void {
    try {
      if (existsSync(this.indexPath)) {
        const parsed = JSON.parse(readFileSync(this.indexPath, 'utf-8')) as CacheIndexFile;
        if (parsed?.version === 1 && parsed.entries && typeof parsed.entries === 'object') {
          for (const [key, entry] of Object.entries(parsed.entries)) {
            if (!entry || typeof entry !== 'object') continue;
            this.entries[key] = {
              size: Number(entry.size) || 0,
              hits: Math.max(1, Number(entry.hits) || 1),
              lastUsed: Number(entry.lastUsed) || 0,
              createdAt: Number(entry.createdAt) || 0,
            };
          }
        }
      }
    } catch (error) {
      console.warn(`⚠️  Could not read TTS cache index; rebuilding it: ${error instanceof Error ? error.message : error}`);
      this.entries = {};
    }

    // Reconcile index with actual files: import pre-existing clips and drop missing entries.
    const files = new Set<string>();
    try {
      if (existsSync(this.dir)) {
        for (const name of readdirSync(this.dir)) {
          const match = name.match(CLIP_FILE);
          if (!match) continue;
          const key = match[1];
          const path = join(this.dir, name);
          try {
            const stat = statSync(path);
            files.add(key);
            if (!this.entries[key]) {
              this.entries[key] = {
                size: stat.size,
                hits: 1,
                lastUsed: stat.mtimeMs || this.now(),
                createdAt: stat.mtimeMs || this.now(),
              };
            } else {
              this.entries[key].size = stat.size;
            }
          } catch {
            // ignore unreadable file
          }
        }
      }
    } catch (error) {
      console.warn(`⚠️  Could not scan TTS cache directory: ${error instanceof Error ? error.message : error}`);
    }
    for (const key of Object.keys(this.entries)) {
      if (!files.has(key) && !existsSync(this.pathFor(key))) delete this.entries[key];
    }
    this.save();
  }

  private save(): void {
    try {
      mkdirSync(this.dir, { recursive: true });
      const tmp = `${this.indexPath}.tmp-${process.pid}`;
      const payload: CacheIndexFile = { version: 1, entries: this.entries };
      writeFileSync(tmp, JSON.stringify(payload, null, 2));
      renameSync(tmp, this.indexPath);
    } catch {
      // The cache index is an optimization; never fail a render over it.
    }
  }
}
