'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { CoopEmploymentStatus } from '@/store/api/coopApi';

type Field = {
    key: string;
    label: string;
    type?: 'text' | 'textarea' | 'select' | 'number';
    required?: boolean;
    options?: string[];
    placeholder?: string;
    max?: number;
    wide?: boolean;
};

export const EMPLOYMENT_OPTIONS: { value: CoopEmploymentStatus; label: string }[] = [
    { value: 'employed', label: 'Employed' },
    { value: 'self_employed', label: 'Self-employed / business owner' },
    { value: 'student', label: 'Student' },
    { value: 'unemployed', label: 'Unemployed' },
    { value: 'retired', label: 'Retired' },
];

/** The extra questions for each status. Must match employmentDetailSchemas in the backend's coop.validation.ts. */
export const EMPLOYMENT_FIELDS: Record<CoopEmploymentStatus, Field[]> = {
    employed: [
        { key: 'jobTitle', label: 'Job title', required: true, placeholder: 'e.g. Accountant' },
        { key: 'employerName', label: 'Employer name', required: true, placeholder: 'Company or organisation' },
        { key: 'employmentType', label: 'Employment type', type: 'select', required: true, options: ['Full-time', 'Part-time', 'Contract'] },
        { key: 'officeAddress', label: 'Office address', type: 'textarea', required: true, max: 1000, wide: true },
    ],
    self_employed: [
        { key: 'businessName', label: 'Business name', required: true },
        { key: 'natureOfBusiness', label: 'What your business does', required: true, placeholder: 'e.g. Fashion design, POS, farming' },
        { key: 'yearsInBusiness', label: 'Years in business', type: 'number', placeholder: 'e.g. 3' },
        { key: 'cacNumber', label: 'CAC registration number', placeholder: 'If registered', max: 50 },
        { key: 'businessAddress', label: 'Business address', type: 'textarea', required: true, max: 1000, wide: true },
    ],
    student: [
        { key: 'institution', label: 'School / institution', required: true },
        { key: 'courseOfStudy', label: 'Course of study', required: true },
        { key: 'level', label: 'Level / year', placeholder: 'e.g. 300 level', max: 50 },
        { key: 'expectedGraduation', label: 'Expected graduation year', placeholder: 'e.g. 2028', max: 20 },
    ],
    unemployed: [
        { key: 'previousOccupation', label: 'Previous occupation', placeholder: 'If any' },
        { key: 'meansOfSupport', label: 'How you currently support yourself', type: 'textarea', required: true, wide: true, placeholder: 'e.g. Family support, savings, part-time gigs' },
    ],
    retired: [
        { key: 'previousOccupation', label: 'What you did before retiring', required: true },
        { key: 'formerEmployer', label: 'Former employer', placeholder: 'If any' },
    ],
};

/** Keeps only the answers that belong to the chosen status, trimmed, with blanks as null. */
export function employmentDetailsFor(status: CoopEmploymentStatus, details: Record<string, string>) {
    return Object.fromEntries(EMPLOYMENT_FIELDS[status].map((f) => {
        const value = (details[f.key] ?? '').trim();
        return [f.key, value === '' ? null : f.type === 'number' ? Number(value) : value];
    }));
}

const optional = <span className="normal-case tracking-normal font-medium">(optional)</span>;
const selectClass = 'w-full appearance-none pr-12 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-zinc-300 border';

export function EmploymentFields({ status, details, onStatus, onDetail, inputClass, labelClass }: {
    status: CoopEmploymentStatus | '';
    details: Record<string, string>;
    onStatus: (status: CoopEmploymentStatus) => void;
    onDetail: (key: string, value: string) => void;
    inputClass: string;
    labelClass: string;
}) {
    return (
        <div className="space-y-5">
            <div className="space-y-2.5 sm:max-w-md">
                <Label htmlFor="employment-status" className={labelClass}>Employment status</Label>
                <div className="relative">
                    <select
                        id="employment-status"
                        required
                        value={status}
                        onChange={(e) => onStatus(e.target.value as CoopEmploymentStatus)}
                        className={cn(inputClass, selectClass, !status && 'text-zinc-400')}
                    >
                        <option value="" disabled>Select your employment status</option>
                        {EMPLOYMENT_OPTIONS.map((o) => <option key={o.value} value={o.value} className="text-zinc-900">{o.label}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                </div>
            </div>

            <AnimatePresence mode="wait">
                {status && (
                    <motion.div
                        key={status}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18 }}
                        className="grid gap-5 sm:grid-cols-2 rounded-[1.5rem] border border-zinc-100 bg-zinc-50/40 p-5 sm:p-6"
                    >
                        {EMPLOYMENT_FIELDS[status].map((f) => {
                            const id = `employment-${f.key}`;
                            const value = details[f.key] ?? '';
                            const change = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onDetail(f.key, e.target.value);
                            return (
                                <div key={f.key} className={`space-y-2.5 ${f.wide ? 'sm:col-span-2' : ''}`}>
                                    <Label htmlFor={id} className={labelClass}>{f.label} {!f.required && optional}</Label>
                                    {f.type === 'textarea' ? (
                                        <Textarea id={id} className="min-h-24 px-6 py-4 rounded-[1.2rem] bg-white border-zinc-100 font-bold text-zinc-900" value={value} onChange={change} required={f.required} minLength={f.required ? 2 : undefined} maxLength={f.max ?? 255} placeholder={f.placeholder} />
                                    ) : f.type === 'select' ? (
                                        <div className="relative">
                                            <select id={id} value={value} onChange={change} required={f.required} className={cn(inputClass, selectClass, 'bg-white', !value && 'text-zinc-400')}>
                                                <option value="" disabled>Select</option>
                                                {f.options!.map((o) => <option key={o} value={o} className="text-zinc-900">{o}</option>)}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                                        </div>
                                    ) : (
                                        <Input
                                            id={id}
                                            className={cn(inputClass, 'bg-white')}
                                            type={f.type === 'number' ? 'number' : 'text'}
                                            inputMode={f.type === 'number' ? 'numeric' : undefined}
                                            min={f.type === 'number' ? 0 : undefined}
                                            max={f.type === 'number' ? 100 : undefined}
                                            value={value}
                                            onChange={change}
                                            required={f.required}
                                            minLength={f.required ? 2 : undefined}
                                            maxLength={f.type === 'number' ? undefined : f.max ?? 255}
                                            placeholder={f.placeholder}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
