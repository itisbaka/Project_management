import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { HttpError, requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    await requireAuth();

    const templates = await prisma.projectTemplate.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        updater: { select: { id: true, name: true, email: true } },
        schedule: {
          include: {
            activities: { orderBy: { sortOrder: "asc" } },
            dependencies: true,
          },
        },
      },
    });

    return NextResponse.json({ ok: true, data: { templates } });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    console.error("Failed to list templates:", error);
    return NextResponse.json({ ok: false, error: "Unable to load templates." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth();

    const input = (await request.json()) as {
      name?: string;
      description?: string;
      category?: string;
    };

    if (!input.name?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Template name is required." },
        { status: 400 }
      );
    }

    const template = await prisma.projectTemplate.create({
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        category: input.category?.trim() || null,
        status: "Draft",
        createdBy: user.id,
        updatedBy: user.id,
        schedule: {
          create: { name: `${input.name.trim()} Schedule` },
        },
      },
      include: {
        creator: { select: { id: true, name: true, email: true } },
        updater: { select: { id: true, name: true, email: true } },
        schedule: { include: { activities: true, dependencies: true } },
      },
    });

    return NextResponse.json({ ok: true, data: template }, { status: 201 });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    console.error("Failed to create template:", error);
    return NextResponse.json({ ok: false, error: "Unable to create template." }, { status: 500 });
  }
}
