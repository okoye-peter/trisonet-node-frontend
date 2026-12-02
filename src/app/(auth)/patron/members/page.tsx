'use client';

import { useAppSelector } from '@/store/hooks';
import { motion, Variants } from 'framer-motion';
import {
    Users,
    UserPlus,
    Search,
    Filter,
    Copy,
    Phone,
    Calendar,
    Ban,
    CheckCircle2,
    Trash2,
    Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
    useGetPatronDashboardQuery,
    useGetPatronAdminMemberQuery,
    useSetPatronFacilitatorStatusMutation,
    useDeletePatronFacilitatorMutation,
} from '@/store/api/patronApi';
import { formatNaira } from '@/lib/shopUtils';
import LoadingScreen from '@/components/LoadingScreen';
import { useMemo, useState } from 'react';
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import type { User } from '@/types';
import { AddMemberModal } from '@/components/dashboard/patron/AddMemberModal';

type Facilitator = User & { _count: { patronees: number } };
type PendingAction = { facilitator: Facilitator; action: 'deactivate' | 'activate' | 'delete' };

const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const buildColumns = (onAction: (pending: PendingAction) => void): ColumnDef<Facilitator>[] => [
    {
        accessorKey: "name",
        header: "Patron Facilitator",
        cell: ({ row }) => (
            <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-linear-to-br from-indigo-500 to-purple-500 flex items-center justify-center font-black text-white text-xs shadow-xl shadow-indigo-100/50">
                    {row.original.name[0]}
                </div>
                <div>
                    <p className="font-black text-zinc-900 text-sm tracking-tight leading-none">{row.original.name}</p>
                    <p className="text-[10px] text-zinc-400 font-bold mt-1 uppercase tracking-wider">{row.original.email}</p>
                </div>
            </div>
        ),
    },
    {
        accessorKey: "phone",
        header: "Phone Number",
        cell: ({ row }) => (
            <div className="flex items-center gap-2 text-zinc-600 font-bold text-xs">
                <Phone size={12} className="text-zinc-300" />
                {row.original.phone}
            </div>
        )
    },
    {
        id: "beneficiaries",
        header: "Beneficiaries",
        cell: ({ row }) => (
            <div className="flex items-center gap-2">
                <span className="font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg text-[10px] uppercase tracking-widest">
                    {row.original._count.patronees} Linked
                </span>
            </div>
        )
    },
    {
        accessorKey: "createdAt",
        header: "Joined Date",
        cell: ({ row }) => (
            <div className="flex items-center gap-2 text-zinc-400 font-bold text-[10px] uppercase tracking-widest">
                <Calendar size={12} />
                {new Date(row.original.createdAt).toLocaleDateString()}
            </div>
        )
    },
    {
        id: "status",
        header: "Status",
        cell: ({ row }) => row.original.isDeactivated ? (
            <span className="font-black text-rose-600 bg-rose-50 px-3 py-1 rounded-lg text-[10px] uppercase tracking-widest">Deactivated</span>
        ) : (
            <span className="font-black text-emerald-600 bg-emerald-50 px-3 py-1 rounded-lg text-[10px] uppercase tracking-widest">Active</span>
        )
    },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
            const facilitator = row.original;
            return (
                <div className="flex items-center gap-2">
                    {facilitator.isDeactivated ? (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onAction({ facilitator, action: 'activate' })}
                            className="h-8 rounded-lg text-[10px] font-black uppercase tracking-widest text-emerald-600 border-emerald-100 hover:bg-emerald-50"
                        >
                            <CheckCircle2 size={14} className="mr-1" /> Activate
                        </Button>
                    ) : (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onAction({ facilitator, action: 'deactivate' })}
                            className="h-8 rounded-lg text-[10px] font-black uppercase tracking-widest text-amber-600 border-amber-100 hover:bg-amber-50"
                        >
                            <Ban size={14} className="mr-1" /> Deactivate
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${facilitator.name}`}
                        onClick={() => onAction({ facilitator, action: 'delete' })}
                        className="h-8 w-8 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-all"
                    >
                        <Trash2 size={14} />
                    </Button>
                </div>
            );
        }
    }
];

const CONFIRM_COPY: Record<PendingAction['action'], { title: (name: string) => string; body: string; button: string; tone: string }> = {
    deactivate: {
        title: (name) => `Deactivate ${name}?`,
        body: "They won't be able to log in, and their referral link will stop registering customers on your wallet. Customers they already brought in stay in your network. You can activate them again at any time.",
        button: 'Deactivate',
        tone: 'bg-amber-600 hover:bg-amber-700',
    },
    activate: {
        title: (name) => `Activate ${name}?`,
        body: 'They will be able to log in again, and their referral link will register customers on your wallet.',
        button: 'Activate',
        tone: 'bg-emerald-600 hover:bg-emerald-700',
    },
    delete: {
        title: (name) => `Delete ${name}?`,
        body: "Their account is removed and they can't log in again. Customers they already brought in stay in your network. This can't be undone from here, so deactivate them instead if they might come back. A facilitator with money still in their wallet can't be deleted until they withdraw it.",
        button: 'Delete',
        tone: 'bg-rose-600 hover:bg-rose-700',
    },
};

export default function PatronMembersPage() {
    const { user } = useAppSelector((state) => state.auth);
    const [page, setPage] = useState(1);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const { data: dashboardData, isLoading } = useGetPatronDashboardQuery({ page });
    const { data: adminMemberResponse } = useGetPatronAdminMemberQuery();
    const adminMember = adminMemberResponse?.data?.adminMember;
    
    const members = (dashboardData?.data?.members || []).filter(m => String(m.patronId) === String(user?.id));
    const meta = dashboardData?.data?.meta;

    const [pending, setPending] = useState<PendingAction | null>(null);
    const [setStatus, { isLoading: isSettingStatus }] = useSetPatronFacilitatorStatusMutation();
    const [deleteFacilitator, { isLoading: isDeleting }] = useDeletePatronFacilitatorMutation();
    const isWorking = isSettingStatus || isDeleting;
    const columns = useMemo(() => buildColumns(setPending), []);

    const confirmPending = async () => {
        if (!pending) return;
        const { facilitator, action } = pending;
        try {
            const res = action === 'delete'
                ? await deleteFacilitator(String(facilitator.id)).unwrap()
                : await setStatus({ id: String(facilitator.id), active: action === 'activate' }).unwrap();
            toast.success(res.message || 'Done');
            setPending(null);
        } catch (err: unknown) {
            const error = err as { data?: { message?: string } };
            toast.error(error.data?.message || 'Something went wrong, please try again');
        }
    };

    if (isLoading) return <LoadingScreen />;

    return (
        <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="space-y-10"
        >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 px-2">
                <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-600">
                        <Users size={12} className="fill-indigo-600/20" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Facilitator Directory</span>
                    </div>
                    <div>
                        <h1 className="text-4xl lg:text-6xl font-black tracking-tighter text-zinc-900 leading-[0.8]">
                            Patron Facilitators
                        </h1>
                        <p className="mt-4 text-zinc-400 font-medium text-sm lg:text-base max-w-xl">
                            Manage your patron facilitators and the beneficiaries they bring in.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <Button 
                        onClick={() => setIsAddModalOpen(true)}
                        className="rounded-2xl bg-zinc-900 hover:bg-black text-white h-14 px-8 font-black text-xs uppercase tracking-widest shadow-2xl shadow-zinc-200 transition-all active:scale-95"
                    >
                        <UserPlus size={18} className="mr-2" /> Add Patron Facilitator
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
                <Card className="bg-white rounded-[2.5rem] p-6 border border-zinc-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 mb-1">Total Facilitators</p>
                    <div className="flex items-end gap-2">
                        <h3 className="text-4xl font-black text-zinc-900 tracking-tighter">{members.length}</h3>
                        <span className="text-[10px] font-bold text-emerald-500 mb-2 uppercase tracking-widest">Facilitators</span>
                    </div>
                </Card>
                <Card className="bg-white rounded-[2.5rem] p-6 border border-zinc-100 shadow-sm">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-300 mb-1">Total Beneficiaries</p>
                    <div className="flex items-end gap-2">
                        <h3 className="text-4xl font-black text-zinc-900 tracking-tighter">
                            {members.reduce((acc, m) => acc + (m._count?.patronees || 0), 0)}
                        </h3>
                        <span className="text-[10px] font-bold text-indigo-500 mb-2 uppercase tracking-widest">Linked Slots</span>
                    </div>
                </Card>
                {/* <Card className="bg-indigo-600 rounded-[2.5rem] p-6 border-none shadow-xl text-white relative overflow-hidden group">
                    <div className="absolute top-0 right-0 -translate-y-1/4 translate-x-1/4 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:scale-110 transition-transform" />
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-200 mb-1">Growth Index</p>
                    <div className="flex items-end gap-2">
                        <h3 className="text-4xl font-black tracking-tighter">+12%</h3>
                        <span className="text-[10px] font-bold text-indigo-100 mb-2 uppercase tracking-widest">Monthly</span>
                    </div>
                </Card> */}
            </div>

            {adminMember && (
                <Card className="bg-indigo-50/60 rounded-[2rem] border border-indigo-100 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-2xl bg-indigo-600 flex items-center justify-center font-black text-white text-xs">T</div>
                        <div>
                            <p className="font-black text-zinc-900 text-sm">
                                {adminMember.name}
                                <span className="ml-2 text-[10px] font-bold uppercase tracking-widest text-indigo-600 bg-white px-2 py-0.5 rounded-md">Managed by Trisonet</span>
                            </p>
                            <p className="text-xs text-zinc-500 mt-1">
                                Registers customers on your behalf. Each one is paid from your patronage wallet ({formatNaira(adminMember.activationFee)}).
                                Uses at most half of your slots per round.
                            </p>
                            {adminMember.roundStatus === 'waiting_for_members' && (
                                <p className="text-xs font-bold text-amber-600 mt-1">
                                    Opens again after you and your patron facilitators register {adminMember.membersRemaining} more customer(s).
                                </p>
                            )}
                        </div>
                    </div>
                    <span className={`px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest ${adminMember.availableSlots > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                        {adminMember.availableSlots.toLocaleString()} slot(s) available
                    </span>
                </Card>
            )}

            <Card className="bg-white rounded-[3rem] border border-zinc-100 shadow-sm overflow-hidden">
                <CardContent className="p-0">
                    <div className="p-8 border-b border-zinc-50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="relative flex-1 max-w-md">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-300" size={18} />
                            <Input 
                                placeholder="Search by name, email or phone..." 
                                className="h-12 w-full rounded-xl bg-zinc-50 border-none pl-12 pr-4 font-bold text-zinc-900 placeholder:text-zinc-300 transition-all focus-visible:ring-2 focus-visible:ring-indigo-600/20"
                            />
                        </div>
                        <div className="flex items-center gap-3">
                            <Button variant="outline" className="rounded-xl border-zinc-100 h-12 px-6 font-bold text-xs uppercase tracking-widest">
                                <Filter size={16} className="mr-2" /> Filter
                            </Button>
                            <Button variant="outline" className="rounded-xl border-zinc-100 h-12 px-6 font-bold text-xs uppercase tracking-widest">
                                <Copy size={16} className="mr-2" /> Export
                            </Button>
                        </div>
                    </div>

                    <div className="p-2">
                        <DataTable 
                            columns={columns} 
                            data={members} 
                            searchKey="name"
                            searchPlaceholder="Filter facilitators..."
                        />
                    </div>
                </CardContent>
            </Card>

            <AddMemberModal
                open={isAddModalOpen}
                onOpenChange={setIsAddModalOpen}
            />

            <AlertDialog open={!!pending} onOpenChange={(open) => { if (!open && !isWorking) setPending(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{pending ? CONFIRM_COPY[pending.action].title(pending.facilitator.name) : ''}</AlertDialogTitle>
                        <AlertDialogDescription>{pending ? CONFIRM_COPY[pending.action].body : ''}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isWorking}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmPending}
                            disabled={isWorking}
                            className={pending ? CONFIRM_COPY[pending.action].tone : ''}
                        >
                            {isWorking ? <Loader2 className="h-4 w-4 animate-spin" /> : pending ? CONFIRM_COPY[pending.action].button : ''}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </motion.div>
    );
}
