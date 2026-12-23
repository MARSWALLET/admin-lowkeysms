"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";

export type VoiceNoiseMode = "auto" | "noisy_ptt";

interface UseAdminLiveVoiceOptions {
    socketRef: React.MutableRefObject<Socket | null>;
    enabled: boolean;
    noiseMode: VoiceNoiseMode;
    isAiWorking: boolean;
    onTranscript?: (text: string, meta?: { handledAs?: string; bargeIn?: boolean }) => void;
}

function getSpeechRecognitionCtor(): any {
    if (typeof window === "undefined") return null;
    return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

function isMobileBrowser(): boolean {
    if (typeof navigator === "undefined") return false;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export function useAdminLiveVoice({
    socketRef,
    enabled,
    noiseMode,
    isAiWorking,
    onTranscript
}: UseAdminLiveVoiceOptions) {
    const [micReady, setMicReady] = useState(false);
    const [isRecordingSpeech, setIsRecordingSpeech] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isPttPressed, setIsPttPressed] = useState(false);
    const [micLevel, setMicLevel] = useState(0);
    const [voiceError, setVoiceError] = useState<string | null>(null);
    const [lastTranscript, setLastTranscript] = useState<string>("");
    const [interimTranscript, setInterimTranscript] = useState<string>("");

    const streamRef = useRef<MediaStream | null>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const rafRef = useRef<number | null>(null);

    // Browser SpeechRecognition refs (primary zero-credit STT)
    const recognitionRef = useRef<any>(null);
    const recognitionRunningRef = useRef<boolean>(false);
    const pttBufferRef = useRef<string>("");
    const pttActiveRef = useRef<boolean>(false);
    const latestInterimRef = useRef<string>("");
    const sentFinalInUtteranceRef = useRef<boolean>(false);
    const lastSentTextRef = useRef<string>("");
    const lastSentAtRef = useRef<number>(0);
    const usingBrowserSttRef = useRef<boolean>(false);
    const playbackCooldownUntilRef = useRef<number>(0);
    const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Fallback MediaRecorder refs (used only if browser lacks SpeechRecognition, e.g. Firefox)
    const recorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const recordingStartRef = useRef<number>(0);
    const isBargeInRef = useRef<boolean>(false);

    // Adaptive VAD refs (fallback recorder only)
    const noiseFloorRef = useRef<number>(0.012);
    const speechAboveMsRef = useRef<number>(0);
    const silenceMsRef = useRef<number>(0);
    const lastFrameTsRef = useRef<number>(0);

    // Web Audio playback queue refs
    const playbackCtxRef = useRef<AudioContext | null>(null);
    const nextPlayTimeRef = useRef<number>(0);
    const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
    const decodeChainRef = useRef<Promise<void>>(Promise.resolve());
    const playbackGenRef = useRef<number>(0);
    const currentAudioTurnIdRef = useRef<string | null>(null);
    const mutedTurnIdsRef = useRef<Set<string>>(new Set());
    const isRecordingRef = useRef<boolean>(false);

    const enabledRef = useRef<boolean>(enabled);
    const noiseModeRef = useRef<VoiceNoiseMode>(noiseMode);
    const isAiWorkingRef = useRef<boolean>(isAiWorking);
    const isSpeakingRef = useRef<boolean>(false);
    const onTranscriptRef = useRef(onTranscript);

    useEffect(() => { enabledRef.current = enabled; }, [enabled]);
    useEffect(() => { noiseModeRef.current = noiseMode; }, [noiseMode]);
    useEffect(() => { isAiWorkingRef.current = isAiWorking; }, [isAiWorking]);
    useEffect(() => { onTranscriptRef.current = onTranscript; }, [onTranscript]);

    const ensurePlaybackCtx = useCallback(() => {
        if (!playbackCtxRef.current && typeof window !== "undefined") {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioCtx) {
                playbackCtxRef.current = new AudioCtx();
            }
        }
        if (playbackCtxRef.current?.state === "suspended") {
            playbackCtxRef.current.resume().catch(() => {});
        }
        return playbackCtxRef.current;
    }, []);

    // Pause browser SpeechRecognition while AI is speaking so it NEVER hears itself
    const pauseRecognitionForPlayback = useCallback(() => {
        if (!usingBrowserSttRef.current) return;
        if (resumeTimerRef.current) {
            clearTimeout(resumeTimerRef.current);
            resumeTimerRef.current = null;
        }
        latestInterimRef.current = "";
        setInterimTranscript("");
        setIsRecordingSpeech(false);
        setMicLevel(0);
        if (recognitionRef.current && recognitionRunningRef.current) {
            try {
                recognitionRef.current.abort();
            } catch {}
            recognitionRunningRef.current = false;
        }
    }, []);

    // Resume browser SpeechRecognition cleanly after AI finishes speaking + echo tail cooldown
    const scheduleRecognitionResume = useCallback((delayMs = 650) => {
        if (!usingBrowserSttRef.current) return;
        if (resumeTimerRef.current) {
            clearTimeout(resumeTimerRef.current);
            resumeTimerRef.current = null;
        }
        if (!enabledRef.current || noiseModeRef.current !== "auto") return;

        resumeTimerRef.current = setTimeout(() => {
            resumeTimerRef.current = null;
            if (
                !enabledRef.current ||
                noiseModeRef.current !== "auto" ||
                isSpeakingRef.current ||
                recognitionRunningRef.current ||
                !recognitionRef.current
            ) {
                return;
            }
            try {
                recognitionRef.current.start();
            } catch {
                // Already started or transient mobile state; onend will retry
            }
        }, delayMs);
    }, []);

    const stopPlayback = useCallback((notifyServer = false, muteCurrentTurn = true) => {
        playbackGenRef.current += 1;
        if (muteCurrentTurn && currentAudioTurnIdRef.current) {
            mutedTurnIdsRef.current.add(currentAudioTurnIdRef.current);
        }
        for (const src of activeSourcesRef.current) {
            try { src.stop(); } catch {}
            try { src.disconnect(); } catch {}
        }
        activeSourcesRef.current.clear();
        nextPlayTimeRef.current = 0;
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        playbackCooldownUntilRef.current = Date.now() + 250;
        if (notifyServer && socketRef.current?.connected) {
            socketRef.current.emit("admin-ai:voice-stop");
        }
        // Immediately resume listening after manual stop
        if (usingBrowserSttRef.current && enabledRef.current && noiseModeRef.current === "auto") {
            scheduleRecognitionResume(260);
        }
    }, [socketRef, scheduleRecognitionResume]);

    const enqueueAudioChunk = useCallback((audioBase64: string, turnId?: string) => {
        if (isRecordingRef.current) {
            if (turnId) mutedTurnIdsRef.current.add(turnId);
            return;
        }
        if (turnId && mutedTurnIdsRef.current.has(turnId)) {
            return;
        }
        if (turnId) {
            currentAudioTurnIdRef.current = turnId;
        }
        const ctx = ensurePlaybackCtx();
        if (!ctx || !audioBase64) return;
        const gen = playbackGenRef.current;

        // Immediately mute SpeechRecognition BEFORE audio starts so zero echo leaks in
        isSpeakingRef.current = true;
        setIsSpeaking(true);
        pauseRecognitionForPlayback();

        decodeChainRef.current = decodeChainRef.current.then(async () => {
            if (gen !== playbackGenRef.current || isRecordingRef.current) return;
            if (turnId && mutedTurnIdsRef.current.has(turnId)) return;
            try {
                const binary = atob(audioBase64);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) {
                    bytes[i] = binary.charCodeAt(i);
                }
                const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
                if (gen !== playbackGenRef.current || isRecordingRef.current) return;
                if (turnId && mutedTurnIdsRef.current.has(turnId)) return;

                const source = ctx.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(ctx.destination);

                const now = ctx.currentTime;
                const startAt = Math.max(now + 0.015, nextPlayTimeRef.current);
                nextPlayTimeRef.current = startAt + audioBuffer.duration;

                activeSourcesRef.current.add(source);
                isSpeakingRef.current = true;
                setIsSpeaking(true);

                source.onended = () => {
                    activeSourcesRef.current.delete(source);
                    if (activeSourcesRef.current.size === 0 && gen === playbackGenRef.current) {
                        isSpeakingRef.current = false;
                        setIsSpeaking(false);
                        // Echo tail guard: wait 650ms after speaker stops before listening again
                        playbackCooldownUntilRef.current = Date.now() + 650;
                        scheduleRecognitionResume(680);
                    }
                };
                source.start(startAt);
            } catch {
                if (activeSourcesRef.current.size === 0 && gen === playbackGenRef.current) {
                    isSpeakingRef.current = false;
                    setIsSpeaking(false);
                    scheduleRecognitionResume(350);
                }
            }
        });
    }, [ensurePlaybackCtx, pauseRecognitionForPlayback, scheduleRecognitionResume]);

    const emitBrowserTranscript = useCallback((text: string, wasBargeIn: boolean) => {
        const clean = String(text || "").trim();
        if (!clean || !socketRef.current?.connected) return;

        // Guard against Android Chrome duplicate final events firing back-to-back
        const now = Date.now();
        if (clean.toLowerCase() === lastSentTextRef.current.toLowerCase() && now - lastSentAtRef.current < 1800) {
            return;
        }
        lastSentTextRef.current = clean;
        lastSentAtRef.current = now;

        socketRef.current.emit("admin-ai:voice-text", {
            text: clean,
            isBargeIn: wasBargeIn
        });
    }, [socketRef]);

    const sendRecordedBlob = useCallback((blob: Blob, wasBargeIn: boolean) => {
        if (!socketRef.current?.connected || blob.size < 600) return;
        setIsTranscribing(true);
        const reader = new FileReader();
        reader.onloadend = () => {
            const dataUrl = String(reader.result || "");
            const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
            if (!base64) {
                setIsTranscribing(false);
                return;
            }
            socketRef.current?.emit("admin-ai:voice-audio", {
                audioBase64: base64,
                mimeType: blob.type || "audio/webm",
                isBargeIn: wasBargeIn
            });
        };
        reader.readAsDataURL(blob);
    }, [socketRef]);

    const startRecordingUtterance = useCallback((isBargeIn: boolean) => {
        const stream = streamRef.current;
        if (!stream || recorderRef.current?.state === "recording") return;

        if (isSpeakingRef.current) {
            stopPlayback(false, false);
        }

        const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : (MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "");

        try {
            const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
            chunksRef.current = [];
            recordingStartRef.current = Date.now();
            isBargeInRef.current = isBargeIn;

            recorder.ondataavailable = (ev) => {
                if (ev.data && ev.data.size > 0) {
                    chunksRef.current.push(ev.data);
                }
            };

            recorder.onstop = () => {
                isRecordingRef.current = false;
                setIsRecordingSpeech(false);
                const durationMs = Date.now() - recordingStartRef.current;
                const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
                chunksRef.current = [];
                recorderRef.current = null;
                if (durationMs >= 260 && blob.size >= 600) {
                    sendRecordedBlob(blob, isBargeInRef.current);
                }
            };

            recorderRef.current = recorder;
            isRecordingRef.current = true;
            recorder.start(120);
            setIsRecordingSpeech(true);
        } catch (err: any) {
            setVoiceError(err?.message || "Could not start voice recording.");
        }
    }, [sendRecordedBlob, stopPlayback]);

    const stopRecordingUtterance = useCallback(() => {
        if (recorderRef.current && recorderRef.current.state === "recording") {
            try { recorderRef.current.stop(); } catch {}
        }
    }, []);

    // Push-to-Talk controls (works with BOTH Browser SpeechRecognition and fallback MediaRecorder!)
    const startPtt = useCallback(() => {
        if (!enabled || !micReady) return;
        ensurePlaybackCtx();
        setIsPttPressed(true);
        pttActiveRef.current = true;
        pttBufferRef.current = "";
        latestInterimRef.current = "";
        isBargeInRef.current = isSpeakingRef.current || isAiWorkingRef.current;
        playbackCooldownUntilRef.current = 0;

        if (isSpeakingRef.current) {
            stopPlayback(false, true);
        }

        if (usingBrowserSttRef.current) {
            isRecordingRef.current = true;
            setIsRecordingSpeech(true);
            setMicLevel(0.45);
            setInterimTranscript("");
            try {
                recognitionRef.current?.start();
            } catch {
                // already running
            }
        } else {
            startRecordingUtterance(isBargeInRef.current);
        }
    }, [enabled, micReady, ensurePlaybackCtx, startRecordingUtterance, stopPlayback]);

    const stopPtt = useCallback(() => {
        setIsPttPressed(false);
        pttActiveRef.current = false;

        if (usingBrowserSttRef.current) {
            isRecordingRef.current = false;
            setIsRecordingSpeech(false);
            setMicLevel(0);
            try {
                recognitionRef.current?.stop();
            } catch {}
            const collected = `${pttBufferRef.current} ${latestInterimRef.current}`.trim();
            pttBufferRef.current = "";
            latestInterimRef.current = "";
            setInterimTranscript("");
            if (collected) {
                emitBrowserTranscript(collected, isBargeInRef.current);
            }
        } else {
            stopRecordingUtterance();
        }
    }, [emitBrowserTranscript, stopRecordingUtterance]);

    // Hold Spacebar for Push-to-Talk when in noisy_ptt mode (outside text inputs)
    useEffect(() => {
        if (!enabled || noiseMode !== "noisy_ptt") return;

        const isEditable = (target: EventTarget | null) => {
            const el = target as HTMLElement | null;
            if (!el) return false;
            const tag = el.tagName;
            return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
        };

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.code === "Space" && !e.repeat && !isEditable(e.target)) {
                e.preventDefault();
                startPtt();
            }
        };
        const onKeyUp = (e: KeyboardEvent) => {
            if (e.code === "Space" && !isEditable(e.target)) {
                e.preventDefault();
                stopPtt();
            }
        };

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keyup", onKeyUp);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keyup", onKeyUp);
        };
    }, [enabled, noiseMode, startPtt, stopPtt]);

    // Socket listeners for incoming ElevenLabs voice chunks & transcripts
    useEffect(() => {
        const socket = socketRef.current;
        if (!socket || !enabled) return;

        const handleVoiceChunk = (data: { audioBase64?: string; turnId?: string }) => {
            if (data?.audioBase64) {
                enqueueAudioChunk(data.audioBase64, data.turnId);
            }
        };

        const handleVoiceStop = () => {
            stopPlayback(false);
        };

        const handleVoiceTranscript = (data: { text?: string; handledAs?: string; bargeIn?: boolean }) => {
            setIsTranscribing(false);
            setInterimTranscript("");
            if (data?.bargeIn && currentAudioTurnIdRef.current) {
                mutedTurnIdsRef.current.add(currentAudioTurnIdRef.current);
            }
            if (data?.text) {
                setLastTranscript(data.text);
                onTranscriptRef.current?.(data.text, { handledAs: data.handledAs, bargeIn: data.bargeIn });
            }
        };

        const handleVoiceIgnored = () => {
            setIsTranscribing(false);
            if (currentAudioTurnIdRef.current) {
                mutedTurnIdsRef.current.delete(currentAudioTurnIdRef.current);
            }
        };

        const handleVoiceError = (data: { message?: string }) => {
            setIsTranscribing(false);
            setVoiceError(data?.message || "Voice error occurred.");
        };

        socket.on("admin-ai:voice-chunk", handleVoiceChunk);
        socket.on("admin-ai:voice-stop", handleVoiceStop);
        socket.on("admin-ai:voice-transcript", handleVoiceTranscript);
        socket.on("admin-ai:voice-ignored", handleVoiceIgnored);
        socket.on("admin-ai:voice-error", handleVoiceError);

        return () => {
            socket.off("admin-ai:voice-chunk", handleVoiceChunk);
            socket.off("admin-ai:voice-stop", handleVoiceStop);
            socket.off("admin-ai:voice-transcript", handleVoiceTranscript);
            socket.off("admin-ai:voice-ignored", handleVoiceIgnored);
            socket.off("admin-ai:voice-error", handleVoiceError);
        };
    }, [socketRef, enabled, enqueueAudioChunk, stopPlayback]);

    // Primary Zero-Credit Browser SpeechRecognition Engine (Chrome, Edge, Safari, Android, iOS)
    useEffect(() => {
        const Ctor = getSpeechRecognitionCtor();
        usingBrowserSttRef.current = Boolean(Ctor);

        if (!enabled || !Ctor) {
            if (resumeTimerRef.current) {
                clearTimeout(resumeTimerRef.current);
                resumeTimerRef.current = null;
            }
            if (recognitionRef.current) {
                try { recognitionRef.current.abort(); } catch {}
                recognitionRef.current = null;
            }
            recognitionRunningRef.current = false;
            latestInterimRef.current = "";
            setInterimTranscript("");
            if (!enabled) {
                stopPlayback(true);
                setMicReady(false);
                setMicLevel(0);
                setIsRecordingSpeech(false);
                setIsTranscribing(false);
                setVoiceError(null);
            }
            return;
        }

        const mobile = isMobileBrowser();
        const recognition = new Ctor();
        // Mobile Chrome/Safari work MUCH more reliably with continuous=false + clean restart
        recognition.continuous = !mobile;
        recognition.interimResults = true;
        recognition.lang = "en-US";
        recognition.maxAlternatives = 1;

        let stoppedByCleanup = false;
        ensurePlaybackCtx();
        setMicReady(true);
        setVoiceError(null);

        recognition.onstart = () => {
            recognitionRunningRef.current = true;
            sentFinalInUtteranceRef.current = false;
            latestInterimRef.current = "";
            setMicReady(true);
        };

        recognition.onresult = (event: any) => {
            // Hard echo guard: ignore anything captured while AI is speaking or during echo cooldown
            if (isSpeakingRef.current || Date.now() < playbackCooldownUntilRef.current) {
                return;
            }

            let finalText = "";
            let interimText = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const res = event.results[i];
                const piece = String(res[0]?.transcript || "");
                if (res.isFinal) {
                    finalText += piece + " ";
                } else {
                    interimText += piece;
                }
            }

            const cleanFinal = finalText.trim();
            const cleanInterim = interimText.trim();

            if (noiseModeRef.current === "noisy_ptt") {
                if (!pttActiveRef.current) return;
                if (cleanFinal) {
                    pttBufferRef.current = `${pttBufferRef.current} ${cleanFinal}`.trim();
                    latestInterimRef.current = "";
                } else {
                    latestInterimRef.current = cleanInterim;
                }
                setInterimTranscript(`${pttBufferRef.current} ${latestInterimRef.current}`.trim());
                return;
            }

            // Hands-Free mode
            const combinedLive = `${cleanFinal} ${cleanInterim}`.trim();
            if (combinedLive) {
                setIsRecordingSpeech(true);
                setMicLevel(0.55);
                setInterimTranscript(combinedLive);
                latestInterimRef.current = cleanInterim;
            }

            if (cleanFinal) {
                sentFinalInUtteranceRef.current = true;
                latestInterimRef.current = "";
                isRecordingRef.current = false;
                setIsRecordingSpeech(false);
                setMicLevel(0);
                setInterimTranscript("");
                const wasBargeIn = isAiWorkingRef.current;
                emitBrowserTranscript(cleanFinal, wasBargeIn);
            }
        };

        recognition.onerror = (ev: any) => {
            if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") {
                setVoiceError("Microphone permission denied. Allow mic access in your browser.");
                setMicReady(false);
            }
            // Ignore benign 'no-speech' / 'aborted' / 'network' transient errors; onend handles restart
        };

        recognition.onend = () => {
            recognitionRunningRef.current = false;
            setIsRecordingSpeech(false);
            setMicLevel(0);

            if (stoppedByCleanup || !enabledRef.current) return;

            // Mobile Chrome sometimes ends a session with unfinalized interim text — flush it!
            if (
                noiseModeRef.current === "auto" &&
                !sentFinalInUtteranceRef.current &&
                latestInterimRef.current.trim() &&
                !isSpeakingRef.current &&
                Date.now() >= playbackCooldownUntilRef.current
            ) {
                const fallbackText = latestInterimRef.current.trim();
                latestInterimRef.current = "";
                setInterimTranscript("");
                emitBrowserTranscript(fallbackText, isAiWorkingRef.current);
            } else {
                latestInterimRef.current = "";
                setInterimTranscript("");
            }

            // In Hands-Free mode, restart ONLY when AI is NOT speaking
            if (noiseModeRef.current === "auto" && !isSpeakingRef.current) {
                const remainingCooldown = Math.max(0, playbackCooldownUntilRef.current - Date.now());
                scheduleRecognitionResume(Math.max(220, remainingCooldown + 60));
            }
        };

        recognitionRef.current = recognition;

        if (noiseMode === "auto" && !isSpeakingRef.current) {
            try {
                recognition.start();
            } catch {}
        }

        return () => {
            stoppedByCleanup = true;
            if (resumeTimerRef.current) {
                clearTimeout(resumeTimerRef.current);
                resumeTimerRef.current = null;
            }
            try { recognition.abort(); } catch {}
            recognitionRunningRef.current = false;
            if (recognitionRef.current === recognition) {
                recognitionRef.current = null;
            }
            latestInterimRef.current = "";
            setIsRecordingSpeech(false);
            setMicLevel(0);
            setInterimTranscript("");
            isRecordingRef.current = false;
        };
    }, [enabled, noiseMode, emitBrowserTranscript, ensurePlaybackCtx, scheduleRecognitionResume, stopPlayback]);

    // Fallback Mic + VAD + MediaRecorder lifecycle ONLY when browser lacks SpeechRecognition (e.g. Firefox)
    // IMPORTANT: We intentionally do NOT open getUserMedia when Browser SpeechRecognition is active,
    // because on Android/iOS opening getUserMedia + SpeechRecognition simultaneously locks/starves the mic!
    useEffect(() => {
        if (getSpeechRecognitionCtor()) {
            return;
        }

        if (!enabled) {
            stopRecordingUtterance();
            stopPlayback(true);
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
            if (audioCtxRef.current) {
                try { audioCtxRef.current.close(); } catch {}
                audioCtxRef.current = null;
            }
            analyserRef.current = null;
            setMicReady(false);
            setMicLevel(0);
            setIsRecordingSpeech(false);
            setIsTranscribing(false);
            setInterimTranscript("");
            setVoiceError(null);
            return;
        }

        let cancelled = false;
        setVoiceError(null);

        (async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: true,
                        channelCount: 1
                    }
                });
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;

                const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
                const ctx = new AudioCtx();
                audioCtxRef.current = ctx;
                const source = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 1024;
                analyser.smoothingTimeConstant = 0.65;
                source.connect(analyser);
                analyserRef.current = analyser;
                ensurePlaybackCtx();
                setMicReady(true);

                const timeData = new Float32Array(analyser.fftSize);
                lastFrameTsRef.current = performance.now();

                const tick = (now: number) => {
                    if (cancelled) return;
                    const dt = Math.min(100, Math.max(0, now - lastFrameTsRef.current));
                    lastFrameTsRef.current = now;

                    analyser.getFloatTimeDomainData(timeData);
                    let sumSq = 0;
                    for (let i = 0; i < timeData.length; i++) {
                        sumSq += timeData[i] * timeData[i];
                    }
                    const rms = Math.sqrt(sumSq / timeData.length);
                    setMicLevel(Math.min(1, rms * 8));

                    if (noiseModeRef.current === "auto") {
                        const isRecording = recorderRef.current?.state === "recording";
                        const threshold = isSpeakingRef.current
                            ? Math.max(0.026, noiseFloorRef.current * 2.3)
                            : Math.max(0.022, noiseFloorRef.current * 2.2);

                        if (!isRecording) {
                            if (rms < threshold) {
                                if (!isSpeakingRef.current) {
                                    noiseFloorRef.current = noiseFloorRef.current * 0.96 + rms * 0.04;
                                }
                                speechAboveMsRef.current = Math.max(0, speechAboveMsRef.current - dt * 2);
                            } else {
                                speechAboveMsRef.current += dt;
                                if (speechAboveMsRef.current >= 150) {
                                    speechAboveMsRef.current = 0;
                                    silenceMsRef.current = 0;
                                    const bargeIn = isSpeakingRef.current || isAiWorkingRef.current;
                                    startRecordingUtterance(bargeIn);
                                }
                            }
                        } else {
                            const elapsed = Date.now() - recordingStartRef.current;
                            if (rms < threshold * 0.72) {
                                silenceMsRef.current += dt;
                            } else {
                                silenceMsRef.current = 0;
                            }
                            if (silenceMsRef.current >= 850 || elapsed >= 20000) {
                                silenceMsRef.current = 0;
                                stopRecordingUtterance();
                            }
                        }
                    }

                    rafRef.current = requestAnimationFrame(tick);
                };

                rafRef.current = requestAnimationFrame(tick);
            } catch (err: any) {
                if (!cancelled) {
                    setVoiceError(err?.name === "NotAllowedError"
                        ? "Microphone permission denied. Allow mic access in your browser to use Live Voice."
                        : (err?.message || "Could not access microphone."));
                }
            }
        })();

        return () => {
            cancelled = true;
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        };
    }, [enabled, ensurePlaybackCtx, startRecordingUtterance, stopRecordingUtterance, stopPlayback]);

    return {
        micReady,
        micLevel,
        isRecordingSpeech,
        isTranscribing,
        isSpeaking,
        isPttPressed,
        voiceError,
        lastTranscript,
        interimTranscript,
        startPtt,
        stopPtt,
        stopPlayback,
        unlockAudio: ensurePlaybackCtx
    };
}
