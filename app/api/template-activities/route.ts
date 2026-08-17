import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { HttpError, requireAuth } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await requireAuth();

    const input = (await request.json()) as {
      scheduleId?: string;
      code?: string;
      name?: string;
      parentId?: string | null;
      durationDays?: number | null;
      isMilestone?: boolean;
      isCritical?: boolean;
      sortOrder?: number;
    };

    if (!input.scheduleId) {
      return NextResponse.json(
        { ok: false, error: "scheduleId is required." },
        { status: 400 }
      );
    }
    if (!input.code?.trim() || !input.name?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Activity code and name are required." },
        { status: 400 }
      );
    }

    const schedule = await prisma.templateSchedule.findUnique({
      where: { id: input.scheduleId },
    });
    if (!schedule) {
      return NextResponse.json(
        { ok: false, error: "Template schedule not found." },
        { status: 404 }
      );
    }

    const activity = await prisma.templateActivity.create({
      data: {
        scheduleId: input.scheduleId,
        parentId: input.parentId ?? null,
        code: input.code.trim(),
        name: input.name.trim(),
        durationDays: input.durationDays ?? null,
        isMilestone: input.isMilestone ?? false,
        isCritical: input.isCritical ?? false,
        sortOrder: input.sortOrder ?? 0,
      },
    });

    return NextResponse.json({ ok: true, data: activity }, { status: 201 });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    console.error("Failed to create template activity:", error);
    return NextResponse.json(
      { ok: false, error: "Unable to create activity." },
      { status: 500 }
    );
  }
}
