import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import axios from "axios";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import mongoose from "mongoose";

export async function POST(
  _req: Request,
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

    // Only the driver assigned to this booking can accept it (null-safe check)
    if (!booking.driver || booking.driver.toString() !== session.user.id) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    if (booking.status !== "requested") {
      return NextResponse.json({ message: "Invalid booking status" }, { status: 400 });
    }

    booking.status = "awaiting_payment";
    booking.paymentDeadline = new Date(Date.now() + 5 * 60 * 1000);

    await booking.save();

    await axios.post(
      `${process.env.NEXT_PUBLIC_SOCKET_SERVER}/emit`,
      {
        userId: booking.user,
        event: "booking-updated",
        data: {
          bookingId: booking._id,
          status: "awaiting_payment",
        },
      }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("ACCEPT BOOKING ERROR:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}