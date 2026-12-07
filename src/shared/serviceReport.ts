export type JobStatus = "INPROGRESS" | "FINISH" | "COMPLETED" | "PENDING";

export interface ServiceReportTimeLogs {
  arrivalTime: string;
  leavingTime: string;
  mealBreakMinutes: number;
  totalTravelMinutes: number;
  actualWorkingMinutes: number;
}

export interface ServiceReportSignature {
  name: string;
  signatureUrl?: string;
  signatureDataUrl?: string;
}

export interface ServiceReportData {
  factFinding: string;
  actionTaken: string;
  jobStatus: JobStatus;
  timeLogs: ServiceReportTimeLogs;
  evaluationScore: number;
  improvementFeedback: string;
  signatures: {
    customer: ServiceReportSignature;
    serviceEngineer: ServiceReportSignature;
    supervisor: ServiceReportSignature;
  };
}

export function createDefaultServiceReportData(): ServiceReportData {
  return {
    factFinding: "",
    actionTaken: "",
    jobStatus: "COMPLETED",
    timeLogs: {
      arrivalTime: "",
      leavingTime: "",
      mealBreakMinutes: 0,
      totalTravelMinutes: 0,
      actualWorkingMinutes: 0,
    },
    evaluationScore: 10,
    improvementFeedback: "",
    signatures: {
      customer: { name: "" },
      serviceEngineer: { name: "" },
      supervisor: { name: "" },
    },
  };
}

/**
 * Calculates actual working minutes from HH:MM arrival and leaving times minus meal break.
 */
export function calculateActualWorkingMinutes(
  arrivalTime: string,
  leavingTime: string,
  mealBreakMinutes: number
): number {
  const parseMinutes = (hhmm: string): number | null => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
    if (!match) return null;
    const hours = Number(match[1]);
    const mins = Number(match[2]);
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    return hours * 60 + mins;
  };

  const start = parseMinutes(arrivalTime);
  const end = parseMinutes(leavingTime);
  if (start === null || end === null) return 0;

  let diff = end - start;
  if (diff < 0) {
    diff += 24 * 60;
  }
  const breakMins = Number.isFinite(mealBreakMinutes) ? Math.max(0, mealBreakMinutes) : 0;
  return Math.max(0, diff - breakMins);
}
