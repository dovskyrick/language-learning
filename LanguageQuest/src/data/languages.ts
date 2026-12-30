/**
 * Best-guess ranking of the 50 main languages by job-market demand.
 *
 * Order matters: index + 1 is the rank shown in the Library and documented in
 * `docs/top-50-languages-jobs.md`. Keep the two lists in sync.
 *
 * "Available" is decided at runtime from the manifest (`manifest.languages`),
 * not from this list. Anything in the list that is not in the manifest is shown
 * as "In the waiting list".
 */
export interface TopLanguage {
  rank: number;
  id: string;
  name: string;
  /** Other names or spellings used by the manifest or typed into search. */
  aliases: string[];
}

export const TOP_LANGUAGES: TopLanguage[] = [
  { rank: 1, id: 'english', name: 'English', aliases: ['en'] },
  { rank: 2, id: 'spanish', name: 'Spanish', aliases: ['espanol', 'castellano', 'es'] },
  { rank: 3, id: 'mandarin', name: 'Mandarin Chinese', aliases: ['mandarin', 'chinese', 'putonghua', 'zh'] },
  { rank: 4, id: 'french', name: 'French', aliases: ['francais', 'fr'] },
  { rank: 5, id: 'german', name: 'German', aliases: ['deutsch', 'de'] },
  { rank: 6, id: 'arabic', name: 'Arabic', aliases: ['msa', 'ar'] },
  { rank: 7, id: 'portuguese', name: 'Portuguese', aliases: ['portugues', 'pt'] },
  { rank: 8, id: 'japanese', name: 'Japanese', aliases: ['jp', 'ja'] },
  { rank: 9, id: 'korean', name: 'Korean', aliases: ['hangul', 'ko'] },
  { rank: 10, id: 'russian', name: 'Russian', aliases: ['ru'] },
  { rank: 11, id: 'hindi', name: 'Hindi', aliases: ['hi'] },
  { rank: 12, id: 'italian', name: 'Italian', aliases: ['italiano', 'it'] },
  { rank: 13, id: 'dutch', name: 'Dutch', aliases: ['nederlands', 'nl'] },
  { rank: 14, id: 'turkish', name: 'Turkish', aliases: ['turkce', 'tr'] },
  { rank: 15, id: 'polish', name: 'Polish', aliases: ['polski', 'pl'] },
  { rank: 16, id: 'vietnamese', name: 'Vietnamese', aliases: ['tieng viet', 'vi'] },
  { rank: 17, id: 'persian', name: 'Persian (Farsi)', aliases: ['persian', 'farsi', 'fa'] },
  { rank: 18, id: 'indonesian', name: 'Indonesian', aliases: ['bahasa indonesia', 'id'] },
  { rank: 19, id: 'thai', name: 'Thai', aliases: ['th'] },
  { rank: 20, id: 'cantonese', name: 'Cantonese', aliases: ['yue', 'zh hk'] },
  { rank: 21, id: 'hebrew', name: 'Hebrew', aliases: ['he'] },
  { rank: 22, id: 'swedish', name: 'Swedish', aliases: ['svenska', 'sv'] },
  { rank: 23, id: 'tagalog', name: 'Tagalog (Filipino)', aliases: ['tagalog', 'filipino', 'tl'] },
  { rank: 24, id: 'ukrainian', name: 'Ukrainian', aliases: ['uk'] },
  { rank: 25, id: 'czech', name: 'Czech', aliases: ['cestina', 'cs'] },
  { rank: 26, id: 'danish', name: 'Danish', aliases: ['dansk', 'da'] },
  { rank: 27, id: 'norwegian', name: 'Norwegian', aliases: ['norsk', 'no', 'nb'] },
  { rank: 28, id: 'finnish', name: 'Finnish', aliases: ['suomi', 'fi'] },
  { rank: 29, id: 'greek', name: 'Greek', aliases: ['ellinika', 'el'] },
  { rank: 30, id: 'romanian', name: 'Romanian', aliases: ['romana', 'ro'] },
  { rank: 31, id: 'hungarian', name: 'Hungarian', aliases: ['magyar', 'hu'] },
  { rank: 32, id: 'bengali', name: 'Bengali', aliases: ['bangla', 'bn'] },
  { rank: 33, id: 'urdu', name: 'Urdu', aliases: ['ur'] },
  { rank: 34, id: 'malay', name: 'Malay', aliases: ['bahasa melayu', 'ms'] },
  { rank: 35, id: 'swahili', name: 'Swahili', aliases: ['kiswahili', 'sw'] },
  { rank: 36, id: 'bulgarian', name: 'Bulgarian', aliases: ['bg'] },
  { rank: 37, id: 'croatian', name: 'Croatian', aliases: ['hrvatski', 'hr'] },
  { rank: 38, id: 'serbian', name: 'Serbian', aliases: ['sr'] },
  { rank: 39, id: 'slovak', name: 'Slovak', aliases: ['slovencina', 'sk'] },
  { rank: 40, id: 'tamil', name: 'Tamil', aliases: ['ta'] },
  { rank: 41, id: 'telugu', name: 'Telugu', aliases: ['te'] },
  { rank: 42, id: 'catalan', name: 'Catalan', aliases: ['catala', 'ca'] },
  { rank: 43, id: 'lithuanian', name: 'Lithuanian', aliases: ['lietuviu', 'lt'] },
  { rank: 44, id: 'latvian', name: 'Latvian', aliases: ['latviesu', 'lv'] },
  { rank: 45, id: 'estonian', name: 'Estonian', aliases: ['eesti', 'et'] },
  { rank: 46, id: 'slovenian', name: 'Slovenian', aliases: ['slovenscina', 'sl'] },
  { rank: 47, id: 'punjabi', name: 'Punjabi', aliases: ['pa'] },
  { rank: 48, id: 'marathi', name: 'Marathi', aliases: ['mr'] },
  { rank: 49, id: 'gujarati', name: 'Gujarati', aliases: ['gu'] },
  { rank: 50, id: 'amharic', name: 'Amharic', aliases: ['am'] },
];

/** Lowercase, strip Latin accents, and collapse punctuation to single spaces. */
export function normalizeLanguageText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** All searchable terms for a ranked language: id, display name and aliases. */
export function topLanguageTerms(language: TopLanguage): string[] {
  return [language.id, language.name, ...language.aliases].map(normalizeLanguageText);
}

/** Find the ranked entry matching a manifest language by id or name. */
export function matchTopLanguage(language: { id: string; name: string }): TopLanguage | undefined {
  const candidates = [language.id, language.name].map(normalizeLanguageText).filter(Boolean);
  return TOP_LANGUAGES.find((top) => {
    const terms = topLanguageTerms(top);
    return candidates.some((candidate) => terms.includes(candidate));
  });
}

/** True when every word of the query appears in at least one search term. */
export function matchesLanguageQuery(query: string, terms: string[]): boolean {
  const tokens = normalizeLanguageText(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = terms.join(' ');
  return tokens.every((token) => haystack.includes(token));
}
