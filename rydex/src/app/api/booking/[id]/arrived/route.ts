import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { message: "Forbidden: This endpoint is disabled. Use the dedicated partner status endpoints." },
    { status: 403 }
  );
}