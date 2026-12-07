import { calculateRiskDistribution, type RiskCategoryDistribution } from "../domain/risk-distribution";
import { findRiskRows, type RiskDistributionFilters } from "../infrastructure/risk-distribution-repository";

export type GetRiskDistributionFilters = RiskDistributionFilters;

/**
 * Application use case: fetches risks registered in APRs for the given obra/project,
 * and calculates the 3-category distribution.
 */
export async function getRiskDistribution(filters?: GetRiskDistributionFilters): Promise<RiskCategoryDistribution[]> {
  try {
    return calculateRiskDistribution(await findRiskRows(filters));
  } catch (err) {
    console.warn("getRiskDistribution failed or database unavailable:", err);
    return calculateRiskDistribution([]);
  }
}
