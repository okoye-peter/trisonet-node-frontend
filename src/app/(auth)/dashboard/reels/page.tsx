'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Film, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
    useGetReelQuery,
    useGetReelsQuery,
    useRecordReelViewMutation,
    useSetReelLikeMutation,
    type Reel,
} from '@/store/api/reelApi';
import { ReelItem } from '@/components/reels/ReelItem';
import { CommentsSheet } from '@/components/reels/CommentsSheet';
import { reelShareUrl } from '@/components/reels/reelUtils';

const PAGE_SIZE = 6;
const noopSubscribe = () => () => {};

export default function ReelsPage() {
    return (
        <Suspense fallback={null}>
            <ReelsViewer />
        </Suspense>
    );
}

/**
 * Full-screen, Instagram-style reels. It's portalled to <body> so the dashboard's header and bottom menu can't
 * sit on top of it.
 */
function ReelsViewer() {
    const router = useRouter();
    const sharedId = useSearchParams().get('reel');
    // false during the server render, true in the browser (the portal needs document.body)
    const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

    // --- data ---------------------------------------------------------------------------------------------
    const [page, setPage] = useState(1);
    const { data, isFetching, isError, refetch } = useGetReelsQuery({ page, limit: PAGE_SIZE });
    const shared = useGetReelQuery(sharedId ?? '', { skip: !sharedId });
    const feed = data?.data;
    const lastPage = feed?.last_page ?? 1;

    // Local changes (likes, comment counts, views) layered over what the server sent.
    const [patches, setPatches] = useState<Record<string, Partial<Reel>>>({});
    const patch = useCallback((id: string, change: Partial<Reel>) => {
        setPatches((prev) => ({ ...prev, [id]: { ...prev[id], ...change } }));
    }, []);

    const reels = useMemo<Reel[]>(() => {
        const seen = new Set<string>();
        const list: Reel[] = [];
        const add = (r: Reel) => {
            if (seen.has(r.id)) return;
            seen.add(r.id);
            const change = patches[r.id];
            list.push(change ? { ...r, ...change } : r);
        };
        // a shared link opens on that reel, then carries on with the newest
        if (shared.data?.data) add(shared.data.data);
        feed?.data.forEach(add);
        return list;
    }, [feed, patches, shared.data]);

    const loadingFirst = !feed && (isFetching || (!!sharedId && shared.isFetching));
    const allLoaded = page >= lastPage && !isFetching;

    // --- which reel is on screen -------------------------------------------------------------------------
    const containerRef = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState(0);

    // What the scroll observer needs to decide whether to fetch the next page.
    const feedState = useRef({ count: 0, page: 1, lastPage: 1, fetching: false });
    useEffect(() => {
        feedState.current = { count: reels.length, page, lastPage, fetching: isFetching };
    }, [reels.length, page, lastPage, isFetching]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const index = Number((entry.target as HTMLElement).dataset.index);
                setActive(index);
                // fetch the next page a couple of reels before the end
                const f = feedState.current;
                if (index >= f.count - 3 && f.page < f.lastPage && !f.fetching) setPage(f.page + 1);
            });
        }, { root: container, threshold: 0.6 });
        container.querySelectorAll('[data-index]').forEach((el) => observer.observe(el));
        return () => observer.disconnect();
    }, [reels.length, mounted]);

    const scrollToIndex = useCallback((index: number) => {
        const target = containerRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`);
        target?.scrollIntoView({ behavior: 'smooth' });
    }, []);

    // --- sound -------------------------------------------------------------------------------------------
    // Browsers only allow sound after the user has interacted, so reels start muted.
    const [muted, setMuted] = useState(true);
    const toggleMute = useCallback(() => setMuted((m) => !m), []);
    const soundBlocked = useCallback(() => setMuted(true), []);

    // --- actions -----------------------------------------------------------------------------------------
    const [setLike] = useSetReelLikeMutation();
    const [recordView] = useRecordReelViewMutation();
    const viewed = useRef(new Set<string>());
    const likeRequests = useRef<Record<string, number>>({});

    const handleLike = useCallback(async (reel: Reel, liked: boolean) => {
        if (reel.likedByMe === liked) return;
        // optimistic; only the latest tap's answer is applied
        const before = { likedByMe: reel.likedByMe, likeCount: reel.likeCount };
        patch(reel.id, { likedByMe: liked, likeCount: Math.max(0, reel.likeCount + (liked ? 1 : -1)) });
        const ticket = (likeRequests.current[reel.id] ?? 0) + 1;
        likeRequests.current[reel.id] = ticket;
        try {
            const res = await setLike({ id: reel.id, liked }).unwrap();
            if (likeRequests.current[reel.id] === ticket && res.data) patch(reel.id, { likedByMe: res.data.liked, likeCount: res.data.likeCount });
        } catch {
            if (likeRequests.current[reel.id] === ticket) patch(reel.id, before);
            toast.error('Could not update your like. Check your connection.');
        }
    }, [patch, setLike]);

    const handleViewed = useCallback((reel: Reel) => {
        if (viewed.current.has(reel.id)) return;
        viewed.current.add(reel.id);
        recordView(reel.id).unwrap()
            .then(() => patch(reel.id, { viewCount: reel.viewCount + 1 }))
            .catch(() => viewed.current.delete(reel.id));
    }, [patch, recordView]);

    const handleShare = useCallback(async (reel: Reel) => {
        const url = reelShareUrl(reel.id);
        try {
            if (navigator.share) {
                await navigator.share({ title: 'Trisonet reel', text: reel.caption?.slice(0, 120) || 'Watch this on Trisonet', url });
                return;
            }
            await navigator.clipboard.writeText(url);
            toast.success('Link copied');
        } catch (err) {
            if ((err as DOMException)?.name === 'AbortError') return; // the user closed the share menu
            try {
                await navigator.clipboard.writeText(url);
                toast.success('Link copied');
            } catch {
                toast.error('Could not share this reel');
            }
        }
    }, []);

    const [commentsReelId, setCommentsReelId] = useState<string | null>(null);
    const commentsReel = commentsReelId ? reels.find((r) => r.id === commentsReelId) ?? null : null;
    const openComments = useCallback((reel: Reel) => setCommentsReelId(reel.id), []);
    const closeComments = useCallback(() => setCommentsReelId(null), []);
    const commentCountChanged = useCallback((id: string, total: number) => patch(id, { commentCount: total }), [patch]);

    // --- keyboard (desktop) and page chrome ----------------------------------------------------------------
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (commentsReelId) return;
            const tag = (e.target as HTMLElement)?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); scrollToIndex(Math.min(active + 1, reels.length - 1)); }
            if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); scrollToIndex(Math.max(active - 1, 0)); }
            if (e.key === 'm') toggleMute();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [active, reels.length, commentsReelId, scrollToIndex, toggleMute]);

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, []);

    useEffect(() => {
        if (sharedId && shared.isError) toast.error('That reel is no longer available.');
    }, [sharedId, shared.isError]);

    const goBack = () => {
        if (window.history.length > 1) router.back();
        else router.push('/dashboard');
    };

    if (!mounted) return null;

    return createPortal(
        <div className="fixed inset-0 z-[200] bg-black text-white select-none">
            <div className="relative mx-auto h-full w-full max-w-[480px]">
                {/* Top bar */}
                <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center gap-3 px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
                    <button
                        type="button"
                        onClick={goBack}
                        aria-label="Back"
                        className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)] hover:bg-white/10"
                    >
                        <ArrowLeft size={24} />
                    </button>
                    <h1 className="text-xl font-bold tracking-tight drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]">Reels</h1>
                </div>

                {/* Feed */}
                <div
                    ref={containerRef}
                    className="h-full w-full snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                    {reels.map((reel, index) => (
                        <section key={reel.id} data-index={index} className="h-full w-full snap-start snap-always">
                            <ReelItem
                                reel={reel}
                                isActive={index === active}
                                isNear={Math.abs(index - active) === 1}
                                muted={muted}
                                onToggleMute={toggleMute}
                                onSoundBlocked={soundBlocked}
                                onLike={handleLike}
                                onOpenComments={openComments}
                                onShare={handleShare}
                                onViewed={handleViewed}
                            />
                        </section>
                    ))}

                    {reels.length > 0 && (
                        <section className="flex h-full w-full snap-start flex-col items-center justify-center gap-3 px-8 text-center">
                            {isError ? (
                                <RetryNotice onRetry={refetch} />
                            ) : allLoaded ? (
                                <>
                                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/80">
                                        <Sparkles size={28} />
                                    </div>
                                    <p className="text-lg font-bold">You&apos;re all caught up</p>
                                    <p className="text-sm text-white/60">You&apos;ve seen every reel. New ones will show up here.</p>
                                    <button type="button" onClick={() => scrollToIndex(0)} className="mt-2 rounded-full bg-white px-5 py-2 text-sm font-bold text-black">
                                        Back to the first reel
                                    </button>
                                </>
                            ) : (
                                <Loader2 className="h-8 w-8 animate-spin text-white/70" />
                            )}
                        </section>
                    )}
                </div>

                {/* First load, error and empty states */}
                {reels.length === 0 && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
                        {loadingFirst ? (
                            <Loader2 className="h-10 w-10 animate-spin text-white/70" />
                        ) : isError ? (
                            <RetryNotice onRetry={refetch} />
                        ) : (
                            <>
                                <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/70">
                                    <Film size={34} />
                                </div>
                                <p className="text-xl font-bold">No reels yet</p>
                                <p className="text-sm text-white/60">When Trisonet posts a reel, you&apos;ll see it here.</p>
                            </>
                        )}
                    </div>
                )}
            </div>

            <CommentsSheet reel={commentsReel} onClose={closeComments} onCountChange={commentCountChanged} />
        </div>,
        document.body,
    );
}

function RetryNotice({ onRetry }: { onRetry: () => void }) {
    return (
        <>
            <p className="text-lg font-bold">Couldn&apos;t load reels</p>
            <p className="text-sm text-white/60">Check your connection and try again.</p>
            <button type="button" onClick={onRetry} className="mt-2 flex items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-bold text-black">
                <RefreshCw size={16} /> Try again
            </button>
        </>
    );
}
