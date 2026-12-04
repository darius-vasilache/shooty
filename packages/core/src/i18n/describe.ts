import type { AssignmentReason, PlanWarning } from "../organize.js";
import type { Translator } from "./index.js";

/** Human explanation of why a file landed in its group. */
export function describeReason(reason: AssignmentReason, { t }: Translator): string {
  return t(`reason.${reason}`);
}

/** How to show ids inside warnings; ids themselves never reach the user. */
export interface WarningLabels {
  operator?(operatorId: string): string;
  clock?(clockKey: string): string;
}

export function describeWarning(warning: PlanWarning, { t }: Translator, labels: WarningLabels = {}): string {
  switch (warning.code) {
    case "clock-not-synced":
      return t("warning.clock-not-synced", { count: warning.mediaCount, clock: labels.clock?.(warning.clock) ?? warning.clock });
    case "operator-without-report":
      return t("warning.operator-without-report", { operator: labels.operator?.(warning.operatorId) ?? warning.operatorId });
    case "unknown-operator":
      return t("warning.unknown-operator", {
        count: warning.mediaCount,
        operator: labels.operator?.(warning.operatorId) ?? warning.operatorId,
      });
  }
}
