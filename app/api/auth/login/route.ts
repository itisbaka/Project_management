import { NextResponse } from "next/server";

import { createSession, validateCredentials } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as {
      email?: string;
      password?: string;
    };

    if (!input.email?.trim() || !input.password) {
      return NextResponse.json(
        { ok: false, error: "Email and password are required." },
        { status: 400 }
      );
    }

    const user = await validateCredentials(
      input.email.trim().toLowerCase(),
      input.password
    );

    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await createSession(user.id);

    return NextResponse.json({ ok: true, data: user });
  } catch (error) {
    console.error("Login failed:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to log in." },
      { status: 500 }
    );
  }
}
