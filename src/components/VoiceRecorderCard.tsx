import { useAction, useMutation } from "convex/react";
import { Mic, Play, Square, Upload, Waves } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

interface VoiceRecorderCardProps {
  incidentId: Id<"incidents">;
  speaker: string;
  assemblyAiConfigured?: boolean;
}

export function VoiceRecorderCard({
  incidentId,
  speaker,
  assemblyAiConfigured,
}: VoiceRecorderCardProps) {
  const generateUploadUrl = useMutation(api.voiceStorage.generateUploadUrl);
  const transcribeVoiceUpdate = useAction(api.voice.transcribeVoiceUpdate);

  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function uploadAndTranscribe(blob: Blob, sampleScenario = false) {
    setBusy(true);
    setStatusMsg("Uploading audio to Convex Storage...");
    try {
      const postUrl = await generateUploadUrl({});
      const uploadRes = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": blob.type || "audio/wav" },
        body: blob,
      });
      if (!uploadRes.ok) {
        throw new Error(`Upload failed (${uploadRes.status})`);
      }
      const { storageId } = (await uploadRes.json()) as {
        storageId: Id<"_storage">;
      };

      setStatusMsg(
        assemblyAiConfigured
          ? "Transcribing with AssemblyAI..."
          : "Processing voice update & extracting actions..."
      );
      const result = await transcribeVoiceUpdate({
        incidentId,
        speaker,
        audioStorageId: storageId,
        sampleScenario,
      });
      setStatusMsg(
        result.mode === "assemblyai"
          ? `AssemblyAI live transcript saved (${result.actionsCount} action items).`
          : `Saved to Convex Storage & timeline (${result.actionsCount} actions extracted; demo fallback until ASSEMBLYAI_API_KEY is set).`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Voice upload failed"
      );
    } finally {
      setBusy(false);
    }
  }

  async function startRecording() {
    setStatusMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        void uploadAndTranscribe(blob, false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setStatusMsg(
        "Microphone unavailable — use Sample Voice Brief or upload an audio file."
      );
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  async function handleSampleBrief() {
    setBusy(true);
    setStatusMsg(
      assemblyAiConfigured
        ? "Running live AssemblyAI diarization on sample audio..."
        : "Fetching sample outage voice brief..."
    );
    try {
      if (assemblyAiConfigured) {
        const result = await transcribeVoiceUpdate({
          incidentId,
          speaker,
          audioUrl: "https://assembly.ai/wildfires.mp3",
          sampleScenario: true,
        });
        setStatusMsg(
          `AssemblyAI live transcript saved (${result.actionsCount} action item(s) extracted).`
        );
        setBusy(false);
        return;
      }
      const res = await fetch(
        `${import.meta.env.BASE_URL}sample-outage-brief.wav`
      );
      const blob = await res.blob();
      await uploadAndTranscribe(blob, true);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Failed to load sample audio"
      );
      setBusy(false);
    }
  }

  return (
    <div className="bg-[#111520] border border-[#1e2638] rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Waves className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-mono uppercase tracking-wider text-slate-200">
            Voice Briefing &amp; AssemblyAI Diarization
          </h3>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          {assemblyAiConfigured
            ? "Live AssemblyAI Key Connected"
            : "Demo Fallback Mode (Awaiting ASSEMBLYAI_API_KEY)"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!recording ? (
          <button
            type="button"
            disabled={busy}
            onClick={startRecording}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            Record Mic Update
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs animate-pulse cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
            Stop &amp; Transcribe
          </button>
        )}

        <button
          type="button"
          disabled={busy || recording}
          onClick={handleSampleBrief}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#1f2940] disabled:opacity-60 border border-[#2a354d] text-slate-100 text-xs cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 text-emerald-400" />
          Run Sample Voice Brief
        </button>

        <button
          type="button"
          disabled={busy || recording}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111520] hover:bg-[#182032] disabled:opacity-60 border border-[#1e2638] text-slate-300 text-xs cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          Upload Audio
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadAndTranscribe(file, false);
            e.target.value = "";
          }}
        />
      </div>

      {statusMsg && (
        <p className="text-xs font-mono text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-1.5">
          {statusMsg}
        </p>
      )}
    </div>
  );
}
