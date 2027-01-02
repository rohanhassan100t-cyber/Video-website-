"use client";

import { useState } from "react";

type MediaFile = { name: string; created_at?: string | null; metadata?: { size?: number; mimetype?: string } | null; url: string };

function formatBytes(bytes: number) {
  if (!bytes) return "Unknown size";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes, index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index++; }
  return `${value.toFixed(index ? 1 : 0)} ${units[index]}`;
}

export default function MediaManager({ files, totalBytes }: { files: MediaFile[]; totalBytes: number }) {
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState<"webp" | "avif">("webp");
  const [message, setMessage] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true); setMessage("Optimizing and uploading image…");
    try {
      const form = new FormData(); form.set("file", file); form.set("format", format);
      const response = await fetch("/api/admin/media-upload", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed");
      setMessage(`Uploaded as ${String(result.format).toUpperCase()} · ${formatBytes(result.size)} · URL copied below`);
      await navigator.clipboard?.writeText(result.url).catch(() => {});
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed");
    } finally { setBusy(false); }
  }
  async function captureFrame(file?: File) {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    try {
      const video = document.createElement("video");
      video.muted = true; video.preload = "metadata"; video.src = objectUrl;
      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error("Could not read this video file"));
      });
      video.currentTime = Math.min(10, Math.max(0, video.duration / 3));
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error("Could not capture a video frame"));
      });
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Frame export failed")), "image/webp", 0.88));
      await upload(new File([blob], `${file.name.replace(/\\.[^.]+$/, "")}-thumbnail.webp`, { type: "image/webp" }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Thumbnail generation failed");
    } finally { URL.revokeObjectURL(objectUrl); }
  }
  async function remove(path: string) {
    if (!window.confirm("Delete this media file? Existing pages using it may show a broken image.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/media-upload", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Delete failed");
      window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Delete failed");
    } finally { setBusy(false); }
  }
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#101624] p-5">
      <div><p className="text-xs text-slate-400">Tracked storage usage</p><p className="mt-1 text-2xl font-black text-white">{formatBytes(totalBytes)}</p><p className="mt-1 text-xs text-slate-500">{files.length} files in the media bucket</p></div>
      <div className="flex flex-wrap items-center gap-2"><label className="cursor-pointer rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold text-slate-300">Generate from video<input type="file" accept="video/*" disabled={busy} onChange={(event) => { void captureFrame(event.target.files?.[0]); event.currentTarget.value = ""; }} className="sr-only"/></label><select aria-label="Output image format" value={format} onChange={(event) => setFormat(event.target.value as "webp" | "avif")} disabled={busy} className="rounded-xl border border-white/10 bg-[#0b1120] px-3 py-3 text-sm text-white"><option value="webp">Convert to WebP</option><option value="avif">Convert to AVIF</option></select><label className={`cursor-pointer rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-[#071323] ${busy ? "pointer-events-none opacity-50" : ""}`}>{busy ? "Please wait…" : "Upload & optimize"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} className="sr-only"/></label></div>
    </div>
    {message && <p role="status" className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-3 text-sm text-cyan-200">{message}</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {files.map((file) => <article key={file.name} className="overflow-hidden rounded-2xl border border-white/10 bg-[#101624]">
        <div className="aspect-video bg-black"><img src={file.url} alt={file.name.replace(/\\.(webp|avif)$/i, "").replaceAll("-", " ")} loading="lazy" className="h-full w-full object-contain"/></div>
        <div className="space-y-2 p-3"><p className="truncate text-sm font-semibold text-white" title={file.name}>{file.name}</p><p className="text-xs text-slate-400">{formatBytes(Number(file.metadata?.size) || 0)} · {file.metadata?.mimetype || "image"}</p><div className="flex gap-2"><button type="button" onClick={() => void navigator.clipboard?.writeText(file.url)} className="flex-1 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300">Copy URL</button><button type="button" disabled={busy} onClick={() => void remove(file.name)} className="rounded-lg border border-red-500/20 px-3 py-2 text-xs font-semibold text-red-300 disabled:opacity-50">Delete</button></div></div>
      </article>)}
    </div>
    {files.length === 0 && <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-slate-400">No uploaded media yet. Upload a JPG, PNG, WebP or AVIF image to automatically compress and convert it to WebP.</div>}
  </section>;
}
