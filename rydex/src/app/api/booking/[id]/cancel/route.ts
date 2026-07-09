import { NextRequest, NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { auth } from "@/auth";
import mongoose from "mongoose";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectDb();

    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const id = (await context.params).id;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "Invalid booking ID" }, { status: 400 });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    // Only the passenger who owns the booking can cancel it (null-safe check)
    if (!booking.user || booking.user.toString() !== session.user.id) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (booking.status !== "requested") {
      return NextResponse.json({ message: "Invalid booking status" }, { status: 400 });
    }

    booking.status = "cancelled";
    await booking.save();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("CANCEL BOOKING ERROR:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}