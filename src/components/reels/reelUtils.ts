const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

/** 1234 → "1.2K", like Instagram's counters. */
export const formatCount = (n: number) => (n < 1000 ? String(n) : compact.format(n));

/**
 * A still frame for a Cloudinary video (first frame, small JPG), used as the poster while it loads and as the
 * blurred backdrop behind videos that aren't upright. Returns undefined for anything that isn't a Cloudinary video.
 */
export function cloudinaryPoster(url: string): string | undefined {
    if (!url.includes('/video/upload/')) return undefined;
    return url.replace('/video/upload/', '/video/upload/so_0,w_480,q_auto/').replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg');
}

/** The link that opens straight to one reel. */
export const reelShareUrl = (id: string) => `${window.location.origin}/dashboard/reels?reel=${encodeURIComponent(id)}`;
