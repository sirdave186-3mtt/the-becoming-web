import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getServiceSupabase } from "@/lib/supabase";

export async function POST(req: Request) {
    const isAuthed = await isAdminAuthenticated(req);
    if (!isAuthed) {
        return NextResponse.json({ error: "Unauthorized access." }, { status: 401 });
    }

    try {
        const body = await req.json();
        const { fileName } = body;

        if (!fileName || typeof fileName !== "string") {
            return NextResponse.json(
                { error: "A valid PDF filename is required." },
                { status: 400 }
            );
        }

        // Clean & sanitize filename
        const safeBaseName = fileName
            .toLowerCase()
            .replace(/[^a-z0-9.-]/g, "-")
            .replace(/-+/g, "-");

        const finalName = safeBaseName.endsWith(".pdf")
            ? safeBaseName
            : `${safeBaseName}.pdf`;

        // Generate distinct storage key within the 'resources' bucket
        const storageKey = `decks/${Date.now()}-${finalName}`;

        const supabaseAdmin = getServiceSupabase();

        // Generate signed upload URL valid for 15 minutes
        const { data, error } = await supabaseAdmin.storage
            .from("resources")
            .createSignedUploadUrl(storageKey);

        if (error || !data) {
            console.error("[Storage Signed URL Error]:", error);
            return NextResponse.json(
                { error: error?.message || "Failed to generate storage upload URL." },
                { status: 500 }
            );
        }

        // Construct the permanent public URL for the file in public bucket 'resources'
        const { data: publicUrlData } = supabaseAdmin.storage
            .from("resources")
            .getPublicUrl(storageKey);

        return NextResponse.json({
            signedUrl: data.signedUrl,
            token: data.token,
            path: data.path,
            storageKey,
            publicUrl: publicUrlData.publicUrl,
        });
    } catch (err: any) {
        console.error("[Upload URL Handler Error]:", err);
        return NextResponse.json(
            { error: err.message || "Failed to process upload request." },
            { status: 500 }
        );
    }
}
