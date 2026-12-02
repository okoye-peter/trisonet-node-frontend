'use client';

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { TrendingUp, Wallet, Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useCreditPatronMemberMutation, useGetPatronGroupMembersQuery } from "@/store/api/patronApi";
import { useDebounce } from "@/hooks/use-debounce";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { cn } from "@/lib/utils";
import { useCurrencySymbol } from "@/hooks/useCurrencySymbol";
import { useAppSelector } from "@/store/hooks";

const createCreditSchema = (currency: string) => z.object({
    member_id: z.string().min(1, "Please select a sub-patron"),
    amount: z.coerce.number().min(1000, `Minimum credit amount is ${currency}1,000`),
});

type CreditValues = z.infer<ReturnType<typeof createCreditSchema>>;

interface CreditMemberModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    currentBalance: number;
}

export function CreditMemberModal({ open, onOpenChange, currentBalance }: CreditMemberModalProps) {
    // const currency = useCurrencySymbol();
    const currency = '₦';
    const user = useAppSelector((state) => state.auth.user);
    const [searchQuery, setSearchQuery] = useState("");
    const debouncedSearch = useDebounce(searchQuery, 500);
    
    const { data: membersData, isFetching } = useGetPatronGroupMembersQuery({
        search: debouncedSearch,
        page: 1 
    }, {
        skip: !open // Only fetch when modal is open
    });

    const [creditMember, { isLoading: isSubmitting }] = useCreditPatronMemberMutation();

    const form = useForm<CreditValues>({
        resolver: zodResolver(createCreditSchema(currency)),
        defaultValues: {
            member_id: "",
            amount: 1000,
        },
    });

    const onSubmit = async (values: CreditValues) => {
        if (values.amount > currentBalance) {
            toast.error("Insufficient organization balance");
            return;
        }

        try {
            await creditMember(values).unwrap();
            toast.success("Sub-patron credited successfully!");
            handleClose();
        } catch (err: unknown) {
            const error = err as { data?: { message?: string } };
            toast.error(error.data?.message || "Failed to credit sub-patron");
        }
    };

    const handleClose = () => {
        onOpenChange(false);
        form.reset();
        setSearchQuery("");
    };

    const memberOptions = (membersData?.data?.members || []).map(m => ({
        label: String(m.id) === String(user?.id) ? `${m.name} (You)` : m.name,
        value: m.id,
        subLabel: m.email
    }));

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[500px] rounded-[2.5rem] p-0 overflow-y-auto overflow-x-hidden border-none shadow-2xl">
                <div className="relative p-8 overflow-hidden text-white bg-purple-600">
                    <div className="absolute top-0 right-0 w-40 h-40 translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10 blur-3xl" />
                    <DialogHeader className="relative z-10">
                        <DialogTitle className="text-3xl font-black tracking-tighter">Credit Sub-Patron</DialogTitle>
                        <DialogDescription className="font-medium text-purple-100/70">
                            Move money from the organization balance into a sub-patron&apos;s patronage wallet (or your own), so they can register customers.
                        </DialogDescription>
                    </DialogHeader>
                </div>
                
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="p-8 space-y-6">
                        <div className="space-y-6">
                            <div className="flex items-center justify-between p-4 bg-zinc-50 rounded-2xl">
                                <div className="flex items-center gap-3">
                                    <div className="flex items-center justify-center w-10 h-10 bg-white shadow-sm rounded-xl text-zinc-400">
                                        <Wallet size={20} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Org. Balance</p>
                                        <p className="text-lg font-black tracking-tighter text-zinc-900">{currency}{currentBalance.toLocaleString()}</p>
                                    </div>
                                </div>
                            </div>

                            <FormField
                                control={form.control}
                                name="member_id"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Select Sub-Patron</FormLabel>
                                        <SearchableSelect 
                                            items={memberOptions}
                                            value={field.value}
                                            onValueChange={field.onChange}
                                            placeholder="Search sub-patrons by name or email..."
                                            searchValue={searchQuery}
                                            onSearchChange={setSearchQuery}
                                            isLoading={isFetching}
                                        />
                                        <FormMessage className="text-[10px] font-bold" />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="amount"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Amount to Credit</FormLabel>
                                        <FormControl>
                                            <div className="relative">
                                                <span className="absolute font-black -translate-y-1/2 left-4 top-1/2 text-zinc-400">{currency}</span>
                                                <Input type="number" className="pl-10 pr-4 text-xl font-black transition-all border-none h-14 rounded-xl bg-zinc-50 text-zinc-900 placeholder:text-zinc-300 focus-visible:ring-2 focus-visible:ring-purple-600/20" {...field} />
                                            </div>
                                        </FormControl>
                                        <FormMessage className="text-[10px] font-bold" />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <DialogFooter className="pt-4 border-t border-zinc-50">
                            <Button 
                                type="button" 
                                variant="ghost" 
                                onClick={handleClose}
                                className="h-12 px-6 text-xs font-bold tracking-widest uppercase rounded-xl text-zinc-400"
                            >
                                Cancel
                            </Button>
                            <Button 
                                type="submit" 
                                disabled={isSubmitting}
                                className="h-12 px-8 text-xs font-black tracking-widest text-white uppercase transition-all bg-purple-600 shadow-xl rounded-xl hover:bg-purple-700 shadow-purple-100 active:scale-95 disabled:opacity-50"
                            >
                                <TrendingUp size={16} className="mr-2" /> Distribute Funds
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
