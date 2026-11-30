import { NextResponse } from "next/server";
import {
    ADMIN_COOKIE_NAME,
    createAdminToken,
    getAdminCookieOptions,
    isAdminAuthenticated,
    validateAdminPassword,
} from "@/lib/admin-auth";

export async function GET(req: Request) {
    const authenticated = await isAdminAuthenticated(req);
    return NextResponse.json({ authenticated });
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { password, rememberMe = false } = body;

        if (!password || typeof password !== "string") {
            return NextResponse.json(
                { error: "Passphrase is required." },
                { status: 400 }
            );
        }

        const isValid = validateAdminPassword(password);
        if (!isValid) {
            return NextResponse.json(
                { error: "Invalid administrator passphrase." },
                { status: 401 }
            );
        }

        const token = createAdminToken(Boolean(rememberMe));
        const cookieOptions = getAdminCookieOptions(Boolean(rememberMe));

        const response = NextResponse.json({ ok: true });
        response.cookies.set(ADMIN_COOKIE_NAME, token, cookieOptions);
        return response;
    } catch (err: any) {
        return NextResponse.json(
            { error: err.message || "Authentication error." },
            { status: 500 }
        );
    }
}

export async function DELETE() {
    const response = NextResponse.json({ ok: true });
    response.cookies.set(ADMIN_COOKIE_NAME, "", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 0,
    });
    return response;
}
