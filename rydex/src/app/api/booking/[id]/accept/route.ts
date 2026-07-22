import connectDb from "@/lib/db";
import axios from "axios";
import { NextResponse } from "next/server";
import { verifyDriverBookingAuth } from "@/lib/booking-auth";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectDb();

    const id = (await context.params).id;

    const authResult = await verifyDriverBookingAuth(id, ["requested"]);
    if (authResult instanceof NextResponse) {
      return authResult;
    }

    const { booking } = authResult;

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