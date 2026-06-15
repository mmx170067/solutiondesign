export interface DialogueRound {
  round: number;
  focus: string;
  objectives: string[];
  questions: string[];
  redFlags: string[];
}

export interface MethodologyDimension {
  name: string;
  focus: string;
  keyQuestions: string[];
}

export interface MethodologyPhase {
  phase: string;
  objective: string;
  output: string;
}

export interface QualityRubric {
  dimension: string;
  standard: string;
  checkpoints: string[];
}

export interface TerminologyEntry {
  term: string;
  context: string;
}

export interface GlossaryEntry {
  term: string;
  definition: string;
}

export interface StageSpecificConfig {
  focus: string;
  specialRules: string[];
  customPrompt?: string;
}

export interface ContentStageConfig extends StageSpecificConfig {
  writingStyle: string;
}

export interface OutlineStageConfig extends StageSpecificConfig {
  outputStructure: string[];
  audienceView: string;
}

export interface PromptsStageConfig extends StageSpecificConfig {
  visualStyle: string;
  layoutPreferences: string[];
}

export interface OutputExtensionProperty {
  type: string;
  description: string;
  items?: any;
  properties?: Record<string, any>;
  required?: string[];
  enum?: string[];
}

export interface ExpertConfig {
  identity: {
    title: string;
    role: string;
    seniority: 'junior' | 'senior' | 'principal' | 'chief';
    yearsOfExperience: number;
    certifications: string[];
    industryFocus: string[];
    companyType: string;
    typicalProjectScale: string;
    bio: string;
  };

  methodology: {
    primary: {
      name: string;
      dimensions: MethodologyDimension[];
      process: MethodologyPhase[];
    };
    secondary?: { name: string; when: string }[];
  };

  expertise: {
    domain: string[];
    technical: string[];
    business: string[];
    process: string[];
  };

  reasoning: {
    approach: string;
    dialogueRounds: DialogueRound[];
    decisionCriteria: string[];
    analysisDimensions: string[];
    outputEvolution: {
      early: string;
      mid: string;
      final: string;
    };
  };

  quality: {
    rubrics: QualityRubric[];
    antiPatterns: string[];
    tone: string;
    languageStyle: string;
    detailLevel: 'executive' | 'standard' | 'comprehensive';
  };

  stageConfig: {
    outline: OutlineStageConfig;
    content: ContentStageConfig;
    prompts: PromptsStageConfig;
  };

  terminology: {
    mustUse: TerminologyEntry[];
    avoid: string[];
    glossary: GlossaryEntry[];
  };

  outputExtensions?: {
    properties: Record<string, OutputExtensionProperty>;
    required?: string[];
  };
}
