import React, { useRef, useState } from "react";
import { Clock, ClipboardList, Star, PenTool } from "lucide-react";
import {
  calculateActualWorkingMinutes,
  type JobStatus,
  type ServiceReportData,
} from "../../shared/serviceReport";

interface ServiceReportFormProps {
  value: ServiceReportData;
  onChange: (next: ServiceReportData) => void;
}

const JOB_STATUSES: JobStatus[] = ["INPROGRESS", "FINISH", "COMPLETED", "PENDING"];
const EVALUATION_SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

interface MiniSignaturePadProps {
  label: string;
  name: string;
  onNameChange: (name: string) => void;
  onSignatureChange: (dataUrl?: string) => void;
}

function MiniSignaturePad({
  label,
  name,
  onNameChange,
  onSignatureChange,
}: MiniSignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);

  const getCoords = (
    e: React.MouseEvent | React.TouchEvent,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const start = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setDrawing(true);
    const { x, y } = getCoords(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
  };

  const move = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stop = () => {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      onSignatureChange(canvas.toDataURL("image/png"));
    }
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    onSignatureChange(undefined);
  };

  return (
    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
          <PenTool className="w-3.5 h-3.5 text-blue-600" />
          {label}
        </span>
        <button
          type="button"
          onClick={clear}
          className="min-h-[48px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-red-600 hover:bg-red-50 text-xs font-semibold"
        >
          Hapus
        </button>
      </div>
      <input
        type="text"
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        placeholder={`Nama ${label}`}
        className="w-full min-h-[48px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-500"
      />
      <div className="bg-white border border-slate-300 rounded-xl overflow-hidden">
        <canvas
          ref={canvasRef}
          width={480}
          height={120}
          onMouseDown={start}
          onMouseMove={move}
          onMouseUp={stop}
          onMouseLeave={stop}
          onTouchStart={start}
          onTouchMove={move}
          onTouchEnd={stop}
          className="w-full h-24 touch-none cursor-crosshair bg-white"
        />
      </div>
    </div>
  );
}

export function ServiceReportForm({ value, onChange }: ServiceReportFormProps) {
  const updateTimeLogs = (
    patch: Partial<ServiceReportData["timeLogs"]>
  ) => {
    const nextLogs = { ...value.timeLogs, ...patch };
    if (
      patch.arrivalTime !== undefined ||
      patch.leavingTime !== undefined ||
      patch.mealBreakMinutes !== undefined
    ) {
      const computed = calculateActualWorkingMinutes(
        nextLogs.arrivalTime,
        nextLogs.leavingTime,
        nextLogs.mealBreakMinutes
      );
      if (computed > 0) {
        nextLogs.actualWorkingMinutes = computed;
      }
    }
    onChange({ ...value, timeLogs: nextLogs });
  };

  return (
    <div className="space-y-5 pt-2 border-t border-slate-200">
      <div className="flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-blue-600" />
        <h4 className="text-sm font-bold text-slate-900">Service Report</h4>
      </div>

      {/* Fact Finding & Action Taken */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Fact Finding / Current Situation
          </label>
          <textarea
            rows={3}
            value={value.factFinding}
            onChange={(e) => onChange({ ...value, factFinding: e.target.value })}
            placeholder="Temuan kondisi unit saat pemeriksaan..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Action Taken
          </label>
          <textarea
            rows={3}
            value={value.actionTaken}
            onChange={(e) => onChange({ ...value, actionTaken: e.target.value })}
            placeholder="Tindakan perbaikan / perawatan yang dilakukan..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
      </div>

      {/* Job Status */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
          Job Status
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {JOB_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => onChange({ ...value, jobStatus: status })}
              className={`min-h-[48px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                value.jobStatus === status
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Time Logs */}
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <Clock className="w-3.5 h-3.5 text-blue-600" />
          Time Logs
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Arrival
            </label>
            <input
              type="time"
              value={value.timeLogs.arrivalTime}
              onChange={(e) => updateTimeLogs({ arrivalTime: e.target.value })}
              className="w-full min-h-[48px] px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Leaving
            </label>
            <input
              type="time"
              value={value.timeLogs.leavingTime}
              onChange={(e) => updateTimeLogs({ leavingTime: e.target.value })}
              className="w-full min-h-[48px] px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Meal Break (min)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={value.timeLogs.mealBreakMinutes}
              onChange={(e) =>
                updateTimeLogs({ mealBreakMinutes: Number(e.target.value) || 0 })
              }
              className="w-full min-h-[48px] px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Total Travel (min)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={value.timeLogs.totalTravelMinutes}
              onChange={(e) =>
                updateTimeLogs({ totalTravelMinutes: Number(e.target.value) || 0 })
              }
              className="w-full min-h-[48px] px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Actual Working (min)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              value={value.timeLogs.actualWorkingMinutes}
              onChange={(e) =>
                updateTimeLogs({ actualWorkingMinutes: Number(e.target.value) || 0 })
              }
              className="w-full min-h-[48px] px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Customer Performance Evaluation (1-10) + Improvement Feedback */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <Star className="w-3.5 h-3.5 text-amber-500" />
          Customer Performance Evaluation (1 - 10)
        </div>
        <div className="flex flex-wrap gap-2">
          {EVALUATION_SCORES.map((score) => (
            <button
              key={score}
              type="button"
              onClick={() => onChange({ ...value, evaluationScore: score })}
              className={`min-w-[48px] min-h-[48px] rounded-xl text-xs font-bold border transition-colors ${
                value.evaluationScore === score
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {score}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Improvement Feedback
          </label>
          <textarea
            rows={2}
            value={value.improvementFeedback}
            onChange={(e) =>
              onChange({ ...value, improvementFeedback: e.target.value })
            }
            placeholder="Catatan evaluasi & masukan perbaikan dari Customer..."
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>
      </div>

      {/* Service Engineer & Supervisor Signatures */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <MiniSignaturePad
          label="Service Engineer"
          name={value.signatures.serviceEngineer.name}
          onNameChange={(name) =>
            onChange({
              ...value,
              signatures: {
                ...value.signatures,
                serviceEngineer: { ...value.signatures.serviceEngineer, name },
              },
            })
          }
          onSignatureChange={(signatureDataUrl) =>
            onChange({
              ...value,
              signatures: {
                ...value.signatures,
                serviceEngineer: {
                  ...value.signatures.serviceEngineer,
                  signatureDataUrl,
                },
              },
            })
          }
        />
        <MiniSignaturePad
          label="Supervisor"
          name={value.signatures.supervisor.name}
          onNameChange={(name) =>
            onChange({
              ...value,
              signatures: {
                ...value.signatures,
                supervisor: { ...value.signatures.supervisor, name },
              },
            })
          }
          onSignatureChange={(signatureDataUrl) =>
            onChange({
              ...value,
              signatures: {
                ...value.signatures,
                supervisor: { ...value.signatures.supervisor, signatureDataUrl },
              },
            })
          }
        />
      </div>
    </div>
  );
}
