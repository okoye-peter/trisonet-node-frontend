import { useAppSelector } from '@/store/hooks';
import { ROLES } from '@/types';

export function useCurrencySymbol(): string {
    const user = useAppSelector((state) => state.auth.user);
    // Patron money is always naira (funded through Paga), whatever country is on the account;
    // self-registered patrons often have no country set at all.
    if (Number(user?.role) === ROLES.PATRON) return '₦';
    const isNigerian = user?.country?.toLowerCase() === 'nigeria';
    return isNigerian ? '₦' : '$';
}
