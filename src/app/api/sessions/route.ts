import { NextResponse } from "next/server";
import { getActorIdentity } from "@/lib/auth";
import { listActorSessions } from "@/lib/sessions-service";

export async function GET() {
  try {
    const { user, guestToken } = await getActorIdentity();
    const sessions = await listActorSessions({
      userId: user?.id ?? null,
      guestToken,
      limit: 25,
    });
    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("List sessions error:", err);
    return NextResponse.json({ sessions: [] });
  }
}
