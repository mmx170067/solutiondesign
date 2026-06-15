import type { ExpertConfig } from './expert-config.js';
import { visit_report } from './configs/visit_report.js';
import { opportunity_assessment } from './configs/opportunity_assessment.js';
import { solution_concept } from './configs/solution_concept.js';
import { bidding } from './configs/bidding.js';
import { presentation_script } from './configs/presentation_script.js';
import { clarification_letter } from './configs/clarification_letter.js';
import { quotation } from './configs/quotation.js';
import { detailed_design } from './configs/detailed_design.js';
import { implementation_plan } from './configs/implementation_plan.js';
import { acceptance_report } from './configs/acceptance_report.js';
import { project_initiation } from './configs/project_initiation.js';
import { project_summary } from './configs/project_summary.js';
import { feasibility_report } from './configs/feasibility_report.js';
import { ops_manual } from './configs/ops_manual.js';
import { emergency_plan } from './configs/emergency_plan.js';
export { renderStagePrompt, buildSchema, ANTI_FLUFF_RULES } from './renderer.js';
export type { ExpertConfig } from './expert-config.js';

export const EXPERT_CONFIGS: Record<string, ExpertConfig> = {
  visit_report,
  opportunity_assessment,
  solution_concept,
  bidding,
  presentation_script,
  clarification_letter,
  quotation,
  detailed_design,
  implementation_plan,
  acceptance_report,
  project_initiation,
  project_summary,
  feasibility_report,
  ops_manual,
  emergency_plan,
};

export function getExpertConfig(docType: string): ExpertConfig {
  return EXPERT_CONFIGS[docType] || EXPERT_CONFIGS.detailed_design;
}
