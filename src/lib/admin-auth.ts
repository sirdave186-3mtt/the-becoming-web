import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "becoming_admin_session";

function getSecretKey(): string {
    const password = process.env.ADMIN_PASSWORD;
    if (!password) {
        throw new Error("ADMIN_PASSWORD is not configured in environment variables.");
    }
    return password;
}

/**
 * Returns security-hardened cookie configuration meeting safeguard requirements:
 * httpOnly: true, sameSite: 'lax', secure: production, with dynamic maxAge.
 */
export function getAdminCookieOptions(rememberMe: boolean = false) {
    const maxAge = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24; // 30 days vs 24 hours
    return {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge,
    };
}

/**
 * Creates an HMAC-signed authentication token with embedded timestamp & remember flag.
 */
export function createAdminToken(rememberMe: boolean = false): string {
    const secret = getSecretKey();
    const timestamp = Date.now().toString();
    const payload = `${timestamp}:${rememberMe ? "1" : "0"}`;
    const signature = crypto
        .createHmac("sha256", secret)
        .update(payload)
        .digest("hex");
    return `${payload}:${signature}`;
}

/**
 * Verifies the validity, expiry, and signature of an admin session token.
 */
export function verifyAdminToken(token: string): boolean {
    try {
        if (!token) return false;
        const secret = getSecretKey();
        const parts = token.split(":");
        if (parts.length !== 3) return false;

        const [timestampStr, rememberFlag, signature] = parts;
        const payload = `${timestampStr}:${rememberFlag}`;
        const expectedSignature = crypto
            .createHmac("sha256", secret)
            .update(payload)
            .digest("hex");

        if (
            !crypto.timingSafeEqual(
                Buffer.from(signature, "hex"),
                Buffer.from(expectedSignature, "hex")
            )
        ) {
            return false;
        }

        const timestamp = parseInt(timestampStr, 10);
        if (isNaN(timestamp)) return false;

        const maxDuration =
            rememberFlag === "1"
                ? 1000 * 60 * 60 * 24 * 30 // 30 days
                : 1000 * 60 * 60 * 24; // 24 hours

        if (Date.now() - timestamp > maxDuration) {
            return false;
        }

        return true;
    } catch {
        return false;
    }
}

/**
 * Validates a plaintext passphrase against the environment variable.
 */
export function validateAdminPassword(providedPassword: string): boolean {
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword || !providedPassword) return false;

    // Use timingSafeEqual to avoid timing attack leakage
    const bufA = Buffer.from(providedPassword);
    const bufB = Buffer.from(adminPassword);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies if the incoming request or current Next.js cookies have an authenticated admin session.
 */
export async function isAdminAuthenticated(req?: Request): Promise<boolean> {
    // 1. Try checking request cookie header if available
    if (req) {
        const cookieHeader = req.headers.get("cookie");
        if (cookieHeader) {
            const match = cookieHeader
                .split(";")
                .map((c) => c.trim())
                .find((c) => c.startsWith(`${ADMIN_COOKIE_NAME}=`));
            if (match) {
                const token = decodeURIComponent(match.split("=")[1]);
                if (verifyAdminToken(token)) return true;
            }
        }
    }

    // 2. Fall back to next/headers cookies()
    try {
        const cookieStore = await cookies();
        const sessionCookie = cookieStore.get(ADMIN_COOKIE_NAME);
        if (sessionCookie && verifyAdminToken(sessionCookie.value)) {
            return true;
        }
    } catch {
        // cookies() might throw outside of request context
    }

    return false;
}
