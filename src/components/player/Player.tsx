"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PROGRESS_KEY, read, saveProgress, type Progress, type Saved } from "@/lib/library";

type Subtitle = { label: string; lang: string; url: string };
export type VideoSource = { id: number; label: string; video_url: string; kind?: "embed" | "file" };
type Props = { episodeId: number; url: string; sources?: VideoSource[]; subtitles: Subtitle[]; entry: Saved & { key: string } };

const youtubeId = (url: string) => url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];

export default function Player({ episodeId, url, sources = [], subtitles, entry }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewed = useRef(false);
  const lastSave = useRef(0);
  const attemptedSources = useRef<Set<number>>(new Set());
  const allSources = useMemo(() => [
    ...(url ? [{ id: 0, label: "Default source", video_url: url }] : []),
    ...sources.filter((source) => source.video_url && source.video_url !== url),
  ], [url, sources]);
  const [selectedId, setSelectedId] = useState(allSources[0]?.id ?? 0);
  const [embedState, setEmbedState] = useState<"loading" | "ready" | "slow" | "error">("loading");
  const [sourceConfirmed, setSourceConfirmed] = useState(false);
  const [audioType, setAudioType] = useState<"sub" | "dub">("sub");
  const languageSources = allSources.filter((source) => /\((Sub|Dub)\)$/i.test(source.label));
  const visibleSources = languageSources.length ? languageSources.filter((source) => source.label.toLowerCase().endsWith("(" + audioType + ")")) : allSources;
  const selected = visibleSources.find((source) => source.id === selectedId) ?? visibleSources[0] ?? allSources.find((source) => source.id === selectedId) ?? allSources[0];
  const activeUrl = selected?.video_url ?? "";
  const youtube = youtubeId(activeUrl);
  const vidlink = activeUrl.startsWith("https://vidlink.pro/");
  const isEmbed = selected?.kind === "embed" || Boolean(youtube) || vidlink;

  useEffect(() => {
    if (!visibleSources.some((source) => source.id === selectedId)) {
      attemptedSources.current.clear();
      setSourceConfirmed(false);
      setSelectedId(visibleSources[0]?.id ?? allSources[0]?.id ?? 0);
    }
  }, [allSources, selectedId, visibleSources]);

  useEffect(() => {
    if (!isEmbed || !activeUrl || !selected || sourceConfirmed) return;
    attemptedSources.current.add(selected.id);
    setEmbedState("loading");

    const slowTimer = window.setTimeout(() => {
      setEmbedState((state) => state === "loading" ? "slow" : state);
    }, 12000);

    // Cross-origin players do not expose reliable playback errors to this page.
    // Use a conservative timeout to try the next configured source automatically.
    const fallbackTimer = window.setTimeout(() => {
      const currentIndex = allSources.findIndex((source) => source.id === selected.id);
      const currentVisibleIndex = visibleSources.findIndex((source) => source.id === selected.id);
      const nextSource = visibleSources.slice(currentVisibleIndex + 1).find((source) => !attemptedSources.current.has(source.id));
      if (nextSource) {
        setSelectedId(nextSource.id);
      } else {
        setEmbedState("error");
      }
    }, 25000);

    return () => {
      window.clearTimeout(slowTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [activeUrl, allSources, isEmbed, selected, sourceConfirmed, visibleSources]);

  function countView() {
    if (viewed.current || episodeId < 1) return;
    viewed.current = true;
    fetch("/api/views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ episodeId }) }).catch(() => {});
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeUrl || isEmbed || !activeUrl.includes(".m3u8")) return;
    let destroy = () => {};
    let cancelled = false;
    import("hls.js").then(({ default: Hls }) => {
      if (cancelled) return;
      if (!Hls.isSupported()) {
        video.src = activeUrl;
        return;
      }
      const hls = new Hls();
      hls.loadSource(activeUrl);
      hls.attachMedia(video);
      destroy = () => hls.destroy();
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, [activeUrl, youtube, isEmbed]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
  }, [selectedId]);

  function save(force = false) {
    const video = videoRef.current;
    if (!video || !video.duration || (!force && Date.now() - lastSave.current < 5000)) return;
    lastSave.current = Date.now();
    saveProgress({ ...entry, time: video.currentTime, duration: video.duration, completed: video.currentTime / video.duration > 0.9, updatedAt: Date.now() });
  }

  function resume() {
    const video = videoRef.current;
    const old = read<Progress>(PROGRESS_KEY).find((p) => p.key === entry.key);
    if (video && old && !old.completed) video.currentTime = old.time;
  }

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 px-1">
        {languageSources.length > 0 && <select aria-label="Audio language" value={audioType} onChange={(event) => { const value = event.target.value as "sub" | "dub"; setAudioType(value); attemptedSources.current.clear(); setSourceConfirmed(false); const next = languageSources.find((source) => source.label.toLowerCase().endsWith("(" + value + ")")); if (next) setSelectedId(next.id); }} className="rounded bg-card px-3 py-2 text-sm"><option value="sub">Sub</option><option value="dub">Dub</option></select>}
        {visibleSources.length > 1 && <select aria-label="Server" value={selected?.id ?? 0} onChange={(event) => { attemptedSources.current.clear(); setSourceConfirmed(false); setSelectedId(Number(event.target.value)); }} className="max-w-full rounded bg-card px-3 py-2 text-sm">
          {visibleSources.map((source, index) => <option key={source.id} value={source.id}>Server {index + 1}</option>)}
        </select>}
      </div>
      {!activeUrl ? (
        <div className="flex aspect-video w-full items-center justify-center bg-black px-5 text-center">
          <div><p className="font-semibold text-white">Video not available</p><p className="mt-2 text-sm text-neutral-400">This title is listed, but no playable video source is currently available.</p></div>
        </div>
      ) : isEmbed ? (
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          <iframe key={activeUrl} src={vidlink || selected?.kind === "embed" ? activeUrl : `https://www.youtube-nocookie.com/embed/${youtube}`} title={`${entry.title} video player`} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="eager" onLoad={() => { countView(); }} onError={() => setEmbedState("slow")} referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full border-0 bg-black" />
          {!sourceConfirmed && embedState !== "error" && <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-3"><p className="rounded bg-black/80 px-3 py-2 text-center text-xs text-white">{embedState === "slow" ? "Still waiting. Trying the next source automatically in a moment." : "If playback starts, tap the button to keep this source."}</p><button type="button" onClick={() => { setSourceConfirmed(true); setEmbedState("ready"); }} className="rounded bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Video is playing — keep this source</button></div>}
          {embedState === "error" && <div className="absolute inset-x-0 bottom-0 p-3"><p className="rounded bg-black/80 px-3 py-2 text-center text-xs text-white">All configured sources were tried. Choose a source to retry.</p></div>}
          {(vidlink || selected?.kind === "embed") && <a href={activeUrl} target="_blank" rel="noopener noreferrer" className="absolute right-2 top-2 rounded bg-black/75 px-3 py-2 text-xs font-medium text-white underline underline-offset-2">Open player separately</a>}
        </div>
      ) : (
        <video key={activeUrl} ref={videoRef} src={activeUrl.includes(".m3u8") ? undefined : activeUrl} controls playsInline crossOrigin={subtitles.length ? "anonymous" : undefined} onLoadedMetadata={resume} onPlay={countView} onTimeUpdate={() => save()} onPause={() => save(true)} className="aspect-video w-full bg-black">
          {subtitles.map((subtitle) => <track key={subtitle.url} kind="subtitles" src={subtitle.url} srcLang={subtitle.lang} label={subtitle.label} />)}
        </video>
      )}
    </section>
  );
}
