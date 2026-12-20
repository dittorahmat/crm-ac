import { apiPost, seg } from "./api";
import type { ServiceReportData } from "../../shared/serviceReport";

// Field execution operations behind the client adapter seam: the view
// supplies state, this module owns the call sequence.
export async function saveMeasurements(serviceItemId: string, m: {
  beforePressurePsi: number; afterPressurePsi: number; beforeAmpere: number;
  afterAmpere: number; beforeTempC: number; afterTempC: number;
}): Promise<void> {
  await apiPost(seg("service-items", serviceItemId, "measurements"), {
    ...m, notes: "Pembersihan evaporator tuntas, freon optimal.",
  });
}
export async function completeServiceOrder(args: {
  serviceOrderId: string; signatureDataUrl: string; signerName: string;
  serviceReport: ServiceReportData;
}): Promise<{ status: string }> {
  return apiPost<{ status: string }>(seg("orders", args.serviceOrderId, "complete"), {
    signatureDataUrl: args.signatureDataUrl,
    signerName: args.signerName,
    rating: args.serviceReport.evaluationScore,
    feedback: args.serviceReport.improvementFeedback || "Pekerjaan rapi dan tepat waktu.",
    serviceReport: args.serviceReport,
  });
}
