import { NextRequest, NextResponse } from "next/server";

import { notificationReads } from "@/server/di";

export async function GET(request: NextRequest) {
  const ids = request.nextUrl.searchParams.getAll("id");

  try {
    const notifications = await notificationReads.getNotificationsByIds(ids);

    return NextResponse.json(notifications);
  } catch (error) {
    console.error("Failed to read notifications:", error);

    return NextResponse.json(
      { error: "Could not read notifications" },
      { status: 500 },
    );
  }
}
