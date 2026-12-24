import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { TtsCache } from './tts-cache.js';

const tempDir = () => mkdtempSync(join(tmpdir(), 'tts-cache-'));

test('stores and looks up clips, tracking hits in the persisted index', () => {
  const dir = tempDir();
  try {
    const cache = new TtsCache(dir, { maxBytes: 1000, now: () => 100 });
    const data = Buffer.from('audio-bytes');
    assert.equal(cache.store('aaaaaaaaaaaaaaaa', data), true);
    assert.equal(cache.has('aaaaaaaaaaaaaaaa'), true);
    const path = cache.lookup('aaaaaaaaaaaaaaaa');
    assert.equal(path, join(dir, 'aaaaaaaaaaaaaaaa.mp3'));
    assert.ok(existsSync(path!));

    const reloaded = new TtsCache(dir, { maxBytes: 1000 });
    assert.equal(reloaded.lookup('aaaaaaaaaaaaaaaa'), path);
    assert.equal(JSON.parse(readFileSync(join(dir, '.tts-cache-index.json'), 'utf-8')).entries.aaaaaaaaaaaaaaaa.hits, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('evicts the lowest frequency-per-byte clip first', () => {
  const dir = tempDir();
  try {
    const cache = new TtsCache(dir, { maxBytes: 250, now: () => 10 });
    cache.store('aaaaaaaaaaaaaaaa', Buffer.alloc(100, 1)); // 1 hit / 100 bytes
    cache.store('bbbbbbbbbbbbbbbb', Buffer.alloc(100, 2)); // frequent: 5 hits / 100 bytes
    for (let i = 0; i < 4; i++) cache.lookup('bbbbbbbbbbbbbbbb');
    assert.equal(cache.store('cccccccccccccccc', Buffer.alloc(100, 3)), true);

    assert.equal(cache.has('aaaaaaaaaaaaaaaa'), false, 'cold large clip evicted');
    assert.equal(cache.has('bbbbbbbbbbbbbbbb'), true, 'frequent clip kept');
    assert.equal(cache.has('cccccccccccccccc'), true, 'new clip stored');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('does not break when a clip cannot fit or cache writes fail', () => {
  const dir = tempDir();
  try {
    const tiny = new TtsCache(dir, { maxBytes: 10 });
    assert.equal(tiny.store('aaaaaaaaaaaaaaaa', Buffer.alloc(100)), false);
    assert.equal(tiny.has('aaaaaaaaaaaaaaaa'), false);

    const broken = new TtsCache('/dev/null/not-a-dir', { maxBytes: 100 });
    assert.equal(broken.store('bbbbbbbbbbbbbbbb', Buffer.from('x')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('imports pre-existing mp3 clips into the index and tolerates bad index JSON', () => {
  const dir = tempDir();
  try {
    writeFileSync(join(dir, 'dddddddddddddddd.mp3'), Buffer.alloc(50));
    writeFileSync(join(dir, '.tts-cache-index.json'), '{broken');
    const cache = new TtsCache(dir, { maxBytes: 100 });
    assert.equal(cache.has('dddddddddddddddd'), true);
    const path = cache.lookup('dddddddddddddddd');
    assert.equal(path, join(dir, 'dddddddddddddddd.mp3'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
