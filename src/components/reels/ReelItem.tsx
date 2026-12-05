'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNowStrict } from 'date-fns';
import { BadgeCheck, Heart, Loader2, MessageCircle, Play, Send, Volume2, VolumeX } from 'lucide-react';
import type { Reel } from '@/store/api/reelApi';
import { cloudinaryPoster, formatCount } from './reelUtils';

const DOUBLE_TAP_MS = 280;
const HOLD_MS = 220;
const VIEW_AFTER_MS = 2000;

interface Props {
    reel: Reel;
    isActive: boolean;
    /** The reel just before or after the active one: its video is preloaded. */
    isNear: boolean;
    muted: boolean;
    onToggleMute: () => void;
    /** Autoplay with sound was refused by the browser; the parent mutes and the item retries. */
    onSoundBlocked: () => void;
    onLike: (reel: Reel, liked: boolean) => void;
    onOpenComments: (reel: Reel) => void;
    onShare: (reel: Reel) => void;
    onViewed: (reel: Reel) => void;
}

type Burst = { id: number; x: number; y: number; tilt: number };

function ReelItemBase({ reel, isActive, isNear, muted, onToggleMute, onSoundBlocked, onLike, onOpenComments, onShare, onViewed }: Props) {
    const isVideo = reel.fileType === 'video';
    const poster = isVideo ? cloudinaryPoster(reel.url) : reel.url;

    const videoRef = useRef<HTMLVideoElement>(null);
    const barRef = useRef<HTMLDivElement>(null);
    const [paused, setPaused] = useState(false);
    const [holding, setHolding] = useState(false);
    const [buffering, setBuffering] = useState(false);
    const [fit, setFit] = useState<'cover' | 'contain'>('cover');
    const [bursts, setBursts] = useState<Burst[]>([]);
    const [expanded, setExpanded] = useState(false);
    const [likePop, setLikePop] = useState(0);

    const lastTap = useRef(0);
    const singleTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const heldDown = useRef(false);
    const scrubbing = useRef(false);

    // Play only the reel on screen; rewind the ones that leave it.
    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;
        if (isActive && !paused && !holding) {
            video.play().catch((err: DOMException) => {
                if (err?.name === 'NotAllowedError' && !video.muted) onSoundBlocked();
            });
        } else {
            video.pause();
        }
    }, [isActive, paused, holding, muted, onSoundBlocked]);

    // Leaving the screen resets the reel (adjusted during render, as React recommends for prop changes).
    const [wasActive, setWasActive] = useState(isActive);
    if (wasActive !== isActive) {
        setWasActive(isActive);
        if (!isActive) {
            setPaused(false);
            setExpanded(false);
        }
    }
    useEffect(() => {
        if (isActive) return;
        const video = videoRef.current;
        if (video) video.currentTime = 0;
        if (barRef.current) barRef.current.style.transform = 'scaleX(0)';
    }, [isActive]);

    // React doesn't keep the DOM `muted` property in sync after the first render.
    useEffect(() => {
        if (videoRef.current) videoRef.current.muted = muted;
    }, [muted]);

    // Smooth progress bar, drawn straight into the DOM so the reel doesn't re-render every frame.
    useEffect(() => {
        if (!isActive || !isVideo) return;
        let frame = 0;
        const tick = () => {
            const video = videoRef.current;
            if (video && video.duration > 0 && barRef.current && !scrubbing.current) {
                barRef.current.style.transform = `scaleX(${video.currentTime / video.duration})`;
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [isActive, isVideo]);

    // Count a view once the reel has been on screen for a couple of seconds.
    // The latest reel is read from a ref so a like during those seconds doesn't restart the timer.
    const reelRef = useRef(reel);
    useEffect(() => { reelRef.current = reel; }, [reel]);
    useEffect(() => {
        if (!isActive) return;
        const t = setTimeout(() => onViewed(reelRef.current), VIEW_AFTER_MS);
        return () => clearTimeout(t);
    }, [isActive, reel.id, onViewed]);

    useEffect(() => () => {
        if (singleTapTimer.current) clearTimeout(singleTapTimer.current);
        if (holdTimer.current) clearTimeout(holdTimer.current);
    }, []);

    const like = useCallback((liked: boolean) => {
        if (liked) setLikePop((n) => n + 1);
        onLike(reel, liked);
    }, [onLike, reel]);

    const handlePointerDown = () => {
        heldDown.current = false;
        if (!isVideo) return;
        holdTimer.current = setTimeout(() => {
            heldDown.current = true;
            setHolding(true);
        }, HOLD_MS);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (holdTimer.current) clearTimeout(holdTimer.current);
        if (heldDown.current) {
            // press-and-hold pauses only while held, like Instagram
            heldDown.current = false;
            setHolding(false);
            return;
        }
        const now = Date.now();
        if (now - lastTap.current < DOUBLE_TAP_MS) {
            lastTap.current = 0;
            if (singleTapTimer.current) clearTimeout(singleTapTimer.current);
            const rect = e.currentTarget.getBoundingClientRect();
            setBursts((b) => [...b, { id: now, x: e.clientX - rect.left, y: e.clientY - rect.top, tilt: Math.random() * 30 - 15 }]);
            if (!reel.likedByMe) like(true);
            return;
        }
        lastTap.current = now;
        if (!isVideo) return;
        singleTapTimer.current = setTimeout(() => setPaused((p) => !p), DOUBLE_TAP_MS);
    };

    const handlePointerCancel = () => {
        if (holdTimer.current) clearTimeout(holdTimer.current);
        heldDown.current = false;
        setHolding(false);
    };

    const seekTo = (clientX: number, el: HTMLElement) => {
        const video = videoRef.current;
        if (!video || !(video.duration > 0)) return;
        const rect = el.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        video.currentTime = ratio * video.duration;
        if (barRef.current) barRef.current.style.transform = `scaleX(${ratio})`;
    };

    const captionIsLong = !!reel.caption && (reel.caption.length > 90 || reel.caption.includes('\n'));
    const postedAgo = reel.createdAt ? formatDistanceToNowStrict(new Date(reel.createdAt), { addSuffix: false }) : '';

    return (
        <div className="relative h-full w-full overflow-hidden bg-black">
            {/* Blurred backdrop so letterboxed media doesn't sit on flat black */}
            {poster && (fit === 'contain' || !isVideo) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={poster} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
            )}

            {/* Media + gesture layer */}
            <div
                className="absolute inset-0 touch-pan-y"
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                onPointerLeave={handlePointerCancel}
                onContextMenu={(e) => e.preventDefault()}
            >
                {isVideo ? (
                    <video
                        ref={videoRef}
                        src={isActive || isNear ? reel.url : undefined}
                        poster={poster}
                        className={`relative h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
                        loop
                        muted
                        playsInline
                        preload={isActive ? 'auto' : isNear ? 'metadata' : 'none'}
                        onLoadedMetadata={(e) => {
                            const v = e.currentTarget;
                            // Upright videos fill the screen; landscape or square ones are shown whole.
                            if (v.videoWidth && v.videoHeight) setFit(v.videoWidth / v.videoHeight < 0.8 ? 'cover' : 'contain');
                        }}
                        onWaiting={() => setBuffering(true)}
                        onPlaying={() => setBuffering(false)}
                        onCanPlay={() => setBuffering(false)}
                    />
                ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={reel.url} alt={reel.caption ?? 'Reel'} className="relative h-full w-full object-contain" draggable={false} />
                )}

                {/* Double-tap hearts */}
                <AnimatePresence>
                    {bursts.map((b) => (
                        <motion.div
                            key={b.id}
                            initial={{ opacity: 0, scale: 0.3, rotate: b.tilt }}
                            animate={{ opacity: 1, scale: [0.3, 1.25, 1], rotate: b.tilt }}
                            exit={{ opacity: 0, scale: 1.4, y: -60 }}
                            transition={{ duration: 0.45, ease: 'easeOut' }}
                            onAnimationComplete={() => setTimeout(() => setBursts((all) => all.filter((x) => x.id !== b.id)), 250)}
                            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
                            style={{ left: b.x, top: b.y }}
                        >
                            <Heart size={96} className="fill-white text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)]" />
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            {/* Paused / buffering indicators */}
            <AnimatePresence>
                {isVideo && paused && !holding && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 1.3 }}
                        transition={{ duration: 0.15 }}
                        className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
                    >
                        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm">
                            <Play size={34} className="ml-1 fill-white text-white" />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            {isVideo && isActive && buffering && !paused && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                    <Loader2 className="h-10 w-10 animate-spin text-white/80" />
                </div>
            )}

            {/* Shade so text stays readable */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

            {/* Hide the overlays while holding, like Instagram */}
            <motion.div animate={{ opacity: holding ? 0 : 1 }} transition={{ duration: 0.15 }} className="pointer-events-none absolute inset-0 z-20">
                {/* Action rail */}
                <div className="pointer-events-auto absolute bottom-24 right-3 flex flex-col items-center gap-5 pb-[env(safe-area-inset-bottom)]">
                    <RailButton label={reel.likedByMe ? 'Unlike' : 'Like'} count={reel.likeCount} onClick={() => like(!reel.likedByMe)}>
                        <motion.span key={likePop} initial={{ scale: likePop ? 0.6 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 12 }}>
                            <Heart size={30} className={reel.likedByMe ? 'fill-rose-500 text-rose-500' : 'text-white'} />
                        </motion.span>
                    </RailButton>
                    <RailButton label="Comments" count={reel.commentCount} onClick={() => onOpenComments(reel)}>
                        <MessageCircle size={30} className="-scale-x-100 text-white" />
                    </RailButton>
                    <RailButton label="Share" onClick={() => onShare(reel)}>
                        <Send size={28} className="-rotate-12 text-white" />
                    </RailButton>
                    {isVideo && (
                        <RailButton label={muted ? 'Turn sound on' : 'Mute'} onClick={onToggleMute}>
                            {muted ? <VolumeX size={26} className="text-white" /> : <Volume2 size={26} className="text-white" />}
                        </RailButton>
                    )}
                </div>

                {/* Author, caption, views */}
                <div className="pointer-events-auto absolute bottom-0 left-0 right-20 px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 p-[2px]">
                            <div className="flex h-full w-full items-center justify-center rounded-full bg-black text-xs font-black text-white">T</div>
                        </div>
                        <span className="text-sm font-bold text-white">Trisonet</span>
                        <BadgeCheck size={16} className="fill-sky-500 text-black" />
                        {postedAgo && <span className="text-xs text-white/60">· {postedAgo}</span>}
                    </div>
                    {reel.caption && (
                        <button
                            type="button"
                            onClick={() => captionIsLong && setExpanded((x) => !x)}
                            className={`mt-2 block w-full text-left text-sm leading-snug text-white/95 ${expanded ? 'max-h-48 overflow-y-auto' : ''}`}
                        >
                            <span className={`whitespace-pre-line break-words ${expanded ? '' : 'line-clamp-2'}`}>{reel.caption}</span>
                            {captionIsLong && !expanded && <span className="font-semibold text-white/60">more</span>}
                        </button>
                    )}
                    <p className="mt-2 text-xs font-medium text-white/60">{formatCount(reel.viewCount)} {reel.viewCount === 1 ? 'view' : 'views'}</p>
                </div>
            </motion.div>

            {/* Progress bar; drag or tap it to seek */}
            {isVideo && (
                <div
                    className="absolute inset-x-0 bottom-0 z-30 flex h-4 cursor-pointer items-end pb-[env(safe-area-inset-bottom)]"
                    onPointerDown={(e) => {
                        scrubbing.current = true;
                        e.currentTarget.setPointerCapture(e.pointerId);
                        seekTo(e.clientX, e.currentTarget);
                    }}
                    onPointerMove={(e) => scrubbing.current && seekTo(e.clientX, e.currentTarget)}
                    onPointerUp={() => { scrubbing.current = false; }}
                    onPointerCancel={() => { scrubbing.current = false; }}
                >
                    <div className="h-[3px] w-full bg-white/25">
                        <div ref={barRef} className="h-full w-full origin-left bg-white" style={{ transform: 'scaleX(0)' }} />
                    </div>
                </div>
            )}
        </div>
    );
}

function RailButton({ label, count, onClick, children }: { label: string; count?: number; onClick: () => void; children: React.ReactNode }) {
    return (
        <button type="button" aria-label={label} onClick={onClick} className="flex flex-col items-center gap-1 drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] active:scale-90 transition-transform">
            {children}
            {count !== undefined && <span className="text-xs font-semibold text-white">{formatCount(count)}</span>}
        </button>
    );
}

export const ReelItem = memo(ReelItemBase);
