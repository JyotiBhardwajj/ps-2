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

    const authResult = await verifyDriverBookingAuth(bookingId, ["started"]);
    if (authResult instanceof NextResponse) {
      return authResult;
    }

    const { booking } = authResult;

    if (!booking.dropOtp) {
      return NextResponse.json(
        { message: "OTP not generated" },
        { status: 400 }
      );
    }

    if (booking.dropOtp !== otp) {
      return NextResponse.json(
        { message: "Invalid OTP" },
        { status: 400 }
      );
    }

    if (booking.dropOtpExpires < new Date()) {
      return NextResponse.json(
        { message: "OTP expired" },
        { status: 400 }
      );
    }

    /* update status */
    booking.status = "completed";
    booking.dropOtp = "";
    booking.dropOtpExpires = undefined as any;

    await booking.save();

    return NextResponse.json({
      success: true,
      message: "OTP verified. Ride completed."
    });

  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { message: "OTP verification failed" },
      { status: 500 }
    );
  }
}