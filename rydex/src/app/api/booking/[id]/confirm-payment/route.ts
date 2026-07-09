import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import mongoose from "mongoose";

export async function POST(
  req: Request,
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

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
    }

    const { method } = body || {};
    if (method !== "cash") {
      return NextResponse.json({ message: "Invalid payment method" }, { status: 400 });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    // Only the passenger who owns the booking is allowed to confirm the payment
    if (booking.user?.toString() !== session.user.id) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    // Ensure status is awaiting_payment
    if (booking.status !== "awaiting_payment") {
      return NextResponse.json({ message: "Invalid booking status" }, { status: 400 });
    }

    booking.status = "confirmed";
    booking.paymentStatus = "cash";
    booking.paymentDeadline = undefined;

    await booking.save();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("CONFIRM PAYMENT ERROR:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}