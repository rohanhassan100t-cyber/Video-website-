"use client";

import { useEffect, useRef } from "react";
import { PROGRESS_KEY, read, saveProgress, type Progress, type Saved } from "@/lib/library";

type Subtitle = { label: string; lang: string; url: string };
type Props = { episodeId: number; url: string; subtitles: Subtitle[]; entry: Saved & { key: string } };

const youtubeId = (url: string) => url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];

export default function Player({ episodeId, url, subtitles, entry }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const viewed = useRef(false);
  const lastSave = useRef(0);
  const youtube = youtubeId(url);

  function countView() {
    if (viewed.current) return;
    viewed.current = true;
    fetch("/api/views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ episodeId }) }).catch(() => {});
  }

  useEffect(() => {
    const video = ref.current;
    if (!video || !url.includes(".m3u8")) return;
    let destroy = () => {};
    let cancelled = false;
    import("hls.js").then(({ default: Hls }) => {
      if (cancelled) return;
      if (!Hls.isSupported()) {
        video.src = url;
        return;
      }
      const hls = new Hls();
      hls.loadSource(url);
      hls.attachMedia(video);
      destroy = () => hls.destroy();
    });
    return () => {
      cancelled = true;
      destroy();
    };
  }, [url]);

  useEffect(() => {
    if (youtube) saveProgress({ ...entry, time: 0, duration: 0, completed: false, updatedAt: Date.now() });
  }, [youtube, entry]);

  function save(force = false) {
    const video = ref.current;
    if (!video || !video.duration || (!force && Date.now() - lastSave.current < 5000)) return;
    lastSave.current = Date.now();
    saveProgress({ ...entry, time: video.currentTime, duration: video.duration, completed: video.currentTime / video.duration > 0.9, updatedAt: Date.now() });
  }

  function resume() {
    const video = ref.current;
    const old = read<Progress>(PROGRESS_KEY).find((p) => p.key === entry.key);
    if (video && old && !old.completed) video.currentTime = old.time;
  }

  if (youtube) {
    return <iframe src={`https://www.youtube-nocookie.com/embed/${youtube}`} title={entry.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen onLoad={countView} className="aspect-video w-full bg-black" />;
  }

  return (
    <video
      ref={ref}
      src={url.includes(".m3u8") ? undefined : url}
      controls
      playsInline
      crossOrigin={subtitles.length ? "anonymous" : undefined}
      onLoadedMetadata={resume}
      onPlay={countView}
      onTimeUpdate={() => save()}
      onPause={() => save(true)}
      className="aspect-video w-full bg-black"
    >
      {subtitles.map((s) => <track key={s.url} kind="subtitles" src={s.url} srcLang={s.lang} label={s.label} />)}
    </video>
  );
}
