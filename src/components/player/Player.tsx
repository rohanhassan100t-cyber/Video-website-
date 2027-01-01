"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PROGRESS_KEY, read, saveProgress, type Progress, type Saved } from "@/lib/library";

type Subtitle = { label: string; lang: string; url: string };
export type VideoSource = { id: number; label: string; video_url: string; kind?: "embed" | "file"; download_url?: string };
type Props = { episodeId: number; url: string; sources?: VideoSource[]; subtitles: Subtitle[]; entry: Saved & { key: string } };

const youtubeId = (url: string) => url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];

export default function Player({ episodeId, url, sources = [], subtitles, entry }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewed = useRef(false);
  const lastSave = useRef(0);
  const attemptedSources = useRef<Set<number>>(new Set());
  const embedFallbackTimer = useRef<number | null>(null);
  const allSources = useMemo(() => [
    ...(url ? [{ id: 0, label: "Default source", video_url: url }] : []),
    ...sources.filter((source) => source.video_url && source.video_url !== url),
  ], [url, sources]);
  const [selectedId, setSelectedId] = useState(allSources[0]?.id ?? 0);
  const [embedState, setEmbedState] = useState<"loading" | "ready" | "slow" | "error">("loading");
  const [audioType, setAudioType] = useState<"sub" | "dub">("sub");
  const languageSources = useMemo(() => allSources.filter((source) => /\((Sub|Dub)\)$/i.test(source.label)), [allSources]);
  const visibleSources = useMemo(() => languageSources.length ? languageSources.filter((source) => source.label.toLowerCase().endsWith("(" + audioType + ")")) : allSources, [allSources, audioType, languageSources]);
  const selected = visibleSources.find((source) => source.id === selectedId) ?? visibleSources[0] ?? allSources.find((source) => source.id === selectedId) ?? allSources[0];
  const activeUrl = selected?.video_url ?? "";
  const youtube = youtubeId(activeUrl);
  const vidlink = activeUrl.startsWith("https://vidlink.pro/");
  const isEmbed = selected?.kind === "embed" || Boolean(youtube) || vidlink;

  useEffect(() => {
    if (!visibleSources.some((source) => source.id === selectedId)) {
      attemptedSources.current.clear();
      setSelectedId(visibleSources[0]?.id ?? allSources[0]?.id ?? 0);
    }
  }, [allSources, selectedId, visibleSources]);

  const reportDiagnostic = useCallback((event: string, source = selected, detail = "") => {
    if (!source || episodeId < 1) return;
    let sourceHost = "unknown";
    try { sourceHost = new URL(source.video_url).hostname; } catch {}
    void fetch("/api/player-diagnostics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, episodeId, sourceLabel: source.label, sourceHost, detail }),
      keepalive: true,
    }).catch(() => {});
  }, [episodeId, selected]);

  const switchToNextSource = useCallback(() => {
    if (!selected) return;
    attemptedSources.current.add(selected.id);
    reportDiagnostic("source_failed", selected, "Source failed or timed out");
    const currentIndex = visibleSources.findIndex((source) => source.id === selected.id);
    const nextSource = visibleSources.slice(Math.max(0, currentIndex + 1)).find((source) => !attemptedSources.current.has(source.id))
      ?? visibleSources.find((source) => !attemptedSources.current.has(source.id));
    if (nextSource) {
      setEmbedState("loading");
      reportDiagnostic("source_fallback", nextSource, "Switching to next configured source");
      setSelectedId(nextSource.id);
    } else {
      reportDiagnostic("all_sources_failed", selected, "No remaining source available");
      setEmbedState("error");
    }
  }, [selected, visibleSources, reportDiagnostic]);

  useEffect(() => {
    if (!activeUrl || !selected) return;
    attemptedSources.current.add(selected.id);
    setEmbedState("loading");
    if (!isEmbed) return;
    const slowTimer = window.setTimeout(() => {
      setEmbedState((state) => state === "loading" ? "slow" : state);
      reportDiagnostic("embed_slow", selected, "Embed did not finish loading within 12 seconds");
    }, 12000);
    // Cross-origin iframe playback errors are not readable by browsers. This watchdog
    // detects a player document that never finishes loading; iframe onError handles
    // browser-reported failures immediately.
    embedFallbackTimer.current = window.setTimeout(() => switchToNextSource(), 25000);
    return () => {
      window.clearTimeout(slowTimer);
      if (embedFallbackTimer.current) window.clearTimeout(embedFallbackTimer.current);
      embedFallbackTimer.current = null;
    };
  }, [activeUrl, isEmbed, selected, switchToNextSource]);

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
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          reportDiagnostic("hls_fatal", selected, String(data.details || data.type || "Fatal HLS error"));
          switchToNextSource();
        }
      });
      hls.loadSource(activeUrl);
      hls.attachMedia(video);
      destroy = () => hls.destroy();
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, [activeUrl, youtube, isEmbed, switchToNextSource, reportDiagnostic, selected]);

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
      {!activeUrl ? (
        <div className="flex aspect-video w-full items-center justify-center bg-black px-5 text-center">
          <div><p className="font-semibold text-white">Video not available</p><p className="mt-2 text-sm text-neutral-400">This title is listed, but no playable video source is currently available.</p></div>
        </div>
      ) : isEmbed ? (
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          <iframe key={activeUrl} src={vidlink || selected?.kind === "embed" ? activeUrl : `https://www.youtube-nocookie.com/embed/${youtube}`} title={`${entry.title} video player`} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="eager" onLoad={() => { countView(); setEmbedState("ready"); if (embedFallbackTimer.current) window.clearTimeout(embedFallbackTimer.current); embedFallbackTimer.current = null; }} onError={() => { reportDiagnostic("video_error", selected, "Native video element error"); switchToNextSource(); }} referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full border-0 bg-black" />
          {(embedState === "loading" || embedState === "slow") && <div className="pointer-events-none absolute inset-x-0 bottom-0 p-2"><p className="mx-auto w-fit rounded bg-black/75 px-3 py-2 text-center text-xs text-white">{embedState === "slow" ? "Server slow. Automatically switching to the next server…" : "Connecting to server…"}</p></div>}
          {embedState === "error" && <div className="absolute inset-x-0 bottom-0 p-3"><div className="flex flex-wrap items-center justify-center gap-2 rounded bg-black/85 px-3 py-2 text-center text-xs text-white"><span>All configured sources were tried.</span><button type="button" onClick={() => { attemptedSources.current.clear(); const first = visibleSources[0] ?? allSources[0]; if (first) setSelectedId(first.id); setEmbedState("loading"); }} className="rounded-lg border border-white/20 px-3 py-1.5 font-semibold hover:bg-white/10">Retry</button></div></div>}
          {(vidlink || selected?.kind === "embed") && <a href={activeUrl} target="_blank" rel="noopener noreferrer" className="absolute right-2 top-2 rounded bg-black/75 px-3 py-2 text-xs font-medium text-white underline underline-offset-2">Open player separately</a>}
        </div>
      ) : (
        <video key={activeUrl} ref={videoRef} src={activeUrl.includes(".m3u8") ? undefined : activeUrl} controls playsInline crossOrigin={subtitles.length ? "anonymous" : undefined} onLoadedMetadata={resume} onError={() => { reportDiagnostic("video_error", selected, videoRef.current?.error?.message || "Native video playback error"); switchToNextSource(); }} onPlay={countView} onTimeUpdate={() => save()} onPause={() => save(true)} className="aspect-video w-full bg-black">
          {subtitles.map((subtitle) => <track key={subtitle.url} kind="subtitles" src={subtitle.url} srcLang={subtitle.lang} label={subtitle.label} />)}
        </video>
      )}
      {selected?.download_url && (
        <div className="flex justify-center pt-2">
          <a href={selected.download_url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/10 bg-card px-5 py-2.5 text-sm font-semibold text-white hover:border-brand/60">Download episode</a>
        </div>
      )}
      {languageSources.length > 0 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <span className="mr-1 text-xs font-medium text-neutral-400">Audio</span>
          {(["sub", "dub"] as const).map((value) => {
            const available = languageSources.some((source) => source.label.toLowerCase().endsWith("(" + value + ")"));
            return (
              <button
                key={value}
                type="button"
                disabled={!available}
                aria-pressed={audioType === value}
                onClick={() => {
                  setAudioType(value);
                  attemptedSources.current.clear();
                  setEmbedState("loading");
                  const next = languageSources.find((source) => source.label.toLowerCase().endsWith("(" + value + ")"));
                  if (next) setSelectedId(next.id);
                }}
                className={`min-w-20 rounded-full border px-5 py-2 text-sm font-semibold capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${audioType === value ? "border-brand bg-brand text-white shadow-lg shadow-brand/20" : "border-white/10 bg-card text-neutral-300 hover:border-brand/60"}`}
              >
                {value}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

    if (!selected) return;
    attemptedSources.current.add(selected.id);
    const currentIndex = visibleSources.findIndex((source) => source.id === selected.id);
    const nextSource = visibleSources.slice(Math.max(0, currentIndex + 1)).find((source) => !attemptedSources.current.has(source.id))
      ?? visibleSources.find((source) => !attemptedSources.current.has(source.id));
    if (nextSource) {
      setEmbedState("loading");
      setSelectedId(nextSource.id);
    } else {
      setEmbedState("error");
    }
  }, [selected, visibleSources]);

  useEffect(() => {
    if (!activeUrl || !selected) return;
    attemptedSources.current.add(selected.id);
    setEmbedState("loading");
    if (!isEmbed) return;
    const slowTimer = window.setTimeout(() => {
      setEmbedState((state) => state === "loading" ? "slow" : state);
    }, 12000);
    // Cross-origin iframe playback errors are not readable by browsers. This watchdog
    // detects a player document that never finishes loading; iframe onError handles
    // browser-reported failures immediately.
    embedFallbackTimer.current = window.setTimeout(() => switchToNextSource(), 25000);
    return () => {
      window.clearTimeout(slowTimer);
      if (embedFallbackTimer.current) window.clearTimeout(embedFallbackTimer.current);
      embedFallbackTimer.current = null;
    };
  }, [activeUrl, isEmbed, selected, switchToNextSource]);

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
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) switchToNextSource();
      });
      hls.loadSource(activeUrl);
      hls.attachMedia(video);
      destroy = () => hls.destroy();
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, [activeUrl, youtube, isEmbed, switchToNextSource]);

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
      {!activeUrl ? (
        <div className="flex aspect-video w-full items-center justify-center bg-black px-5 text-center">
          <div><p className="font-semibold text-white">Video not available</p><p className="mt-2 text-sm text-neutral-400">This title is listed, but no playable video source is currently available.</p></div>
        </div>
      ) : isEmbed ? (
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          <iframe key={activeUrl} src={vidlink || selected?.kind === "embed" ? activeUrl : `https://www.youtube-nocookie.com/embed/${youtube}`} title={`${entry.title} video player`} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="eager" onLoad={() => { countView(); setEmbedState("ready"); if (embedFallbackTimer.current) window.clearTimeout(embedFallbackTimer.current); embedFallbackTimer.current = null; }} onError={switchToNextSource} referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full border-0 bg-black" />
          {(embedState === "loading" || embedState === "slow") && <div className="pointer-events-none absolute inset-x-0 bottom-0 p-2"><p className="mx-auto w-fit rounded bg-black/75 px-3 py-2 text-center text-xs text-white">{embedState === "slow" ? "Server slow. Automatically switching to the next server…" : "Connecting to server…"}</p></div>}
          {embedState === "error" && <div className="absolute inset-x-0 bottom-0 p-3"><div className="flex flex-wrap items-center justify-center gap-2 rounded bg-black/85 px-3 py-2 text-center text-xs text-white"><span>All configured sources were tried.</span><button type="button" onClick={() => { attemptedSources.current.clear(); const first = visibleSources[0] ?? allSources[0]; if (first) setSelectedId(first.id); setEmbedState("loading"); }} className="rounded-lg border border-white/20 px-3 py-1.5 font-semibold hover:bg-white/10">Retry</button></div></div>}
          {(vidlink || selected?.kind === "embed") && <a href={activeUrl} target="_blank" rel="noopener noreferrer" className="absolute right-2 top-2 rounded bg-black/75 px-3 py-2 text-xs font-medium text-white underline underline-offset-2">Open player separately</a>}
        </div>
      ) : (
        <video key={activeUrl} ref={videoRef} src={activeUrl.includes(".m3u8") ? undefined : activeUrl} controls playsInline crossOrigin={subtitles.length ? "anonymous" : undefined} onLoadedMetadata={resume} onError={switchToNextSource} onPlay={countView} onTimeUpdate={() => save()} onPause={() => save(true)} className="aspect-video w-full bg-black">
          {subtitles.map((subtitle) => <track key={subtitle.url} kind="subtitles" src={subtitle.url} srcLang={subtitle.lang} label={subtitle.label} />)}
        </video>
      )}
      {selected?.download_url && (
        <div className="flex justify-center pt-2">
          <a href={selected.download_url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/10 bg-card px-5 py-2.5 text-sm font-semibold text-white hover:border-brand/60">Download episode</a>
        </div>
      )}
      {languageSources.length > 0 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <span className="mr-1 text-xs font-medium text-neutral-400">Audio</span>
          {(["sub", "dub"] as const).map((value) => {
            const available = languageSources.some((source) => source.label.toLowerCase().endsWith("(" + value + ")"));
            return (
              <button
                key={value}
                type="button"
                disabled={!available}
                aria-pressed={audioType === value}
                onClick={() => {
                  setAudioType(value);
                  attemptedSources.current.clear();
                  setEmbedState("loading");
                  const next = languageSources.find((source) => source.label.toLowerCase().endsWith("(" + value + ")"));
                  if (next) setSelectedId(next.id);
                }}
                className={`min-w-20 rounded-full border px-5 py-2 text-sm font-semibold capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${audioType === value ? "border-brand bg-brand text-white shadow-lg shadow-brand/20" : "border-white/10 bg-card text-neutral-300 hover:border-brand/60"}`}
              >
                {value}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
