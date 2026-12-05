import { analyzeLocally } from './heuristics';
import { ResumeAnalysisResult } from './types';

const AI_SLOP_PATTERNS: { regex: RegExp; label: string }[] = [
  { regex: /\bspearheaded\b/gi, label: 'AI cliché ("spearheaded")' },
  { regex: /\bcross-functional\b/gi, label: 'AI cliché ("cross-functional")' },
  { regex: /\boperational excellence\b/gi, label: 'AI cliché ("operational excellence")' },
  { regex: /\bresults-driven\b/gi, label: 'AI cliché ("results-driven")' },
  { regex: /\bproven track record\b/gi, label: 'AI cliché ("proven track record")' },
  { regex: /\bpassionate about\b/gi, label: 'Filler ("passionate about")' },
  { regex: /\bthought leader\b/gi, label: 'Buzzword ("thought leader")' },
  { regex: /\b(synergized|orchestrated|championed|streamlined)\b/gi, label: 'Stiff AI verb — use plain spoken English' }
];

const STOPWORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'all', 'also', 'among', 'and', 'any', 'are', 'around',
  'because', 'been', 'before', 'being', 'below', 'between', 'both', 'build', 'building', 'business',
  'can', 'company', 'could', 'create', 'creating', 'data', 'day', 'degree', 'deliver', 'design',
  'develop', 'developing', 'development', 'drive', 'each', 'ensure', 'environment', 'etc', 'experience',
  'fast', 'for', 'from', 'full', 'good', 'great', 'grow', 'growth', 'have', 'help', 'helping', 'high',
  'highly', 'ideal', 'impact', 'including', 'industry', 'into', 'job', 'just', 'key', 'knowledge',
  'large', 'lead', 'leading', 'learn', 'like', 'looking', 'make', 'making', 'manage', 'management',
  'may', 'more', 'most', 'must', 'need', 'needs', 'new', 'not', 'now', 'only', 'opportunity', 'other',
  'our', 'out', 'over', 'own', 'part', 'people', 'plus', 'position', 'preferred', 'problem', 'problems',
  'process', 'product', 'products', 'project', 'projects', 'proven', 'provide', 'quality', 'related',
  'remote', 'required', 'requirements', 'responsibilities', 'role', 'roles', 'same', 'scale', 'seek',
  'seeking', 'services', 'should', 'skills', 'solutions', 'some', 'someone', 'strong', 'such', 'support',
  'system', 'systems', 'team', 'teams', 'technical', 'technologies', 'technology', 'than', 'that', 'the',
  'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'time', 'tools',
  'understand', 'understanding', 'use', 'used', 'using', 'very', 'want', 'way', 'well', 'what', 'when',
  'where', 'which', 'while', 'who', 'will', 'with', 'within', 'without', 'work', 'working', 'world',
  'would', 'year', 'years', 'you', 'your'
]);

const AI_PROOF_REGEX = /\b(ai|llm|gpt|claude|gemini|rag|agent|automation|ml|machine learning|python|prompt|workflow)\b/i;
const LINK_REGEX = /(https?:\/\/\S+|\b(github|gitlab|linkedin|notion|docs\.google)\.com\S*)/i;
const METRIC_REGEX = /(\b\d+(\.\d+)?%|\$\d+(\.\d+)?|\b\d+[kKmMbB]\b|\b\d+\+?\s*(users|customers|ms|seconds|minutes|hours|days|weeks|months|x|fold|accuracy|latency|repos|projects|clients|tickets|leads)\b)/i;

export function extractJdKeywords(jdText: string, userSkills: string[] = []): string[] {
  if (!jdText.trim()) return [];
  const freq = new Map<string, number>();

  // Prioritize explicit user skills that appear in the JD
  const jdLower = jdText.toLowerCase();
  const explicitMatches: string[] = [];
  for (const skill of userSkills) {
    const clean = skill.trim();
    if (clean && jdLower.includes(clean.toLowerCase())) {
      explicitMatches.push(clean);
    }
  }

  const tokens = jdText.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || [];
  for (const tok of tokens) {
    const clean = tok.replace(/^[.-]+|[.-]+$/g, '');
    if (clean.length < 3 || STOPWORDS.has(clean)) continue;
    freq.set(clean, (freq.get(clean) || 0) + 1);
  }

  const ranked = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .slice(0, 18);

  const combined = new Set<string>([...explicitMatches, ...ranked]);
  return Array.from(combined).slice(0, 20);
}

export function scoreSkillsMatch(text: string, skills: string[]): { matched: string[]; percent: number } {
  const cleanSkills = skills.map(s => s.trim()).filter(Boolean);
  if (!text.trim() || cleanSkills.length === 0) return { matched: [], percent: 0 };
  const lower = text.toLowerCase();
  const matched = cleanSkills.filter(skill => lower.includes(skill.toLowerCase()));
  return {
    matched,
    percent: Math.round((matched.length / cleanSkills.length) * 100)
  };
}

export function analyzeResumeLocally(
  resumeText: string,
  jdText: string,
  userSkills: string[] = []
): ResumeAnalysisResult {
  const base = analyzeLocally(resumeText, 'pitch');
  const trimmed = resumeText.trim();
  const isBlank = trimmed.length === 0;

  let slopCount = 0;
  const sentences = base.sentences.map(s => {
    const slopLeaks: string[] = [];
    for (const pattern of AI_SLOP_PATTERNS) {
      if (pattern.regex.test(s.text)) {
        slopLeaks.push(pattern.label);
        slopCount++;
      }
    }
    return {
      ...s,
      leaks: Array.from(new Set([...s.leaks, ...slopLeaks]))
    };
  });

  // Rule #1: ATS Readable Headers (Experience before Education)
  const expIdx = trimmed.search(/\bexperience\b/i);
  const eduIdx = trimmed.search(/\beducation\b/i);
  const hasSkillsHeader = /\bskills\b/i.test(trimmed);
  const atsReadableHeaders =
    !isBlank &&
    expIdx !== -1 &&
    hasSkillsHeader &&
    (eduIdx === -1 || expIdx < eduIdx);

  // Rule #2: Keyword Mapping (40-59% sweet spot; >80% risks stuffing)
  const jdKeywords = extractJdKeywords(jdText, userSkills);
  const resumeLower = trimmed.toLowerCase();
  const matchedKeywords = jdKeywords.filter(kw => resumeLower.includes(kw.toLowerCase()));
  const missingKeywords = jdKeywords.filter(kw => !resumeLower.includes(kw.toLowerCase()));
  const keywordCoveragePercent =
    jdKeywords.length > 0 ? Math.round((matchedKeywords.length / jdKeywords.length) * 100) : 0;

  const sweetSpotFit =
    !isBlank &&
    jdKeywords.length > 0 &&
    keywordCoveragePercent >= 40 &&
    keywordCoveragePercent <= 79;

  // Rule #4 & #5
  const quantifiedImpact = !isBlank && METRIC_REGEX.test(trimmed);
  const proofOfAiSkills = !isBlank && AI_PROOF_REGEX.test(trimmed) && LINK_REGEX.test(trimmed);

  const challenges: string[] = [];
  if (isBlank) {
    challenges.push('Paste your Master Resume or raw experience bullets to evaluate against the target JD.');
  } else {
    if (!atsReadableHeaders) {
      challenges.push('ATS Rule #1: Use standard headers ("Experience", "Skills") and place Experience above Education.');
    }
    if (jdKeywords.length > 0) {
      if (keywordCoveragePercent < 40) {
        challenges.push(`Low JD alignment (${keywordCoveragePercent}%). Map real experience to missing terms: ${missingKeywords.slice(0, 4).join(', ')}.`);
      } else if (keywordCoveragePercent >= 80) {
        challenges.push(`Over-stuffing risk (${keywordCoveragePercent}% coverage). Keep only keywords you can defend in an interview (40–59% is optimal).`);
      }
    }
    if (slopCount > 0) {
      challenges.push(`Detected ${slopCount} generic AI cliché${slopCount > 1 ? 's' : ''}. Replace with plain spoken language you would say in an interview.`);
    }
    if (!quantifiedImpact) {
      challenges.push('Rule #4: No measurable impact found. Add time saved, speed, scale, or % metrics using Google XYZ (X by Y via Z).');
    }
    if (!proofOfAiSkills) {
      challenges.push('Rule #5: Add tangible proof of AI skills (first bullet or Projects) with an inspectable GitHub/doc link.');
    }
  }

  return {
    sentences,
    checklist: {
      atsReadableHeaders,
      sweetSpotFit,
      noAiSlop: !isBlank && slopCount === 0,
      quantifiedImpact,
      proofOfAiSkills,
      variedCadence: base.checklist.variedCadence
    },
    charCount: base.charCount,
    wordCount: base.wordCount,
    readingGrade: base.readingGrade,
    keywordCoveragePercent,
    matchedKeywords,
    missingKeywords,
    employerProblems: [],
    metricQuestions: [],
    xyzSuggestions: [],
    coachingChallenges: challenges.slice(0, 3)
  };
}

