import { and, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { customScenarios } from "@/db/schema";
import { getActorIdentity } from "@/lib/auth";
import type { ClientPersonaId } from "@/lib/methodologies";
import type { CustomScenarioDTO } from "@/types/trainer";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const trackFilter = url.searchParams.get("track");
    const { user } = await getActorIdentity();
    const db = getDb();

    const rows = user
      ? await db
          .select()
          .from(customScenarios)
          .where(eq(customScenarios.userId, user.id))
          .orderBy(desc(customScenarios.createdAt))
      : await db
          .select()
          .from(customScenarios)
          .where(isNull(customScenarios.userId))
          .orderBy(desc(customScenarios.createdAt))
          .limit(15);

    const scenarios: CustomScenarioDTO[] = rows
      .filter((r) => !trackFilter || r.track === trackFilter)
      .map((r) => ({
        id: r.id,
        track: r.track,
        title: r.title,
        methodology: r.methodology,
        productName: r.productName,
        productDescription: r.productDescription,
        targetAudience: r.targetAudience,
        clientPersona: (r.clientPersona as ClientPersonaId) || "skeptical",
        customObjections: r.customObjections,
        createdAt: r.createdAt.toISOString(),
      }));

    return NextResponse.json({ scenarios });
  } catch (err) {
    console.error("List scenarios error:", err);
    return NextResponse.json({ scenarios: [] });
  }
}

const createScenarioSchema = z.object({
  track: z.enum(["sales", "interview"]).default("sales"),
  title: z.string().trim().min(2),
  methodology: z.string().nullable().optional(),
  productName: z.string().trim().min(2),
  productDescription: z.string().trim().min(4),
  targetAudience: z.string().trim().min(2),
  clientPersona: z
    .enum(["skeptical", "aggressive", "doubting", "interested"])
    .default("skeptical"),
  customObjections: z.string().trim().min(2),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = createScenarioSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Заполните все обязательные поля сценария" },
        { status: 400 }
      );
    }

    const { user } = await getActorIdentity();
    const db = getDb();
    const [created] = await db
      .insert(customScenarios)
      .values({
        userId: user?.id ?? null,
        track: parsed.data.track,
        title: parsed.data.title,
        methodology: parsed.data.methodology ?? null,
        productName: parsed.data.productName,
        productDescription: parsed.data.productDescription,
        targetAudience: parsed.data.targetAudience,
        clientPersona: parsed.data.clientPersona,
        customObjections: parsed.data.customObjections,
      })
      .returning();

    const dto: CustomScenarioDTO = {
      id: created.id,
      track: created.track,
      title: created.title,
      methodology: created.methodology,
      productName: created.productName,
      productDescription: created.productDescription,
      targetAudience: created.targetAudience,
      clientPersona: created.clientPersona as ClientPersonaId,
      customObjections: created.customObjections,
      createdAt: created.createdAt.toISOString(),
    };

    return NextResponse.json({ scenario: dto }, { status: 201 });
  } catch (err) {
    console.error("Create scenario error:", err);
    return NextResponse.json(
      { error: "Не удалось сохранить сценарий" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Не указан id" }, { status: 400 });
    }

    const { user } = await getActorIdentity();
    const db = getDb();
    if (user) {
      await db
        .delete(customScenarios)
        .where(
          and(eq(customScenarios.id, id), eq(customScenarios.userId, user.id))
        );
    } else {
      await db
        .delete(customScenarios)
        .where(and(eq(customScenarios.id, id), isNull(customScenarios.userId)));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete scenario error:", err);
    return NextResponse.json(
      { error: "Не удалось удалить сценарий" },
      { status: 500 }
    );
  }
}
