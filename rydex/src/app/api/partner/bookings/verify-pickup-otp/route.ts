import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { verifyDriverBookingAuth } from "@/lib/booking-auth";

export async function POST(req: Request) {
  try {
    await connectDB();

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: "Invalid JSON body" }, { status: 400 });
    }

    const { bookingId, otp } = body || {};

    const authResult = await verifyDriverBookingAuth(bookingId, ["confirmed"]);
    if (authResult instanceof NextResponse) {
      return authResult;
    }

    const { booking } = authResult;

    if (!booking.pickupOtp) {
      return NextResponse.json(
        { message: "OTP not generated" },
        { status: 400 }
      );
    }

    if (booking.pickupOtp !== otp) {
      return NextResponse.json(
        { message: "Invalid OTP" },
        { status: 400 }
      );
    }

    if (booking.pickupOtpExpires < new Date()) {
      return NextResponse.json(
        { message: "OTP expired" },
        { status: 400 }
      );
    }

    /* update status */
    booking.status = "started";
    booking.pickupOtp = "";
    booking.pickupOtpExpires = undefined as any;

    await booking.save();

    return NextResponse.json({
      success: true,
      message: "OTP verified. Ride started."
    });

  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { message: "OTP verification failed" },
      { status: 500 }
    );
  }
}