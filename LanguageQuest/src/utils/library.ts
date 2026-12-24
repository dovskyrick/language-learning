import { Lesson, Manifest } from '../types';
import { parseLessonTitle } from './title';

/** One module (language + level) flattened out of the manifest. */
export interface ModuleRef {
  key: string;
  languageId: string;
  languageName: string;
  levelId: string;
  levelName: string;
  /** Human label such as "Greek · Module 1". */
  label: string;
  lessons: Lesson[];
}

export const makeModuleKey = (languageId: string, levelId: string) =>
  `${languageId}/${levelId}`;

/**
 * Cache key for a completed lesson. Lesson ids ("lesson01"…) repeat across
 * languages and modules, so progress must be scoped to its module.
 */
export const progressKey = (moduleKey: string, lessonId: string) =>
  `${moduleKey}::${lessonId}`;

export function flattenModules(manifest: Manifest): ModuleRef[] {
  const modules: ModuleRef[] = [];
  for (const language of manifest.languages) {
    for (const level of language.levels) {
      modules.push({
        key: makeModuleKey(language.id, level.id),
        languageId: language.id,
        languageName: language.name,
        levelId: level.id,
        levelName: level.name,
        label: `${language.name} · ${level.name}`,
        lessons: level.lessons,
      });
    }
  }
  return modules;
}

export function findModule(manifest: Manifest | null, key: string): ModuleRef | null {
  if (!manifest) return null;
  return flattenModules(manifest).find((module) => module.key === key) ?? null;
}

/** Lesson number for labels: "Lesson 3 · Names" -> "3", otherwise its position. */
export function lessonNumber(lesson: Lesson, index: number): string {
  const parsed = parseLessonTitle(lesson.title);
  return parsed ? parsed.number : String(index + 1);
}

/** Display name without the "Lesson N ·" prefix. */
export function lessonName(lesson: Lesson): string {
  const parsed = parseLessonTitle(lesson.title);
  return parsed ? parsed.name : lesson.title;
}
