'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
    Lock,
    KeyRound,
    UploadCloud,
    Trash2,
    CheckCircle2,
    AlertCircle,
    Loader2,
    FileText,
    LogOut,
    Eye,
    PlusCircle,
    ArrowUpRight,
    Sparkles,
    ShieldAlert,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface DynamicDeck {
    id: string;
    session: string;
    title: string;
    subtitle: string;
    theme: string;
    description: string;
    pdf_path: string;
    pdf_storage_key: string;
    framework_steps: string[];
    becoming_question: string;
    created_at: string;
}

export default function AdminResourcesPage() {
    // Auth state
    const [authChecking, setAuthChecking] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');
    const [rememberMe, setRememberMe] = useState(true);
    const [authError, setAuthError] = useState('');
    const [authLoading, setAuthLoading] = useState(false);

    // Form state
    const [file, setFile] = useState<File | null>(null);
    const [session, setSession] = useState('');
    const [title, setTitle] = useState('');
    const [subtitle, setSubtitle] = useState('');
    const [theme, setTheme] = useState('');
    const [description, setDescription] = useState('');
    const [frameworkSteps, setFrameworkSteps] = useState(['', '', '', '']);
    const [becomingQuestion, setBecomingQuestion] = useState('');

    // Submission & Decks State
    const [submitting, setSubmitting] = useState(false);
    const [submitStep, setSubmitStep] = useState<string>('');
    const [formSuccess, setFormSuccess] = useState('');
    const [formError, setFormError] = useState('');

    const [decks, setDecks] = useState<DynamicDeck[]>([]);
    const [decksLoading, setDecksLoading] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [confirmDeleteDeck, setConfirmDeleteDeck] = useState<DynamicDeck | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Check authentication on initial load
    useEffect(() => {
        async function checkAuth() {
            try {
                const res = await fetch('/api/admin/auth');
                const data = await res.json();
                if (data.authenticated) {
                    setIsAuthenticated(true);
                    loadDecks();
                }
            } catch (err) {
                console.error('Failed to check auth:', err);
            } finally {
                setAuthChecking(false);
            }
        }
        checkAuth();
    }, []);

    // Load dynamic decks from Supabase
    const loadDecks = async () => {
        setDecksLoading(true);
        try {
            const res = await fetch('/api/admin/resources');
            if (res.ok) {
                const data = await res.json();
                setDecks(data.decks || []);
            }
        } catch (err) {
            console.error('Failed to load decks:', err);
        } finally {
            setDecksLoading(false);
        }
    };

    // Handle passphrase submission
    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthLoading(true);
        setAuthError('');

        try {
            const res = await fetch('/api/admin/auth', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: passwordInput, rememberMe }),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Invalid administrator passphrase.');
            }

            setIsAuthenticated(true);
            setPasswordInput('');
            loadDecks();
        } catch (err: any) {
            setAuthError(err.message || 'Login failed.');
        } finally {
            setAuthLoading(false);
        }
    };

    // Handle logout
    const handleLogout = async () => {
        try {
            await fetch('/api/admin/auth', { method: 'DELETE' });
            setIsAuthenticated(false);
            setDecks([]);
        } catch (err) {
            console.error('Logout error:', err);
        }
    };

    // Update single framework step
    const handleStepChange = (index: number, value: string) => {
        const next = [...frameworkSteps];
        next[index] = value;
        setFrameworkSteps(next);
    };

    // Handle form submit (direct client-to-Supabase Storage upload + metadata insert)
    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError('');
        setFormSuccess('');

        if (!file) {
            setFormError('Please select a PDF slide deck to upload.');
            return;
        }

        if (!file.name.toLowerCase().endsWith('.pdf')) {
            setFormError('Only PDF documents are supported for slide decks.');
            return;
        }

        if (frameworkSteps.some((step) => !step.trim())) {
            setFormError('Please fill in all 4 core framework steps.');
            return;
        }

        setSubmitting(true);

        try {
            // Step 1: Request signed upload URL from server
            setSubmitStep('Generating signed storage token...');
            const urlRes = await fetch('/api/admin/resources/upload-url', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fileName: file.name,
                    fileSize: file.size,
                    fileType: file.type || 'application/pdf',
                }),
            });

            const urlData = await urlRes.json();
            if (!urlRes.ok) {
                throw new Error(urlData.error || 'Failed to initialize secure upload.');
            }

            const { signedUrl, token, path: storagePath, storageKey, publicUrl } = urlData;

            // Step 2: Upload file directly to Supabase Storage (Bypasses Vercel 4.5MB payload limit)
            setSubmitStep('Uploading PDF directly to Supabase Storage...');
            const { error: uploadError } = await supabase.storage
                .from('resources')
                .uploadToSignedUrl(storagePath, token, file);

            if (uploadError) {
                console.warn('uploadToSignedUrl failed, trying direct PUT:', uploadError);
                // Fallback direct PUT using signed URL
                const directUploadRes = await fetch(signedUrl, {
                    method: 'PUT',
                    headers: { 'Content-Type': file.type || 'application/pdf' },
                    body: file,
                });
                if (!directUploadRes.ok) {
                    throw new Error('Failed to upload PDF to Supabase Storage.');
                }
            }

            // Step 3: Insert deck metadata into Supabase
            setSubmitStep('Publishing slide deck metadata...');
            const metaRes = await fetch('/api/admin/resources', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    session,
                    title,
                    subtitle,
                    theme,
                    description,
                    pdf_path: publicUrl,
                    pdf_storage_key: storageKey,
                    framework_steps: frameworkSteps,
                    becoming_question: becomingQuestion,
                }),
            });

            const metaData = await metaRes.json();
            if (!metaRes.ok) {
                throw new Error(metaData.error || 'Failed to save slide deck record.');
            }

            setFormSuccess(`"${title}" successfully published to Resource Hub!`);

            // Reset form fields
            setFile(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
            setSession('');
            setTitle('');
            setSubtitle('');
            setTheme('');
            setDescription('');
            setFrameworkSteps(['', '', '', '']);
            setBecomingQuestion('');

            // Reload deck list
            loadDecks();
        } catch (err: any) {
            setFormError(err.message || 'An unexpected error occurred.');
        } finally {
            setSubmitting(false);
            setSubmitStep('');
        }
    };

    // Execute deck deletion
    const handleDeleteDeck = async () => {
        if (!confirmDeleteDeck) return;
        setDeletingId(confirmDeleteDeck.id);

        try {
            const res = await fetch(`/api/admin/resources/${confirmDeleteDeck.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to delete slide deck.');
            }

            setDecks((prev) => prev.filter((d) => d.id !== confirmDeleteDeck.id));
            setConfirmDeleteDeck(null);
        } catch (err: any) {
            alert(err.message || 'Failed to delete slide deck.');
        } finally {
            setDeletingId(null);
        }
    };

    // Loading Splash
    if (authChecking) {
        return (
            <div className="min-h-[70vh] flex items-center justify-center">
                <div className="flex items-center gap-3 text-brand-muted text-sm">
                    <Loader2 className="w-5 h-5 animate-spin text-brand-gold" />
                    <span>Verifying administrative authorization...</span>
                </div>
            </div>
        );
    }

    // Locked Screen View
    if (!isAuthenticated) {
        return (
            <div className="min-h-[75vh] flex items-center justify-center px-6 py-16">
                <div className="w-full max-w-md rounded-3xl border border-white/10 bg-brand-slate/40 p-8 sm:p-10 shadow-2xl space-y-6">
                    <div className="text-center space-y-3">
                        <div className="w-14 h-14 rounded-2xl bg-brand-gold/10 border border-brand-gold/30 text-brand-gold flex items-center justify-center mx-auto">
                            <Lock className="w-6 h-6" />
                        </div>
                        <span className="text-[10px] font-bold tracking-widest text-brand-gold uppercase block">
                            Internal Portal
                        </span>
                        <h1 className="text-2xl font-black text-brand-white">
                            Resource Management
                        </h1>
                        <p className="text-xs text-brand-muted">
                            Enter the administrator passphrase to manage Sunday Session slide decks and public frameworks.
                        </p>
                    </div>

                    {authError && (
                        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{authError}</span>
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-brand-white">
                                Master Passphrase
                            </label>
                            <div className="relative">
                                <KeyRound className="w-4 h-4 text-brand-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="password"
                                    required
                                    autoFocus
                                    placeholder="Enter administrator password..."
                                    value={passwordInput}
                                    onChange={(e) => setPasswordInput(e.target.value)}
                                    className="w-full bg-brand-navy border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-white placeholder-brand-muted/50 focus:outline-none focus:border-brand-gold transition"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1">
                            <label className="flex items-center gap-2 text-brand-muted cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    className="rounded accent-brand-gold"
                                />
                                <span>Remember me for 30 days</span>
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={authLoading}
                            className="w-full bg-brand-gold text-brand-navy font-bold py-3.5 rounded-full text-xs uppercase tracking-wider hover:brightness-110 transition shadow-md shadow-brand-gold/20 flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {authLoading ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Verifying...</span>
                                </>
                            ) : (
                                <span>Access Resource Portal</span>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    // Authenticated Dashboard View
    return (
        <div className="max-w-6xl mx-auto px-6 py-12 space-y-12">
            {/* Top Navigation & Status Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
                <div className="space-y-1">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-brand-gold/30 bg-brand-gold/10 text-brand-gold text-xs font-semibold">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Executive Backoffice</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-brand-white">
                        Weekly Resource Hub Admin
                    </h1>
                    <p className="text-xs text-brand-muted">
                        Publish new Sunday Session decks directly to Supabase Storage and manage public materials.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <Link
                        href="/resources"
                        target="_blank"
                        className="inline-flex items-center gap-1.5 text-xs text-brand-gold border border-brand-gold/30 bg-brand-gold/5 hover:bg-brand-gold/15 px-4 py-2.5 rounded-full transition"
                    >
                        <span>View Public Hub</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                    <button
                        onClick={handleLogout}
                        className="inline-flex items-center gap-1.5 text-xs text-brand-muted hover:text-brand-white border border-white/10 hover:border-white/20 bg-brand-slate/40 px-4 py-2.5 rounded-full transition"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Log Out</span>
                    </button>
                </div>
            </div>

            {/* Notification Alerts */}
            {formSuccess && (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>{formSuccess}</span>
                    </div>
                    <button
                        onClick={() => setFormSuccess('')}
                        className="text-xs text-emerald-400/70 hover:text-emerald-400"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {formError && (
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        <span>{formError}</span>
                    </div>
                    <button
                        onClick={() => setFormError('')}
                        className="text-xs text-red-400/70 hover:text-red-400"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {/* Section 1: Upload New Session Slide Deck Form */}
            <div className="rounded-3xl border border-white/10 bg-brand-slate/30 p-6 sm:p-10 space-y-8">
                <div className="space-y-1">
                    <div className="flex items-center gap-2 text-brand-gold">
                        <PlusCircle className="w-5 h-5" />
                        <h2 className="text-xl font-bold text-brand-white">
                            Upload New Sunday Session Deck
                        </h2>
                    </div>
                    <p className="text-xs text-brand-muted">
                        PDF files are uploaded straight to Supabase Storage via signed URLs to bypass serverless payload limits.
                    </p>
                </div>

                <form onSubmit={handleFormSubmit} className="space-y-6">
                    {/* PDF File Picker */}
                    <div className="space-y-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                            Slide Deck PDF File <span className="text-brand-gold">*</span>
                        </label>
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed border-white/15 hover:border-brand-gold/50 rounded-2xl p-6 sm:p-8 bg-brand-navy/60 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3 group"
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".pdf,application/pdf"
                                required
                                onChange={(e) => {
                                    if (e.target.files && e.target.files[0]) {
                                        setFile(e.target.files[0]);
                                    }
                                }}
                                className="hidden"
                            />
                            <div className="w-12 h-12 rounded-xl bg-brand-gold/10 border border-brand-gold/20 text-brand-gold flex items-center justify-center group-hover:scale-105 transition-transform">
                                <UploadCloud className="w-6 h-6" />
                            </div>
                            {file ? (
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-brand-white">{file.name}</p>
                                    <p className="text-xs text-brand-gold">
                                        {(file.size / (1024 * 1024)).toFixed(2)} MB • Ready for signed upload
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-brand-white">
                                        Click to browse or drag and drop slide deck
                                    </p>
                                    <p className="text-xs text-brand-muted">
                                        PDF format only • Direct upload supports decks exceeding 20 MB
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Session Tag & Title */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                                Session Identifier <span className="text-brand-gold">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Sunday Session 05"
                                value={session}
                                onChange={(e) => setSession(e.target.value)}
                                className="w-full bg-brand-navy border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-white placeholder-brand-muted/40 focus:outline-none focus:border-brand-gold transition"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                                Primary Deck Title <span className="text-brand-gold">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. The Anatomy of Courage"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full bg-brand-navy border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-white placeholder-brand-muted/40 focus:outline-none focus:border-brand-gold transition"
                            />
                        </div>
                    </div>

                    {/* Subtitle & Theme */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                                Deck Subtitle <span className="text-brand-gold">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Breaking Past Comfortable Excuses"
                                value={subtitle}
                                onChange={(e) => setSubtitle(e.target.value)}
                                className="w-full bg-brand-navy border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-white placeholder-brand-muted/40 focus:outline-none focus:border-brand-gold transition"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                                Focus Theme <span className="text-brand-gold">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Radical Ownership & Execution"
                                value={theme}
                                onChange={(e) => setTheme(e.target.value)}
                                className="w-full bg-brand-navy border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-white placeholder-brand-muted/40 focus:outline-none focus:border-brand-gold transition"
                            />
                        </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-1.5">
                        <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                            Executive Summary / Description <span className="text-brand-gold">*</span>
                        </label>
                        <textarea
                            required
                            rows={3}
                            placeholder="Provide a concise 2-3 sentence overview of this session's core lessons..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className="w-full bg-brand-navy border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-white placeholder-brand-muted/40 focus:outline-none focus:border-brand-gold transition resize-none"
                        />
                    </div>

                    {/* 4 Framework Steps */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                                Core Framework Steps (4 Key Anchors) <span className="text-brand-gold">*</span>
                            </label>
                            <span className="text-[11px] text-brand-muted">Used for public framework pills</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {frameworkSteps.map((step, idx) => (
                                <div key={idx} className="space-y-1">
                                    <span className="text-[10px] font-bold text-brand-gold uppercase tracking-wider">
                                        Step {idx + 1}
                                    </span>
                                    <input
                                        type="text"
                                        required
                                        placeholder={`e.g. ${idx + 1}. ${['Awareness', 'Decision', 'Action', 'Consistency'][idx]}`}
                                        value={step}
                                        onChange={(e) => handleStepChange(idx, e.target.value)}
                                        className="w-full bg-brand-navy border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-brand-white placeholder-brand-muted/40 focus:outline-none focus:border-brand-gold transition"
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* The Becoming Question */}
                    <div className="space-y-1.5">
                        <label className="block text-xs font-bold uppercase tracking-wider text-brand-white">
                            The Becoming Question <span className="text-brand-gold">*</span>
                        </label>
                        <textarea
                            required
                            rows={2}
                            placeholder="What probing question was assigned to Becomers for reflection this week?"
                            value={becomingQuestion}
                            onChange={(e) => setBecomingQuestion(e.target.value)}
                            className="w-full bg-brand-navy border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-white placeholder-brand-muted/40 focus:outline-none focus:border-brand-gold transition resize-none"
                        />
                    </div>

                    {/* Submit Action */}
                    <div className="pt-2">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-brand-gold text-brand-navy font-bold px-8 py-4 rounded-full text-xs uppercase tracking-wider hover:brightness-110 transition shadow-lg shadow-brand-gold/20 disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>{submitStep || 'Processing...'}</span>
                                </>
                            ) : (
                                <>
                                    <UploadCloud className="w-4 h-4" />
                                    <span>Publish Sunday Session Deck</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            {/* Section 2: Uploaded Dynamic Decks Manager */}
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-brand-white">
                            Published Dynamic Decks ({decks.length})
                        </h2>
                        <p className="text-xs text-brand-muted">
                            Decks stored in Supabase appearing live on the public Resource Hub.
                        </p>
                    </div>
                    <button
                        onClick={loadDecks}
                        disabled={decksLoading}
                        className="text-xs text-brand-muted hover:text-brand-white transition"
                    >
                        {decksLoading ? 'Refreshing...' : 'Refresh List'}
                    </button>
                </div>

                {decks.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-brand-slate/20 p-10 text-center space-y-2">
                        <FileText className="w-8 h-8 text-brand-muted mx-auto opacity-50" />
                        <p className="text-sm font-semibold text-brand-white">No dynamic decks published yet</p>
                        <p className="text-xs text-brand-muted">
                            The public Resource Hub is currently rendering the 3 core static keynote decks. Use the form above to add weekly session materials.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {decks.map((deck) => (
                            <div
                                key={deck.id}
                                className="rounded-2xl border border-white/10 bg-brand-slate/30 p-5 space-y-4 flex flex-col justify-between hover:border-white/20 transition"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-[10px] font-bold">
                                        <span className="text-brand-gold uppercase tracking-wider">
                                            {deck.session}
                                        </span>
                                        <span className="text-brand-muted">
                                            {new Date(deck.created_at).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <h3 className="font-bold text-base text-brand-white leading-snug">
                                        {deck.title}
                                    </h3>
                                    <p className="text-xs text-brand-muted line-clamp-2">
                                        {deck.description}
                                    </p>
                                </div>

                                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                                    <a
                                        href={deck.pdf_path}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs text-brand-white/80 hover:text-brand-gold transition"
                                    >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>Preview PDF</span>
                                    </a>

                                    <button
                                        onClick={() => setConfirmDeleteDeck(deck)}
                                        disabled={deletingId === deck.id}
                                        className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>Delete</span>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {confirmDeleteDeck && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
                    <div className="w-full max-w-md rounded-3xl border border-red-500/30 bg-brand-slate p-6 sm:p-8 space-y-5 shadow-2xl">
                        <div className="flex items-center gap-3 text-red-400">
                            <ShieldAlert className="w-6 h-6 shrink-0" />
                            <h3 className="text-lg font-black text-brand-white">Confirm Deck Removal</h3>
                        </div>

                        <p className="text-xs text-brand-muted leading-relaxed">
                            Are you sure you want to delete <strong className="text-brand-white">&ldquo;{confirmDeleteDeck.title}&rdquo;</strong> ({confirmDeleteDeck.session})?
                            <br />
                            This will permanently remove the database record and delete the PDF file from Supabase Storage.
                        </p>

                        <div className="flex items-center justify-end gap-3 pt-2">
                            <button
                                onClick={() => setConfirmDeleteDeck(null)}
                                className="px-5 py-2.5 rounded-full border border-white/10 text-xs text-brand-muted hover:text-brand-white transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleDeleteDeck}
                                disabled={Boolean(deletingId)}
                                className="px-5 py-2.5 rounded-full bg-red-500 hover:bg-red-600 text-white font-bold text-xs transition flex items-center gap-1.5"
                            >
                                {deletingId ? (
                                    <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>Deleting...</span>
                                    </>
                                ) : (
                                    <span>Delete Slide Deck</span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
