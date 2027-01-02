"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PROGRESS_KEY, read, saveProgress, type Progress, type Saved } from "@/lib/library";

type Subtitle = { label: string; lang: string; url: string };
export type VideoSource = { id: number; label: string; video_url: string; kind?: "embed" | "file"; download_url?: string };
type Props = {
  episodeId: number; animeId: number; episodeNumber: number; url: string;
  sources?: VideoSource[]; subtitles: Subtitle[]; entry: Saved & { key: string };
  nextEpisodeUrl?: string; introStart?: number | null; introEnd?: number | null;
  outroStart?: number | null; outroEnd?: number | null;
};

const youtubeId = (url: string) => url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];

export default function Player({
  episodeId, animeId, episodeNumber, url, sources = [], subtitles, entry,
  nextEpisodeUrl, introStart, introEnd, outroStart, outroEnd,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<import("hls.js").default | null>(null);
  const viewed = useRef(false);
  const lastSave = useRef(0);
  const attemptedSources = useRef<Set<number>>(new Set());
  const embedFallbackTimer = useRef<number | null>(null);
  const nextTimer = useRef<number | null>(null);
  const [selectedId, setSelectedId] = useState(sources[0]?.id ?? 0);
  const [embedState, setEmbedState] = useState<"loading" | "ready" | "slow" | "error">("loading");
  const [audioType, setAudioType] = useState<"sub" | "dub">("sub");
  const [quality, setQuality] = useState("-1");
  const [qualityOptions, setQualityOptions] = useState<{ value: string; label: string }[]>([]);
  const [speed, setSpeed] = useState("1");
  const [subtitleTrack, setSubtitleTrack] = useState("-1");
  const [audioTrack, setAudioTrack] = useState("0");
  const [theater, setTheater] = useState(false);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [reportState, setReportState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [playbackTime, setPlaybackTime] = useState(0);

  const allSources = useMemo(() => [
    ...(url ? [{ id: 0, label: "Episode source", video_url: url }] : []),
    ...sources.filter((source) => source.video_url && source.video_url !== url),
  ], [url, sources]);
  const languageSources = useMemo(() => allSources.filter((source) => /\((Sub|Dub)\)$/i.test(source.label)), [allSources]);
  const visibleSources = useMemo(() => languageSources.length
    ? languageSources.filter((source) => source.label.toLowerCase().endsWith("(" + audioType + ")"))
    : allSources, [allSources, audioType, languageSources]);
  const selected = visibleSources.find((source) => source.id === selectedId) ?? visibleSources[0] ?? allSources.find((source) => source.id === selectedId) ?? allSources[0];
  const activeUrl = selected?.video_url ?? "";
  const youtube = youtubeId(activeUrl);
  const vidlink = activeUrl.startsWith("https://vidlink.pro/");
  const isEmbed = selected?.kind === "embed" || Boolean(youtube) || vidlink;

  const reportDiagnostic = useCallback((event: string, source = selected, detail = "") => {
    if (!source || episodeId < 1) return;
    void fetch("/api/player-diagnostics", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, episodeId, sourceLabel: source.label, sourceHost: (() => { try { return new URL(source.video_url).hostname; } catch { return "unknown"; } })(), detail }),
      keepalive: true,
    }).catch(() => {});
  }, [episodeId, selected]);

  const switchToNextSource = useCallback(() => {
    if (!selected) return;
    attemptedSources.current.add(selected.id);
    reportDiagnostic("source_failed", selected, "Source failed or timed out");
    const index = visibleSources.findIndex((source) => source.id === selected.id);
    const next = visibleSources.slice(Math.max(0, index + 1)).find((source) => !attemptedSources.current.has(source.id))
      ?? visibleSources.find((source) => !attemptedSources.current.has(source.id));
    if (next) {
      setEmbedState("loading");
      reportDiagnostic("source_fallback", next, "Automatic failover");
      setSelectedId(next.id);
    } else {
      reportDiagnostic("all_sources_failed", selected, "No remaining source available");
      setEmbedState("error");
    }
  }, [selected, visibleSources, reportDiagnostic]);

  useEffect(() => {
    if (!visibleSources.some((source) => source.id === selectedId)) {
      attemptedSources.current.clear();
      setSelectedId(visibleSources[0]?.id ?? allSources[0]?.id ?? 0);
    }
  }, [allSources, selectedId, visibleSources]);

  useEffect(() => {
    if (!activeUrl || !selected || !isEmbed) return;
    attemptedSources.current.add(selected.id);
    setEmbedState("loading");
    const slow = window.setTimeout(() => {
      setEmbedState((state) => state === "loading" ? "slow" : state);
      reportDiagnostic("embed_slow", selected, "Embed is taking longer than expected");
    }, 12000);
    embedFallbackTimer.current = window.setTimeout(switchToNextSource, 25000);
    return () => {
      window.clearTimeout(slow);
      if (embedFallbackTimer.current) window.clearTimeout(embedFallbackTimer.current);
      embedFallbackTimer.current = null;
    };
  }, [activeUrl, isEmbed, selected, reportDiagnostic, switchToNextSource]);

  const countView = useCallback(() => {
    if (viewed.current || episodeId < 1) return;
    viewed.current = true;
    void fetch("/api/views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ episodeId }) }).catch(() => {});
  }, [episodeId]);

  const saveCurrentProgress = useCallback((force = false) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0 || (!force && Date.now() - lastSave.current < 8000)) return;
    lastSave.current = Date.now();
    const completed = video.currentTime / video.duration >= 0.9;
    const progress: Progress = { ...entry, key: `${animeId}:${episodeNumber}`, time: video.currentTime, duration: video.duration, completed, updatedAt: Date.now() };
    saveProgress(progress);
    void fetch("/api/playback-progress", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ animeId, episodeId: Math.max(0, episodeId), episodeNumber, positionSeconds: Math.floor(video.currentTime), durationSeconds: Math.floor(video.duration), completed }),
      keepalive: force,
    }).catch(() => {});
  }, [animeId, episodeId, episodeNumber, entry]);

  const resumePlayback = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    let time = 0;
    try {
      const response = await fetch(`/api/playback-progress?animeId=${animeId}`, { cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        if (data.progress && Number(data.progress.episode_number) === episodeNumber && !data.progress.completed) time = Number(data.progress.position_seconds) || 0;
      }
    } catch {}
    if (!time) {
      const old = read<Progress>(PROGRESS_KEY).find((p) => p.key === `${animeId}:${episodeNumber}` && !p.completed);
      if (old) time = old.time;
    }
    if (time > 5 && Number.isFinite(video.duration) && time < video.duration - 5) video.currentTime = time;
    setProgressLoaded(true);
  }, [animeId, episodeNumber]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeUrl || isEmbed) return;
    let cancelled = false;
    let destroy = () => {};
    if (activeUrl.includes(".m3u8")) {
      import("hls.js").then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) { video.src = activeUrl; return; }
        const hls = new Hls();
        hlsRef.current = hls;
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          const levels = hls.levels.map((level, index) => ({ value: String(index), label: level.height ? `${level.height}p` : `Level ${index + 1}` }));
          setQualityOptions([{ value: "-1", label: "Auto" }, ...levels]);
          setQuality("-1");
        });
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
          setAudioTrack("0");
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            reportDiagnostic("hls_fatal", selected, String(data.details || data.type || "Fatal HLS error"));
            switchToNextSource();
          }
        });
        hls.loadSource(activeUrl);
        hls.attachMedia(video);
        destroy = () => { hls.destroy(); hlsRef.current = null; };
      }).catch(() => { video.src = activeUrl; });
    } else {
      setQualityOptions([{ value: "-1", label: "Source quality" }]);
    }
    return () => { cancelled = true; destroy(); };
  }, [activeUrl, isEmbed, reportDiagnostic, selected, switchToNextSource]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
    setQualityOptions([]);
    setNextCountdown(null);
  }, [selectedId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)) return;
      const video = videoRef.current;
      if (!video || isEmbed) return;
      if (event.code === "Space") { event.preventDefault(); video.paused ? void video.play().catch(() => {}) : video.pause(); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); video.currentTime = Math.max(0, video.currentTime - 10); }
      else if (event.key === "ArrowRight") { event.preventDefault(); video.currentTime = Math.min(video.duration || Infinity, video.currentTime + 10); }
      else if (event.key.toLowerCase() === "f") { event.preventDefault(); void toggleFullscreen(); }
      else if (event.key.toLowerCase() === "m") { event.preventDefault(); video.muted = !video.muted; }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isEmbed]);

  async function toggleFullscreen() {
    const node = frameRef.current;
    if (!node) return;
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    else await node.requestFullscreen?.().catch(() => {});
  }

  async function togglePiP() {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (document.pictureInPictureEnabled) await video.requestPictureInPicture();
    } catch {}
  }

  function setNativeSubtitle(value: string) {
    setSubtitleTrack(value);
    const tracks = videoRef.current?.textTracks;
    if (!tracks) return;
    for (let i = 0; i < tracks.length; i++) tracks[i].mode = String(i) === value ? "showing" : "disabled";
  }

  function setHlsQuality(value: string) {
    setQuality(value);
    if (hlsRef.current) hlsRef.current.currentLevel = Number(value);
  }

  async function reportProblem() {
    if (reportState === "sending" || reportState === "sent") return;
    setReportState("sending");
    try {
      const response = await fetch("/api/player-report", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ animeId, episodeId: Math.max(0, episodeId), sourceLabel: selected?.label, sourceUrl: activeUrl, message: "Viewer reported that this episode is not playing correctly." }),
      });
      if (!response.ok) throw new Error("Report failed");
      setReportState("sent");
    } catch { setReportState("error"); }
  }

  function handleTimeUpdate() {
    const video = videoRef.current;
    if (!video) return;
    setPlaybackTime(video.currentTime);
    saveCurrentProgress();
    if (introStart != null && introEnd != null && video.currentTime >= introStart && video.currentTime < introEnd && video.currentTime < introEnd - 0.5) {
      // Skip button is shown below; playback is not forced.
    }
    if (nextEpisodeUrl && video.duration && video.duration - video.currentTime <= 12 && nextCountdown === null) setNextCountdown(12);
  }

  useEffect(() => {
    if (nextCountdown === null || !nextEpisodeUrl) return;
    if (nextCountdown <= 0) { window.location.href = nextEpisodeUrl; return; }
    nextTimer.current = window.setTimeout(() => setNextCountdown((value) => value === null ? null : value - 1), 1000);
    return () => { if (nextTimer.current) window.clearTimeout(nextTimer.current); };
  }, [nextCountdown, nextEpisodeUrl]);

  const showSkipIntro = !isEmbed && introStart != null && introEnd != null && playbackTime >= introStart && playbackTime < introEnd;
  const showSkipOutro = !isEmbed && outroStart != null && outroEnd != null && playbackTime >= outroStart && playbackTime < outroEnd;

  return (
    <section className={`space-y-3 ${theater ? "mx-auto w-full max-w-[100vw]" : ""}`}>
      <div ref={frameRef} className={`relative w-full overflow-hidden bg-black ${theater ? "aspect-[16/8]" : "aspect-video"}`}>
        {!activeUrl ? (
          <div className="flex h-full items-center justify-center px-5 text-center text-white"><div><p className="font-semibold">Video not available</p><p className="mt-2 text-sm text-neutral-400">No playable source is currently available.</p></div></div>
        ) : isEmbed ? (
          <>
            <iframe key={activeUrl} src={vidlink || selected?.kind === "embed" ? activeUrl : `https://www.youtube-nocookie.com/embed/${youtube}`} title={`${entry.title} video player`} allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="eager" onLoad={() => { countView(); setEmbedState("ready"); if (embedFallbackTimer.current) window.clearTimeout(embedFallbackTimer.current); embedFallbackTimer.current = null; }} onError={() => { reportDiagnostic("video_error", selected, "Iframe reported a load error"); switchToNextSource(); }} referrerPolicy="strict-origin-when-cross-origin" className="absolute inset-0 h-full w-full border-0 bg-black" />
            {(embedState === "loading" || embedState === "slow") && <div className="pointer-events-none absolute inset-x-0 bottom-0 p-2"><p className="mx-auto w-fit rounded bg-black/75 px-3 py-2 text-center text-xs text-white">{embedState === "slow" ? "Server slow. Automatically switching…" : "Connecting to server…"}</p></div>}
            {embedState === "error" && <div className="absolute inset-x-0 bottom-0 p-3"><div className="flex flex-wrap items-center justify-center gap-2 rounded bg-black/85 px-3 py-2 text-center text-xs text-white"><span>All configured sources were tried.</span><button type="button" onClick={() => { attemptedSources.current.clear(); const first = visibleSources[0] ?? allSources[0]; if (first) setSelectedId(first.id); setEmbedState("loading"); }} className="rounded-lg border border-white/20 px-3 py-1.5 font-semibold">Retry</button></div></div>}
          </>
        ) : (
          <>
            <video key={activeUrl} ref={videoRef} src={activeUrl.includes(".m3u8") ? undefined : activeUrl} playsInline crossOrigin={subtitles.length ? "anonymous" : undefined} onLoadedMetadata={() => { if (!progressLoaded) void resumePlayback(); }} onError={() => { reportDiagnostic("video_error", selected, videoRef.current?.error?.message || "Native video playback error"); switchToNextSource(); }} onPlay={countView} onTimeUpdate={handleTimeUpdate} onPause={() => saveCurrentProgress(true)} onEnded={() => { if (nextEpisodeUrl) setNextCountdown(0); }} className="h-full w-full bg-black">
              {subtitles.map((item) => <track key={item.url} kind="subtitles" src={item.url} srcLang={item.lang} label={item.label} />)}
            </video>
            {showSkipIntro && <button type="button" onClick={() => { if (videoRef.current && introEnd != null) videoRef.current.currentTime = introEnd; }} className="absolute bottom-20 right-4 rounded-lg bg-white px-4 py-2 text-sm font-bold text-black">Skip Intro</button>}
            {showSkipOutro && <button type="button" onClick={() => { if (videoRef.current && outroEnd != null) videoRef.current.currentTime = outroEnd; }} className="absolute bottom-20 right-4 rounded-lg bg-white px-4 py-2 text-sm font-bold text-black">Skip Outro</button>}
            {nextCountdown !== null && nextEpisodeUrl && <div className="absolute right-3 top-3 rounded-xl border border-white/15 bg-black/85 p-3 text-sm text-white"><p className="font-semibold">Next episode in {nextCountdown}s</p><div className="mt-2 flex gap-2"><button type="button" onClick={() => { window.location.href = nextEpisodeUrl; }} className="rounded-lg bg-red-600 px-3 py-1.5 font-bold">Play next</button><button type="button" onClick={() => setNextCountdown(null)} className="rounded-lg bg-white/15 px-3 py-1.5">Cancel</button></div></div>}
          </>
        )}
        <div className="absolute left-2 top-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => setTheater((value) => !value)} className="rounded-lg bg-black/75 px-3 py-2 text-xs font-semibold text-white">{theater ? "Exit Theater" : "Theater"}</button>
          {!isEmbed && <button type="button" onClick={() => void togglePiP()} className="rounded-lg bg-black/75 px-3 py-2 text-xs font-semibold text-white">PiP</button>}
          <button type="button" onClick={() => void toggleFullscreen()} className="rounded-lg bg-black/75 px-3 py-2 text-xs font-semibold text-white">Fullscreen</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-card p-3">
        <label className="flex items-center gap-2 text-xs text-neutral-400">Server
          <select aria-label="Video server" value={selected?.id ?? ""} onChange={(event) => { attemptedSources.current.clear(); setSelectedId(Number(event.target.value)); setEmbedState("loading"); }} className="max-w-48 rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-sm text-white">
            {visibleSources.map((source) => <option key={source.id} value={source.id}>{source.label.replace(/\s*\((Sub|Dub)\)$/i, "")}</option>)}
          </select>
        </label>
        {!isEmbed && <>
          <label className="flex items-center gap-2 text-xs text-neutral-400">Quality
            <select aria-label="Video quality" value={quality} onChange={(event) => setHlsQuality(event.target.value)} className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-sm text-white">
              {qualityOptions.length ? qualityOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>) : <option value="-1">Auto</option>}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-400">Speed
            <select aria-label="Playback speed" value={speed} onChange={(event) => { setSpeed(event.target.value); if (videoRef.current) videoRef.current.playbackRate = Number(event.target.value); }} className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-sm text-white">
              {["0.5","0.75","1","1.25","1.5","1.75","2"].map((value) => <option key={value} value={value}>{value}x</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-neutral-400">Subtitles
            <select aria-label="Subtitle track" value={subtitleTrack} onChange={(event) => setNativeSubtitle(event.target.value)} className="max-w-40 rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-sm text-white">
              <option value="-1">Off</option>{subtitles.map((item, index) => <option key={item.url} value={String(index)}>{item.label}</option>)}
            </select>
          </label>
          {hlsRef.current && <label className="flex items-center gap-2 text-xs text-neutral-400">Audio
            <select aria-label="Audio track" value={audioTrack} onChange={(event) => { setAudioTrack(event.target.value); if (hlsRef.current) hlsRef.current.audioTrack = Number(event.target.value); }} className="rounded-lg border border-white/10 bg-black/40 px-2 py-2 text-sm text-white">
              {hlsRef.current.audioTracks.map((track, index) => <option key={index} value={index}>{track.name || track.lang || `Track ${index + 1}`}</option>)}
            </select>
          </label>}
        </>}
        {languageSources.length > 0 && <div className="ml-auto flex gap-1"><span className="self-center text-xs text-neutral-400">Track</span>{(["sub","dub"] as const).map((value) => <button key={value} type="button" disabled={!languageSources.some((source) => source.label.toLowerCase().endsWith("(" + value + ")"))} onClick={() => { setAudioType(value); attemptedSources.current.clear(); const next = languageSources.find((source) => source.label.toLowerCase().endsWith("(" + value + ")")); if (next) setSelectedId(next.id); }} className={`rounded-lg px-3 py-2 text-xs font-bold uppercase disabled:opacity-40 ${audioType === value ? "bg-brand text-white" : "bg-white/10 text-neutral-300"}`}>{value}</button>)}</div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" disabled={reportState === "sending" || reportState === "sent"} onClick={() => void reportProblem()} className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-200 disabled:opacity-60">{reportState === "sending" ? "Sending report…" : reportState === "sent" ? "Report sent to admin" : reportState === "error" ? "Retry error report" : "Report playback problem"}</button>
        <p className="text-xs text-neutral-500">Shortcuts: Space Play/Pause · ←/→ 10s · F Fullscreen · M Mute</p>
      </div>
      {selected?.download_url && <div className="flex justify-center"><a href={selected.download_url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-white/10 bg-card px-5 py-2.5 text-sm font-semibold text-white">Download episode</a></div>}
    </section>
  );
}
