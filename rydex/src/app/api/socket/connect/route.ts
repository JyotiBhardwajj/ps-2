
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { NextResponse } from "next/server";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    await connectDb();

    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: "Malformed JSON" }, { status: 400 });
    }

    const { socketId } = body || {};

    if (typeof socketId !== "string" || socketId.trim() === "") {
      return NextResponse.json(
        { message: "socketId must be a non-empty string" },
        { status: 400 }
      );
    }

    const user = await User.findByIdAndUpdate(
      session.user.id,
      {
        socketId,
        isOnline: true,
      },
      { new: true }
    );

    if (!user) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, user }, { status: 200 });
  } catch (error) {
    console.error("SOCKET CONNECT ERROR:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}