import connectDb from "@/lib/db";
import Booking from "@/models/booking.model";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import mongoose from "mongoose";

export async function GET(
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

    const booking = await Booking.findById(id)
      .populate({ path: "driver", select: "name email mobileNumber" })
      .populate("vehicle")
      .lean();

    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    const passengerId = booking.user?.toString();
    const driverId = booking.driver?._id ? booking.driver._id.toString() : booking.driver?.toString();

    const isPassenger = passengerId === session.user.id;
    const isDriver = driverId === session.user.id;

    if (!isPassenger && !isDriver) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    // Always remove sensitive/unused OTP fields
    if ("dropOtp" in booking) delete booking.dropOtp;
    if ("dropOtpExpires" in booking) delete booking.dropOtpExpires;
    if ("pickupOtpExpires" in booking) delete booking.pickupOtpExpires;

    // Only allow passenger to see pickupOtp when status is "confirmed"
    if (!isPassenger || booking.status !== "confirmed") {
      if ("pickupOtp" in booking) delete booking.pickupOtp;
    }

    return NextResponse.json(booking);
  } catch (error) {
    console.error("GET BOOKING ERROR:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}