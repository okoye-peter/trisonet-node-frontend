'use client';

import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, UserCircle, Lock, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import AuthLayout from '@/components/auth/AuthLayout';
import api from '@/lib/axios';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { loginStart, loginSuccess, loginFailure } from '@/store/features/authSlice';
import WelcomeVideo from '@/components/dashboard/WelcomeVideo';
import { videoFlags } from '@/lib/videoFlags';
import { ROLES, User } from '@/types';


const loginSchema = z.object({
    emailOrUsername: z.string().min(1, { message: 'Email or Partnership name is required.' }),
    password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const nextPath = searchParams.get('next');
    const dispatch = useAppDispatch();
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [showWelcomeVideo, setShowWelcomeVideo] = useState(false);


    const { user } = useAppSelector((state) => state.auth);

    const form = useForm<LoginFormValues>({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            emailOrUsername: '',
            password: '',
        },
    });

    const [loggedInUser, setLoggedInUser] = useState<User | null>(null);

    async function onSubmit(values: LoginFormValues) {
        setIsLoading(true);
        dispatch(loginStart());
        try {
            const response = await api.post('/auth/login', values);

            // The API set the session cookies; no tokens come back to the page.
            const { user } = response.data.data;

            // Store user locally to ensure redirection uses correct role
            setLoggedInUser(user);

            dispatch(loginSuccess({ user }));
            toast.success('Successfully logged in!');

            if (user.level === 2) {
                setShowWelcomeVideo(true);
            } else {
                videoFlags.welcomeSeen = true;
                if (nextPath) {
                    router.push(nextPath);
                } else if (user.role === ROLES.PATRON) {
                    router.push('/patron/dashboard');
                } else {
                    router.push('/dashboard');
                }
            }

        } catch (error: unknown) {
            const err = error as { response?: { data?: { message?: string } } };
            const message = err.response?.data?.message || 'Failed to login. Please try again.';
            dispatch(loginFailure(message));
            toast.error(message);
        } finally {
            setIsLoading(false);
        }
    }

    if (showWelcomeVideo) {
        return (
            <WelcomeVideo
                onEnded={() => {
                    videoFlags.welcomeSeen = true;
                    // Use loggedInUser from local state or fallback to store user
                    const currentUser = loggedInUser || user;

                    if (nextPath) {
                        router.push(nextPath);
                    } else if (currentUser?.role === ROLES.PATRON) {
                        router.push('/patron/dashboard');
                    } else {
                        router.push('/dashboard');
                    }
                }}
            />
        );
    }

    return (
        <AuthLayout
            title="Welcome back"
            description="Enter your credentials to access your account"
        >
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                        control={form.control}
                        name="emailOrUsername"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel className="text-[#040021] font-semibold">Email or Partnership name</FormLabel>
                                <FormControl>
                                    <div className="relative group">
                                        <UserCircle className="absolute left-3 top-3 h-5 w-5 text-[#8f98a8] group-focus-within:text-[#6639ff] transition-colors" />
                                        <Input
                                            placeholder="Enter email or partnership name"
                                            className="pl-10 h-11 bg-zinc-50 border-zinc-200 focus:bg-white focus:border-[#6639ff] focus:ring-[#6639ff]/20 transition-all"
                                            {...field}
                                        />
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                            <FormItem>
                                <div className="flex items-center justify-between">
                                    <FormLabel className="text-[#040021] font-semibold">Password</FormLabel>
                                    <Link
                                        href="/forgot-password"
                                        className="text-xs font-bold text-[#6639ff] hover:underline underline-offset-4"
                                    >
                                        Forgot password?
                                    </Link>
                                </div>
                                <FormControl>
                                    <div className="relative group">
                                        <Lock className="absolute left-3 top-3 h-5 w-5 text-[#8f98a8] group-focus-within:text-[#6639ff] transition-colors" />
                                        <Input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            className="pl-10 pr-10 h-11 bg-zinc-50 border-zinc-200 focus:bg-white focus:border-[#6639ff] focus:ring-[#6639ff]/20 transition-all"
                                            {...field}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-3 text-[#8f98a8] hover:text-[#040021] transition-colors"
                                        >
                                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                        </button>
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <Button 
                        type="submit" 
                        className="w-full h-12 bg-[#6639ff] hover:bg-[#5229db] text-white font-bold uppercase tracking-wider rounded-md transition-all shadow-lg shadow-[#6639ff]/20" 
                        disabled={isLoading}
                    >
                        {isLoading ? (
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        ) : (
                            <span className="flex items-center justify-center gap-2">
                                Sign In <i className="text-xs fas fa-arrow-right"></i>
                            </span>
                        )}
                    </Button>
                </form>
            </Form>

            <div className="relative my-8 text-center">
                <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-zinc-100"></span>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-4 text-[#8f98a8] font-medium tracking-widest">Or secure access</span>
                </div>
            </div>
            <div className="flex flex-col items-center gap-3">
                <Link href="/register/patron" className='text-[#6639ff] hover:text-[#371e87] text-sm font-semibold'>Register as a patron</Link>
                <a href="https://app.trisonet.com/login" className='text-sm font-medium text-zinc-500 hover:text-zinc-800'>Login as an Infant or Coordinator</a>
            </div>
        </AuthLayout>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={null}>
            <LoginPageContent />
        </Suspense>
    );
}

