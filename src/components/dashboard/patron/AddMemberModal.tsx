'use client';

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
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
    FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useAddPatronMemberMutation } from "@/store/api/patronApi";

const addMemberSchema = z.object({
    // trim first: phone keyboards add a trailing space after autocomplete, which failed .email()
    name: z.string().trim().min(3, "Name must be at least 3 characters"),
    email: z.string().trim().email("Invalid email address"),
    phone: z.string().trim().min(10, "Invalid phone number"),
    password: z.string().optional(),
});

type AddMemberValues = z.infer<typeof addMemberSchema>;

interface AddMemberModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    isCoPatron?: boolean;
}

export function AddMemberModal({ open, onOpenChange, isCoPatron = false }: AddMemberModalProps) {
    const [addMember, { isLoading }] = useAddPatronMemberMutation();

    const form = useForm<AddMemberValues>({
        resolver: zodResolver(addMemberSchema),
        defaultValues: {
            name: "",
            email: "",
            phone: "",
            password: "",
        },
    });

    const onSubmit = async (values: AddMemberValues) => {
        try {
            await addMember({...values, isCoPatron }).unwrap();
            toast.success(isCoPatron ? "Sub-patron added successfully!" : "Patron facilitator added successfully!");
            onOpenChange(false);
            form.reset();
        } catch (err: unknown) {
            const error = err as { data?: { message?: string } };
            toast.error(error.data?.message || (isCoPatron ? "Failed to add sub-patron" : "Failed to add patron facilitator"));
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px] rounded-[2.5rem] p-0 overflow-hidden border-none shadow-2xl flex flex-col gap-0 max-h-[calc(100dvh-2rem)]">
                <div className="bg-indigo-600 p-8 text-white relative overflow-hidden shrink-0">
                    <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
                    <DialogHeader className="relative z-10">
                        <DialogTitle className="text-3xl font-black tracking-tighter">Add {isCoPatron ? 'Sub-Patron' : 'Patron Facilitator'}</DialogTitle>
                        <DialogDescription className="text-indigo-100/70 font-medium">
                            {isCoPatron ? 'Enroll a new sub-patron into your organization.' : 'Enroll a new patron facilitator.'} They will receive their login credentials via SMS.
                        </DialogDescription>
                    </DialogHeader>
                </div>
                
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col flex-1 min-h-0">
                        <div className="space-y-4 p-8 flex-1 min-h-0 overflow-y-auto">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Full Name</FormLabel>
                                        <FormControl>
                                            <Input placeholder="John Doe" className="h-12 rounded-xl bg-zinc-50 border-none px-4 font-bold text-zinc-900 placeholder:text-zinc-300 focus-visible:ring-2 focus-visible:ring-indigo-600/20 transition-all" {...field} />
                                        </FormControl>
                                        <FormMessage className="text-[10px] font-bold" />
                                    </FormItem>
                                )}
                            />
                            <div className="grid gap-4 sm:grid-cols-2">
                                <FormField
                                    control={form.control}
                                    name="email"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Email Address</FormLabel>
                                            <FormControl>
                                                <Input placeholder="john@example.com" className="h-12 rounded-xl bg-zinc-50 border-none px-4 font-bold text-zinc-900 placeholder:text-zinc-300 focus-visible:ring-2 focus-visible:ring-indigo-600/20 transition-all" {...field} />
                                            </FormControl>
                                            <FormMessage className="text-[10px] font-bold" />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="phone"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Phone Number</FormLabel>
                                            <FormControl>
                                                <Input placeholder="08012345678" className="h-12 rounded-xl bg-zinc-50 border-none px-4 font-bold text-zinc-900 placeholder:text-zinc-300 focus-visible:ring-2 focus-visible:ring-indigo-600/20 transition-all" {...field} />
                                            </FormControl>
                                            <FormMessage className="text-[10px] font-bold" />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <FormField
                                control={form.control}
                                name="password"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Optional Password</FormLabel>
                                        <FormControl>
                                            <Input 
                                                type="password" 
                                                placeholder="Leave blank for auto-generated" 
                                                className="h-12 rounded-xl bg-zinc-50 border-none px-4 font-bold text-zinc-900 placeholder:text-zinc-300 focus-visible:ring-2 focus-visible:ring-indigo-600/20 transition-all" 
                                                {...field} 
                                            />
                                        </FormControl>
                                        <FormDescription className="text-[10px] text-zinc-400 font-medium">
                                            If left blank, a secure password will be generated and sent via SMS.
                                        </FormDescription>
                                        <FormMessage className="text-[10px] font-bold" />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <DialogFooter className="mx-0 mb-0 shrink-0 bg-white pt-6 pb-8 px-8 border-t border-zinc-50">
                            <Button 
                                type="button" 
                                variant="ghost" 
                                onClick={() => onOpenChange(false)}
                                className="h-12 px-6 rounded-xl font-bold text-xs uppercase tracking-widest text-zinc-400 hover:text-zinc-900 hover:bg-zinc-50"
                            >
                                Cancel
                            </Button>
                            <Button 
                                type="submit" 
                                disabled={isLoading}
                                className="h-12 px-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-100 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {isCoPatron ? 'Enroll Sub-Patron' : 'Enroll Facilitator'}
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
