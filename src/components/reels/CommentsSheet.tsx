'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useDragControls, type PanInfo } from 'framer-motion';
import { formatDistanceToNowStrict } from 'date-fns';
import { Loader2, SendHorizontal, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import {
    useAddReelCommentMutation,
    useDeleteReelCommentMutation,
    useLazyGetReelCommentsQuery,
    type Reel,
    type ReelComment,
} from '@/store/api/reelApi';
import { formatCount } from './reelUtils';

const MAX = 500;

const errorMessage = (error: unknown, fallback: string) =>
    (error as { data?: { message?: string } })?.data?.message || fallback;

interface Props {
    reel: Reel | null;
    onClose: () => void;
    /** Keeps the comment count on the reel in step with what was posted or deleted here. */
    onCountChange: (reelId: string, total: number) => void;
}

export function CommentsSheet({ reel, onClose, onCountChange }: Props) {
    return (
        <AnimatePresence>
            {reel && <Sheet key={reel.id} reel={reel} onClose={onClose} onCountChange={onCountChange} />}
        </AnimatePresence>
    );
}

function Sheet({ reel, onClose, onCountChange }: { reel: Reel; onClose: () => void; onCountChange: Props['onCountChange'] }) {
    const [fetchPage, { isFetching }] = useLazyGetReelCommentsQuery();
    const [addComment, { isLoading: posting }] = useAddReelCommentMutation();
    const [deleteComment] = useDeleteReelCommentMutation();

    const [comments, setComments] = useState<ReelComment[]>([]);
    const [total, setTotal] = useState(reel.commentCount);
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [failed, setFailed] = useState(false);
    const [text, setText] = useState('');
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const dragControls = useDragControls();

    const load = useCallback(async (cursor: string | null) => {
        try {
            const res = await fetchPage({ id: reel.id, cursor }, false).unwrap();
            const page = res.data!;
            setComments((prev) => {
                const seen = new Set(prev.map((c) => c.id));
                return cursor ? [...prev, ...page.data.filter((c) => !seen.has(c.id))] : page.data;
            });
            setNextCursor(page.nextCursor);
            setTotal(page.total);
            onCountChange(reel.id, page.total);
            setFailed(false);
        } catch {
            setFailed(true);
        } finally {
            setLoaded(true);
        }
    }, [fetchPage, reel.id, onCountChange]);

    useEffect(() => { load(null); }, [load]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        if (nextCursor && !isFetching && el.scrollHeight - el.scrollTop - el.clientHeight < 120) load(nextCursor);
    };

    const submit = async () => {
        const body = text.trim();
        if (!body || posting) return;
        try {
            const res = await addComment({ id: reel.id, comment: body }).unwrap();
            setComments((prev) => [res.data!, ...prev]);
            setText('');
            setTotal((t) => {
                onCountChange(reel.id, t + 1);
                return t + 1;
            });
        } catch (error) {
            toast.error(errorMessage(error, 'Could not post your comment'));
        }
    };

    const remove = async (comment: ReelComment) => {
        setConfirmingId(null);
        try {
            await deleteComment({ id: reel.id, commentId: comment.id }).unwrap();
            setComments((prev) => prev.filter((c) => c.id !== comment.id));
            setTotal((t) => {
                const next = Math.max(0, t - 1);
                onCountChange(reel.id, next);
                return next;
            });
        } catch (error) {
            toast.error(errorMessage(error, 'Could not delete the comment'));
        }
    };

    const handleDragEnd = (_: unknown, info: PanInfo) => {
        if (info.offset.y > 120 || info.velocity.y > 600) onClose();
    };

    return (
        <>
            <motion.div
                className="fixed inset-0 z-[210] bg-black/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
            />
            <motion.div
                role="dialog"
                aria-label="Comments"
                className="fixed inset-x-0 bottom-0 z-[220] mx-auto flex h-[72dvh] max-w-[480px] flex-col rounded-t-3xl bg-zinc-900 text-white shadow-2xl"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 38 }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.6 }}
                dragListener={false}
                dragControls={dragControls}
                onDragEnd={handleDragEnd}
            >
                {/* Handle + title: drag this area down to close */}
                <div
                    className="relative shrink-0 cursor-grab touch-none border-b border-white/10 px-4 pb-3 pt-2.5 text-center active:cursor-grabbing"
                    onPointerDown={(e) => dragControls.start(e)}
                >
                    <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/30" />
                    <h2 className="text-sm font-bold">Comments{total > 0 && <span className="font-normal text-white/50"> · {formatCount(total)}</span>}</h2>
                    <button type="button" aria-label="Close comments" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} className="absolute right-3 top-3 rounded-full p-1.5 text-white/70 hover:bg-white/10">
                        <X size={18} />
                    </button>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3" onScroll={handleScroll}>
                    {!loaded ? (
                        <div className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-white/60" /></div>
                    ) : failed && comments.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-white/60">
                            Couldn&apos;t load comments.
                            <button type="button" onClick={() => load(null)} className="rounded-full bg-white/10 px-4 py-1.5 font-semibold text-white">Try again</button>
                        </div>
                    ) : comments.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center text-center">
                            <p className="text-lg font-bold">No comments yet</p>
                            <p className="mt-1 text-sm text-white/60">Start the conversation.</p>
                        </div>
                    ) : (
                        <ul className="space-y-5">
                            {comments.map((c) => (
                                <li key={c.id} className="flex gap-3">
                                    <Avatar user={c.user} />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs">
                                            <span className="font-semibold">{c.user.username || c.user.name}</span>
                                            <span className="ml-2 text-white/45">{c.createdAt ? formatDistanceToNowStrict(new Date(c.createdAt)) : ''}</span>
                                        </p>
                                        <p className="mt-0.5 whitespace-pre-line break-words text-sm leading-snug text-white/90">{c.comment}</p>
                                    </div>
                                    {c.isMine && (
                                        confirmingId === c.id ? (
                                            <button type="button" onClick={() => remove(c)} className="self-start text-xs font-bold text-rose-400">Delete</button>
                                        ) : (
                                            <button
                                                type="button"
                                                aria-label="Delete comment"
                                                onClick={() => { setConfirmingId(c.id); setTimeout(() => setConfirmingId((id) => (id === c.id ? null : id)), 3000); }}
                                                className="self-start p-1 text-white/40 hover:text-white/80"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )
                                    )}
                                </li>
                            ))}
                            {isFetching && <li className="flex justify-center py-2"><Loader2 className="h-5 w-5 animate-spin text-white/50" /></li>}
                        </ul>
                    )}
                </div>

                <form
                    className="flex shrink-0 items-end gap-2 border-t border-white/10 px-3 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
                    onSubmit={(e) => { e.preventDefault(); submit(); }}
                >
                    <div className="flex-1 rounded-3xl bg-white/10 px-4 py-2">
                        <textarea
                            ref={inputRef}
                            value={text}
                            onChange={(e) => setText(e.target.value.slice(0, MAX))}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
                            }}
                            rows={1}
                            placeholder="Add a comment…"
                            aria-label="Add a comment"
                            className="max-h-24 w-full resize-none bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
                        />
                        {text.length > MAX - 50 && <p className="text-right text-[10px] text-white/40">{text.length}/{MAX}</p>}
                    </div>
                    <button
                        type="submit"
                        disabled={!text.trim() || posting}
                        aria-label="Post comment"
                        className="mb-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-white disabled:bg-white/10 disabled:text-white/30"
                    >
                        {posting ? <Loader2 size={18} className="animate-spin" /> : <SendHorizontal size={18} />}
                    </button>
                </form>
            </motion.div>
        </>
    );
}

function Avatar({ user }: { user: ReelComment['user'] }) {
    if (user.pictureUrl) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={user.pictureUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />;
    }
    const initials = (user.name || user.username || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    return <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/40 text-[11px] font-bold">{initials}</div>;
}
