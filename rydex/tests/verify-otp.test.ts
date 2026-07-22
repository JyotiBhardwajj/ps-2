import { test, mock, beforeEach, afterEach } from "node:test";
import assert from "node:assert";
import { POST as sendPickupOtp } from "../src/app/api/partner/bookings/send-pickup-otp/route";
import { POST as verifyPickupOtp } from "../src/app/api/partner/bookings/verify-pickup-otp/route";
import { POST as sendDropOtp } from "../src/app/api/partner/bookings/send-drop-otp/route";
import { POST as verifyDropOtp } from "../src/app/api/partner/bookings/verify-drop-otp/route";
import Booking from "../src/models/booking.model";
import * as authNamespace from "../src/auth";
import { sendMail } from "../src/lib/mailer";

// Mock mailer
mock.method(sendMail, "name", () => Promise.resolve());

test("OTP flow - Authentication (unauthenticated returns 401)", async () => {
  // Stub auth() to return null session
  const authStub = mock.method(authNamespace, "auth", () => Promise.resolve(null));

  const req = new Request("http://localhost/api/partner/bookings/send-pickup-otp", {
    method: "POST",
    body: JSON.stringify({ bookingId: "65cb76e27ab37c1d84b2c123" }),
  });

  const res = await sendPickupOtp(req);
  assert.strictEqual(res.status, 401);
  const data = await res.json();
  assert.strictEqual(data.message, "Unauthorized");

  authStub.restore();
});

test("OTP flow - Authorization (wrong driver returns 403)", async () => {
  // Stub auth() to return driver-1
  const authStub = mock.method(authNamespace, "auth", () =>
    Promise.resolve({ user: { id: "driver-1" } })
  );

  // Stub Booking.findById to return booking assigned to driver-2
  const findByIdStub = mock.method(Booking, "findById", () =>
    Promise.resolve({
      _id: "65cb76e27ab37c1d84b2c123",
      driver: "driver-2",
      status: "confirmed",
    })
  );

  const req = new Request("http://localhost/api/partner/bookings/send-pickup-otp", {
    method: "POST",
    body: JSON.stringify({ bookingId: "65cb76e27ab37c1d84b2c123" }),
  });

  const res = await sendPickupOtp(req);
  assert.strictEqual(res.status, 403);
  const data = await res.json();
  assert.strictEqual(data.message, "Forbidden");

  authStub.restore();
  findByIdStub.restore();
});

test("OTP flow - Validation (booking not found returns 404)", async () => {
  const authStub = mock.method(authNamespace, "auth", () =>
    Promise.resolve({ user: { id: "driver-1" } })
  );

  // Stub Booking.findById to return null
  const findByIdStub = mock.method(Booking, "findById", () => Promise.resolve(null));

  const req = new Request("http://localhost/api/partner/bookings/send-pickup-otp", {
    method: "POST",
    body: JSON.stringify({ bookingId: "65cb76e27ab37c1d84b2c123" }),
  });

  const res = await sendPickupOtp(req);
  assert.strictEqual(res.status, 404);
  const data = await res.json();
  assert.strictEqual(data.message, "Booking not found");

  authStub.restore();
  findByIdStub.restore();
});

test("OTP flow - Validation (invalid booking state returns 400)", async () => {
  const authStub = mock.method(authNamespace, "auth", () =>
    Promise.resolve({ user: { id: "driver-1" } })
  );

  // Send pickup OTP expects "confirmed" state, but we return "requested" state
  const findByIdStub = mock.method(Booking, "findById", () =>
    Promise.resolve({
      _id: "65cb76e27ab37c1d84b2c123",
      driver: "driver-1",
      status: "requested",
    })
  );

  const req = new Request("http://localhost/api/partner/bookings/send-pickup-otp", {
    method: "POST",
    body: JSON.stringify({ bookingId: "65cb76e27ab37c1d84b2c123" }),
  });

  const res = await sendPickupOtp(req);
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.strictEqual(data.message, "Invalid booking status");

  authStub.restore();
  findByIdStub.restore();
});

test("OTP flow - Success (assigned driver can send and verify pickup OTP)", async () => {
  const authStub = mock.method(authNamespace, "auth", () =>
    Promise.resolve({ user: { id: "driver-1" } })
  );

  let saved = false;
  const mockBooking = {
    _id: "65cb76e27ab37c1d84b2c123",
    driver: "driver-1",
    status: "confirmed",
    pickupOtp: "1234",
    pickupOtpExpires: new Date(Date.now() + 5 * 60 * 1000),
    save: async function () {
      saved = true;
      return this;
    },
    populate: async function () {
      return this;
    },
  };

  const findByIdStub = mock.method(Booking, "findById", () => Promise.resolve(mockBooking));

  // 1. Send OTP
  const reqSend = new Request("http://localhost/api/partner/bookings/send-pickup-otp", {
    method: "POST",
    body: JSON.stringify({ bookingId: "65cb76e27ab37c1d84b2c123" }),
  });
  const resSend = await sendPickupOtp(reqSend);
  assert.strictEqual(resSend.status, 200);
  const dataSend = await resSend.json();
  assert.strictEqual(dataSend.success, true);
  assert.strictEqual(saved, true);

  // 2. Verify OTP
  saved = false;
  const reqVerify = new Request("http://localhost/api/partner/bookings/verify-pickup-otp", {
    method: "POST",
    body: JSON.stringify({ bookingId: "65cb76e27ab37c1d84b2c123", otp: "1234" }),
  });
  const resVerify = await verifyPickupOtp(reqVerify);
  assert.strictEqual(resVerify.status, 200);
  const dataVerify = await resVerify.json();
  assert.strictEqual(dataVerify.success, true);
  assert.strictEqual(mockBooking.status, "started");
  assert.strictEqual(saved, true);

  authStub.restore();
  findByIdStub.restore();
});
