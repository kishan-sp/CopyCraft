export type SentenceRole = 'hook' | 'tension' | 'resolution' | 'proof' | 'neutral';

export type WritingMode = 'x' | 'blog' | 'pitch';
export type StudioMode = 'content' | 'jobs';

export interface SentenceAnalysis {
  id: string;
  text: string;
  wordCount: number;
  charCount: number;
  role: SentenceRole;
  leaks: string[];
  hasProof: boolean;
  hasTension: boolean;
  isMonotonous: boolean;
  tip?: string;
}

export interface PrePublishChecklist {
  strongHook: boolean;
  clearOutcome: boolean;
  tensionPivot: boolean;
  concreteProof: boolean;
  conciseWords: boolean;
  variedCadence: boolean;
  hasCta?: boolean;
  hasUrgency?: boolean;
  giveBeforeAsk?: boolean;
}

export interface AnalysisResult {
  sentences: SentenceAnalysis[];
  checklist: PrePublishChecklist;
  charCount: number;
  wordCount: number;
  readTimeSeconds: number;
  readingGrade: number;
  coachingChallenges: string[];
  soWhatChain?: string[];
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  jd: string;
  url?: string;
  source: 'saved' | 'remotive' | 'arbeitnow';
}

export interface ResumeChecklist {
  atsReadableHeaders: boolean;
  sweetSpotFit: boolean;
  noAiSlop: boolean;
  quantifiedImpact: boolean;
  proofOfAiSkills: boolean;
  variedCadence: boolean;
}

export interface XyzSuggestion {
  original: string;
  xyz: string;
}

export interface ResumeAnalysisResult {
  sentences: SentenceAnalysis[];
  checklist: ResumeChecklist;
  charCount: number;
  wordCount: number;
  readingGrade: number;
  keywordCoveragePercent: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  employerProblems: string[];
  metricQuestions: string[];
  xyzSuggestions: XyzSuggestion[];
  coachingChallenges: string[];
}
