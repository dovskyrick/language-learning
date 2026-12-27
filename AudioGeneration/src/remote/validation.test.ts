import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'path';
import {
  buildRenderArgs,
  parseGenerationRequest,
  parseLessonNumbers,
  progressFor,
  robotVoiceFor,
  validateCurriculum,
} from './validation.js';

const base = {
  language: 'greek',
  module: 'module1',
  lessons: '1',
  upload: false,
  dryRun: false,
  preview: false,
  requester: 'admin@example.com',
};

test('parses a queued request and fills optional fields', () => {
  const req = parseGenerationRequest(base);
  assert.deepEqual(req, {
    language: 'greek',
    module: 'module1',
    lessons: '1',
    upload: false,
    dryRun: false,
    preview: false,
    requester: 'admin@example.com',
  });
  assert.equal(parseGenerationRequest({ ...base, dryRun: true }).dryRun, true);
  assert.equal(parseGenerationRequest({ ...base, lessons: 1 }).lessons, '1');
});

test('rejects malformed request fields and conflicting flags', () => {
  assert.throws(() => parseGenerationRequest({ ...base, language: '../evil' }), /language/);
  assert.throws(() => parseGenerationRequest({ ...base, module: 'module/1' }), /module/);
  assert.throws(() => parseGenerationRequest({ ...base, lessons: '1-2-3' }), /lessons/);
  assert.throws(() => parseGenerationRequest({ ...base, upload: 'yes' }), /boolean/);
  assert.throws(() => parseGenerationRequest({ ...base, upload: true, dryRun: true }), /cannot be combined/);
  assert.throws(() => parseGenerationRequest({ ...base, upload: true, preview: true }), /cannot be combined/);
});

test('lesson ranges validate against lesson count', () => {
  assert.deepEqual(parseLessonNumbers('all', 3), [1, 2, 3]);
  assert.deepEqual(parseLessonNumbers('2-3', 3), [2, 3]);
  assert.deepEqual(parseLessonNumbers('2', 3), [2]);
  assert.throws(() => parseLessonNumbers('0', 3), /1 to 3/);
  assert.throws(() => parseLessonNumbers('3-4', 3), /1 to 3/);
});

test('render arguments match the existing renderer flags', () => {
  assert.deepEqual(buildRenderArgs(parseGenerationRequest(base)), ['greek/module1', '1']);
  assert.deepEqual(
    buildRenderArgs(parseGenerationRequest({ ...base, lessons: 'all', dryRun: true })),
    ['greek/module1', 'all', '--dry-run'],
  );
  assert.deepEqual(
    buildRenderArgs(parseGenerationRequest({ ...base, lessons: '1-2', upload: true })),
    ['greek/module1', '1-2', '--upload'],
  );
});

test('validates baked-in curriculum and picks robot voices', () => {
  const batch = validateCurriculum(parseGenerationRequest({ ...base, lessons: '1-2' }), resolve('curriculum'));
  assert.equal(batch.config.language, 'greek');
  assert.deepEqual(batch.lessons, [1, 2]);
  assert.equal(batch.robotVoice, 'mb-gr2');
  assert.equal(robotVoiceFor('french'), 'mb-fr4');
  assert.equal(robotVoiceFor('italian'), 'mb-it3');
  assert.equal(robotVoiceFor('spanish'), 'mb-es1');
  assert.equal(robotVoiceFor('finnish'), 'fi');
  assert.equal(robotVoiceFor('danish'), 'da');
  assert.equal(robotVoiceFor('portuguese'), 'pt');
  assert.equal(robotVoiceFor('dutch'), 'nl');
  assert.equal(robotVoiceFor('turkish'), 'tr');
  assert.equal(robotVoiceFor('polish'), 'pl');
  assert.equal(robotVoiceFor('vietnamese'), 'vi');
  assert.equal(robotVoiceFor('indonesian'), 'id');
  assert.equal(robotVoiceFor('swedish'), 'sv');
  assert.equal(robotVoiceFor('czech'), 'cs');
  assert.equal(robotVoiceFor('norwegian'), 'nb');
  assert.equal(robotVoiceFor('romanian'), 'ro');
  assert.throws(
    () => validateCurriculum(parseGenerationRequest({ ...base, language: 'klingon' }), resolve('curriculum')),
    /fresh deploy/,
  );
});

test('progress clamps and rounds percentages', () => {
  assert.deepEqual(progressFor(10, 0, null), { totalLessons: 10, completedLessons: 0, currentLesson: null, percent: 0 });
  assert.deepEqual(progressFor(3, 2, 2), { totalLessons: 3, completedLessons: 2, currentLesson: 2, percent: 67 });
  assert.equal(progressFor(0, 1, null).completedLessons, 0);
});
