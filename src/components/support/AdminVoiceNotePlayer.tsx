"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Download, Mic } from "lucide-react";

export interface VoiceNoteAudio {
    url: string;
    durationSec?: number;
    mimeType?: string;
    transcript?: string;
    waveform?: number[];
}

const DEFAULT_BARS = [
    0.26, 0.44, 0.68, 0.52, 0.84, 0.72, 0.38, 0.60, 0.92, 0.66,
    0.45, 0.78, 0.86, 0.54, 0.34, 0.62, 0.76, 0.94, 0.66, 0.48,
    0.72, 0.58, 0.40, 0.68, 0.52, 0.38, 0.46, 0.30,
];

const SPEEDS = [1, 1.5, 2] as const;

const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const whole = Math.floor(sec);
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
};

export default function AdminVoiceNotePlayer({ audio }: { audio: VoiceNoteAudio }) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(audio.durationSec || 0);
    const [speedIdx, setSpeedIdx] = useState(0);

    const bars = useMemo(() => {
        if (Array.isArray(audio.waveform) && audio.waveform.length >= 12) {
            const target = 28;
            const out: number[] = [];
            for (let i = 0; i < target; i++) {
                const idx = Math.min(audio.waveform.length - 1, Math.floor((i / target) * audio.waveform.length));
                out.push(Math.max(0.14, Math.min(1, Number(audio.waveform[idx]) || 0.25)));
            }
            return out;
        }
        return DEFAULT_BARS;
    }, [audio.waveform]);

    useEffect(() => {
        const el = audioRef.current;
        if (!el) return;

        const onLoaded = () => {
            if (Number.isFinite(el.duration) && el.duration > 0 && el.duration !== Infinity) {
                setDuration(el.duration);
            }
        };
        const onTime = () => setCurrentTime(el.currentTime);
        const onEnded = () => {
            setIsPlaying(false);
            setCurrentTime(0);
        };
        const onPause = () => setIsPlaying(false);
        const onPlay = () => setIsPlaying(true);

        el.addEventListener("loadedmetadata", onLoaded);
        el.addEventListener("durationchange", onLoaded);
        el.addEventListener("timeupdate", onTime);
        el.addEventListener("ended", onEnded);
        el.addEventListener("pause", onPause);
        el.addEventListener("play", onPlay);

        return () => {
            el.removeEventListener("loadedmetadata", onLoaded);
            el.removeEventListener("durationchange", onLoaded);
            el.removeEventListener("timeupdate", onTime);
            el.removeEventListener("ended", onEnded);
            el.removeEventListener("pause", onPause);
            el.removeEventListener("play", onPlay);
        };
    }, [audio.url]);

    const togglePlay = async () => {
        const el = audioRef.current;
        if (!el) return;
        if (isPlaying) {
            el.pause();
        } else {
            try {
                el.playbackRate = SPEEDS[speedIdx];
                await el.play();
            } catch {
                setIsPlaying(false);
            }
        }
    };

    const cycleSpeed = () => {
        const next = (speedIdx + 1) % SPEEDS.length;
        setSpeedIdx(next);
        if (audioRef.current) audioRef.current.playbackRate = SPEEDS[next];
    };

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
        const el = audioRef.current;
        const total = duration || audio.durationSec || 0;
        if (!el || !total) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        el.currentTime = ratio * total;
        setCurrentTime(ratio * total);
    };

    const totalSec = duration || audio.durationSec || 0;
    const progress = totalSec > 0 ? Math.min(1, currentTime / totalSec) : 0;

    return (
        <div className="min-w-[240px] max-w-[340px] flex flex-col gap-2">
            <audio ref={audioRef} src={audio.url} preload="metadata" />

            <div className="flex items-center gap-2.5">
                <button
                    type="button"
                    onClick={togglePlay}
                    className="w-9 h-9 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-xs"
                    aria-label={isPlaying ? "Pause voice note" : "Play voice note"}
                >
                    {isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" className="ml-0.5" />}
                </button>

                <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div
                        className="h-7 flex items-center gap-[2.5px] cursor-pointer select-none"
                        onClick={handleSeek}
                        role="slider"
                        aria-label="Voice note progress"
                        aria-valuemin={0}
                        aria-valuemax={Math.round(totalSec)}
                        aria-valuenow={Math.round(currentTime)}
                        tabIndex={0}
                    >
                        {bars.map((peak, idx) => {
                            const filled = (idx + 0.5) / bars.length <= progress;
                            return (
                                <span
                                    key={idx}
                                    className={`flex-1 min-w-[2px] min-h-[4px] rounded-full transition-colors ${
                                        filled ? "bg-indigo-600" : "bg-gray-300"
                                    }`}
                                    style={{ height: `${Math.round(peak * 100)}%` }}
                                />
                            );
                        })}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-gray-500 font-medium tabular-nums">
                        <span className="inline-flex items-center gap-1">
                            <Mic size={11} className="text-indigo-500" />
                            {isPlaying || currentTime > 0
                                ? `${formatTime(currentTime)} / ${formatTime(totalSec)}`
                                : formatTime(totalSec)}
                        </span>
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={cycleSpeed}
                                className="px-1.5 py-0.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 text-[10px] font-bold transition-colors"
                                title="Change playback speed"
                            >
                                {SPEEDS[speedIdx]}x
                            </button>
                            <a
                                href={audio.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                download
                                className="p-1 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition-colors"
                                title="Download voice note"
                            >
                                <Download size={12} />
                            </a>
                        </div>
                    </div>
                </div>
            </div>

            {audio.transcript && (
                <div className="pt-1.5 border-t border-gray-100 text-[12.5px] text-gray-600 leading-relaxed">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 mr-1.5">
                        Transcript:
                    </span>
                    <span className="italic">&ldquo;{audio.transcript}&rdquo;</span>
                </div>
            )}
        </div>
    );
}
