import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase";

export async function GET(req: Request) {
    const isAuthed = await isAdminAuthenticated(req);
    if (!isAuthed) {
        return NextResponse.json({ error: "Unauthorized access." }, { status: 401 });
    }

    try {
        const supabaseAdmin = getServiceSupabase();
        const { data: decks, error } = await supabaseAdmin
            .from("resource_decks")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("[Fetch Decks Error]:", error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json({ decks: decks || [] });
    } catch (err: any) {
        return NextResponse.json(
            { error: err.message || "Failed to load resource decks." },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    const isAuthed = await isAdminAuthenticated(req);
    if (!isAuthed) {
        return NextResponse.json({ error: "Unauthorized access." }, { status: 401 });
    }

    try {
        const body = await req.json();
        const {
            session,
            title,
            subtitle,
            theme,
            description,
            pdf_path,
            pdf_storage_key,
            framework_steps,
            becoming_question,
        } = body;

        // Validation
        if (!session || !title || !subtitle || !theme || !description || !pdf_path || !pdf_storage_key || !becoming_question) {
            return NextResponse.json(
                { error: "All slide deck fields and uploaded PDF are required." },
                { status: 400 }
            );
        }

        if (!Array.isArray(framework_steps) || framework_steps.length !== 4) {
            return NextResponse.json(
                { error: "Exactly 4 core framework steps are required." },
                { status: 400 }
            );
        }

        // Clean & trim framework steps
        const cleanedSteps = framework_steps.map((s: string, idx: number) => {
            const trimmed = String(s || "").trim();
            if (!trimmed) {
                return `Step ${idx + 1}`;
            }
            return trimmed;
        });

        const supabaseAdmin = getServiceSupabase();
        const { data, error } = await supabaseAdmin
            .from("resource_decks")
            .insert([
                {
                    session: String(session).trim(),
                    title: String(title).trim(),
                    subtitle: String(subtitle).trim(),
                    theme: String(theme).trim(),
                    description: String(description).trim(),
                    pdf_path: String(pdf_path).trim(),
                    pdf_storage_key: String(pdf_storage_key).trim(),
                    framework_steps: cleanedSteps,
                    becoming_question: String(becoming_question).trim(),
                },
            ])
            .select()
            .single();

        if (error) {
            console.error("[Insert Deck Error]:", error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        // Cache bust the public Resource Hub so the new deck is immediately visible
        revalidatePath("/resources");

        return NextResponse.json({ ok: true, deck: data }, { status: 201 });
    } catch (err: any) {
        console.error("[Create Deck Handler Error]:", err);
        return NextResponse.json(
            { error: err.message || "Failed to create slide deck record." },
            { status: 500 }
        );
    }
}
