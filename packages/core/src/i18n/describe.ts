import type { AssignmentReason, PlanWarning } from "../organize.js";
import type { Translator } from "./index.js";

/** Human explanation of why a file landed in its group. */
export function describeReason(reason: AssignmentReason, { t }: Translator): string {
  return t(`reason.${reason}`);
}

export function describeWarning(warning: PlanWarning, { t }: Translator): string {
  switch (warning.code) {
    case "clock-not-synced":
      return t("warning.clock-not-synced", { count: warning.mediaCount, clock: warning.clock });
    case "operator-without-report":
      return t("warning.operator-without-report", { operator: warning.operatorId });
    case "unknown-operator":
      return t("warning.unknown-operator", { count: warning.mediaCount, operator: warning.operatorId });
  }
}
