import { NextResponse } from "next/server";
import connectDB from "@/lib/db";
import { sendMail } from "@/lib/mailer";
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

    const { bookingId } = body || {};

    const authResult = await verifyDriverBookingAuth(bookingId, ["confirmed"]);
    if (authResult instanceof NextResponse) {
      return authResult;
    }

    const { booking } = authResult;

    /* Generate OTP */
    const otp = Math.floor(1000 + Math.random() * 9000).toString();

    booking.pickupOtp = otp;
    booking.pickupOtpExpires = new Date(Date.now() + 5 * 60 * 1000);

    await booking.save();

    await booking.populate("user");

    /* Send Mail */
    if ((booking.user as any)?.email) {
      await sendMail(
        (booking.user as any).email,
        "Your Pickup OTP - RYDEX",
        `
        <div style="font-family:sans-serif;padding:20px">
          <h2>Ride OTP</h2>

          <p>Your pickup OTP is:</p>

          <h1 style="letter-spacing:6px">${otp}</h1>

          <p>This OTP is valid for 5 minutes.</p>

          <p>Share this OTP with your driver to start the ride.</p>

          <br/>

          <b>RYDEX</b>
        </div>
        `
      );
    }

    return NextResponse.json({
      success: true,
      message: "Pickup OTP sent",
    });

  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { message: "OTP send failed" },
      { status: 500 }
    );
  }
}