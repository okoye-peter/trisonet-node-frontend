import { redirect } from 'next/navigation';

/**
 * Patrons have no use for the Earnings page: their share of customers' daily asset rewards goes straight
 * into their GKWTH wallet (shown on the Wallet page), and nothing ever credits a patron's asset wallet,
 * so Asset Wallet / Convert Assets did nothing. Old links land on the Wallet page instead.
 * Customers keep their own Earnings page at /earnings.
 */
export default function PatronEarningsPage() {
    redirect('/patron/wallet');
}
