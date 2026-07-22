import { auth } from "@/auth";
import Booking, { IBooking } from "@/models/booking.model";
import mongoose from "mongoose";
import { NextResponse } from "next/server";

export interface AuthenticatedBookingResult {
  booking: IBooking;
  session: any;
}

export function getDriverId(booking: any): string | null {
  if (!booking.driver) return null;
  if (booking.driver instanceof mongoose.Types.ObjectId) {
    return booking.driver.toString();
  }
  if (typeof booking.driver === "object" && "_id" in booking.driver) {
    return booking.driver._id.toString();
  }
  return booking.driver.toString();
}

export async function verifyDriverBookingAuth(
  bookingId: string | undefined,
  allowedStatuses: string[]
): Promise<NextResponse | AuthenticatedBookingResult> {
  // 1. Authenticate user
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  // 2. Validate booking ID
  if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
    return NextResponse.json({ message: "Invalid booking ID" }, { status: 400 });
  }

  // 3. Find booking
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    return NextResponse.json({ message: "Booking not found" }, { status: 404 });
  }

  // 4. Verify assigned driver ownership
  const driverId = getDriverId(booking);
  if (!driverId || driverId !== session.user.id) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  // 5. Validate booking status
  if (!allowedStatuses.includes(booking.status)) {
    return NextResponse.json(
      { message: `Invalid booking status` },
      { status: 400 }
    );
  }

  return { booking, session };
}
