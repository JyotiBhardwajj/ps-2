import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { message: "Forbidden: This endpoint is disabled. Use the dedicated verify-pickup-otp endpoint." },
    { status: 403 }
  );
}