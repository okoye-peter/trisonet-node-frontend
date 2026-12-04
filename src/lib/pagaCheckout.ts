/**
 * Opens Paga's inline card checkout. Same approach as BuyPimModal (script + bridge, redirect back to
 * charge_url with charge_reference/status_code), packaged so new features don't copy it again.
 * Paga redirects the browser back to `chargeUrl` after paying or cancelling.
 */
const PAGA_SCRIPT_URL = 'https://checkout.paga.com/checkout/inline-js';

type PagaCheckoutGlobal = {
    setOptions: (options: Record<string, unknown>) => void;
    openCheckout: () => void;
};

const pagaGlobal = () => (window as unknown as { PagaCheckout?: PagaCheckoutGlobal }).PagaCheckout;

function loadScript(src: string, id?: string): Promise<void> {
    return new Promise((resolve, reject) => {
        if (id && document.getElementById(id)) { resolve(); return; }
        const s = document.createElement('script');
        if (id) s.id = id;
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`Failed to load: ${src}`));
        document.body.appendChild(s);
    });
}

export async function loadPagaScript(): Promise<void> {
    if (pagaGlobal()) return;
    // Paga clears window.PagaCheckout, so drop a stale tag and let the script run again.
    document.getElementById('paga-script')?.remove();
    await loadScript(PAGA_SCRIPT_URL, 'paga-script');
    // The bridge has no id so it always runs again after the Paga script (it copies the bare global onto window).
    await loadScript('/paga-bridge.js');
    if (!pagaGlobal()) throw new Error('PagaCheckout not defined after load');
}

export async function openPagaCardCheckout(opts: {
    publicKey: string;
    amount: number;
    email?: string;
    phoneNumber?: string;
    reference: string;
    chargeUrl: string;
}) {
    await loadPagaScript();
    const paga = pagaGlobal()!;

    paga.setOptions({
        publicKey: opts.publicKey,
        amount: Number(Number(opts.amount).toFixed(2)),
        currency: 'NGN',
        phoneNumber: opts.phoneNumber,
        email: opts.email,
        payment_reference: opts.reference,
        funding_sources: 'CARD',
        callback_url: process.env.NEXT_PUBLIC_PAGA_CALLBACK_URL,
        charge_url: opts.chargeUrl,
    });
    paga.openCheckout();

    // Paga's overlay has a low z-index: raise only z-index (changing position breaks its layout).
    const boostZ = (node: Element) => (node as HTMLElement).style.setProperty('z-index', '2147483647', 'important');
    const pagaFrames = () => Array.from(document.querySelectorAll('iframe')).filter((f) => f.src.includes('paga.com'));

    const onMessage = (e: MessageEvent) => {
        if (!String(e.origin).includes('paga')) return;
        const d = e.data;
        const isClose = d === 'close' || d?.type === 'close' || d?.event === 'close' || d?.action === 'close'
            || d?.status === 'cancelled' || d?.status === 'closed';
        if (isClose) {
            pagaFrames().forEach((f) => { f.parentElement?.remove(); f.remove(); });
            window.removeEventListener('message', onMessage);
        }
    };
    window.addEventListener('message', onMessage);

    const observer = new MutationObserver(() => {
        pagaFrames().forEach((f) => { boostZ(f); if (f.parentElement) boostZ(f.parentElement); });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 10000);
}

/** Reads and removes Paga's redirect params. Returns null when the page wasn't opened by a Paga redirect. */
export function consumePagaRedirect(): { reference: string; success: boolean } | null {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get('charge_reference');
    if (!reference) return null;
    const success = params.get('status_code') === '0';
    ['charge_reference', 'status_message', 'status_code'].forEach((k) => params.delete(k));
    window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params}` : ''}`);
    return { reference, success };
}
