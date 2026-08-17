import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { createSession, hashPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      passwordConfirm?: string;
    };

    if (!input.name?.trim() || !input.email?.trim() || !input.password) {
      return NextResponse.json(
        { ok: false, error: "Name, email and password are required." },
        { status: 400 }
      );
    }

    if (input.passwordConfirm !== undefined && input.password !== input.passwordConfirm) {
      return NextResponse.json(
        { ok: false, error: "Passwords do not match." },
        { status: 400 }
      );
    }

    if (input.password.length < 8) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const email = input.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        name: input.name.trim(),
        email,
        passwordHash,
      },
    });

    await createSession(user.id);

    return NextResponse.json(
      {
        ok: true,
        data: { id: user.id, name: user.name, email: user.email, role: user.role },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup failed:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to create account." },
      { status: 500 }
    );
  }
}
