import {
  loadAgentDefinition,
  type LoadedAgentDefinition,
} from '../../agent/definition.js';

export type LoadedPlanningAgentDefinition = LoadedAgentDefinition;

export function loadPlanningAgentDefinition(
  startDir?: string,
): LoadedPlanningAgentDefinition {
  return loadAgentDefinition('planning', startDir);
}
