import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase";

interface RouteContext {
    params: Promise<{ id: string }>;
}

export async function DELETE(req: Request, context: RouteContext) {
    const isAuthed = await isAdminAuthenticated(req);
    if (!isAuthed) {
        return NextResponse.json({ error: "Unauthorized access." }, { status: 401 });
    }

    try {
        const { id } = await context.params;
        if (!id) {
            return NextResponse.json({ error: "Missing deck ID." }, { status: 400 });
        }

        const supabaseAdmin = getServiceSupabase();

        // 1. Fetch deck to retrieve storage key
        const { data: deck, error: fetchError } = await supabaseAdmin
            .from("resource_decks")
            .select("id, pdf_storage_key")
            .eq("id", id)
            .single();

        if (fetchError || !deck) {
            return NextResponse.json(
                { error: "Slide deck record not found." },
                { status: 404 }
            );
        }

        // 2. Remove file from Supabase Storage if storage key exists
        if (deck.pdf_storage_key) {
            const { error: storageError } = await supabaseAdmin.storage
                .from("resources")
                .remove([deck.pdf_storage_key]);

            if (storageError) {
                console.warn(
                    `[Storage Deletion Warning]: Could not delete file ${deck.pdf_storage_key}:`,
                    storageError.message
                );
            }
        }

        // 3. Delete database record
        const { error: deleteError } = await supabaseAdmin
            .from("resource_decks")
            .delete()
            .eq("id", id);

        if (deleteError) {
            console.error("[Database Deletion Error]:", deleteError);
            return NextResponse.json({ error: deleteError.message }, { status: 500 });
        }

        // 4. Invalidate public hub cache
        revalidatePath("/resources");

        return NextResponse.json({ ok: true, deletedId: id });
    } catch (err: any) {
        console.error("[Delete Deck Handler Error]:", err);
        return NextResponse.json(
            { error: err.message || "Failed to delete slide deck." },
            { status: 500 }
        );
    }
}
