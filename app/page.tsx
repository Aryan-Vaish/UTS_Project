"use client";

import { useEffect, useMemo, useState } from "react";
import {
  calculateDynamicFare,
  calculateFare,
  findShortestPath,
  getAllStations,
} from "../lib/railwaySystem";
import { db } from "../lib/firebase";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

type View =
  | "login_phone"
  | "login_otp"
  | "register"
  | "book"
  | "wallet"
  | "history"
  | "ticket"
  | "admin";

type TicketStatus =
  | "CONFIRMED"
  | "REFUND_PENDING"
  | "REFUNDED"
  | "REFUND_REJECTED";

type Ticket = {
  id: string;
  userId: string;
  passengerName: string;
  source: string;
  destination: string;
  fare: number;
  date: string;
  pnr: string;
  ticketClass: string;
  ticketType: string;
  passType: string;
  status: TicketStatus;
  refundReason?: string;
  refundDescription?: string;
};

type Gender = "Male" | "Female" | "Other";

type PaymentMethod = {
  id: string;
  type: "UPI" | "Card";
  detail: string;
};

function formatDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

function isTenDigitPhone(value: string) {
  return /^\d{10}$/.test(value);
}

function isFourDigitOtp(value: string) {
  return /^\d{4}$/.test(value);
}

function createPnr() {
  return Math.floor(Math.random() * 10000000000)
    .toString()
    .padStart(10, "0");
}

function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      className={`${className} animate-spin rounded-full border-2 border-current border-t-transparent`}
    />
  );
}

function Modal({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-gray-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm font-semibold text-gray-600 hover:bg-gray-100"
          >
            Close
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

function BottomSheet({
  open,
  title,
  children,
  onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-gray-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm font-semibold text-gray-600 hover:bg-gray-100"
          >
            Close
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

function LoginPhoneView({
  phoneNumber,
  setPhoneNumber,
  error,
  onGetOtp,
}: {
  phoneNumber: string;
  setPhoneNumber: (v: string) => void;
  error: string;
  onGetOtp: () => void;
}) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <section className="w-full rounded-xl bg-white p-5 shadow-sm">
        <h1 className="text-center text-xl font-bold text-gray-900">
          Welcome to UTS Local
        </h1>
        <p className="mt-1 text-center text-sm text-gray-500">
          Login with your mobile number
        </p>
        <label className="mt-5 block text-sm font-medium text-gray-700">
          10-digit Mobile Number
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ""))}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
            placeholder="Enter 10-digit mobile number"
          />
        </label>
        <button
          type="button"
          onClick={onGetOtp}
          className="mt-4 w-full rounded-xl bg-orange-500 px-4 py-2.5 font-semibold text-white transition hover:bg-orange-600"
        >
          Get OTP
        </button>
        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

function LoginOtpView({
  phoneNumber,
  otp,
  setOtp,
  isVerifying,
  error,
  onVerify,
  onChangeNumber,
}: {
  phoneNumber: string;
  otp: string;
  setOtp: (v: string) => void;
  isVerifying: boolean;
  error: string;
  onVerify: () => void;
  onChangeNumber: () => void;
}) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <section className="w-full rounded-xl bg-white p-5 shadow-sm">
        <h1 className="text-center text-xl font-bold text-gray-900">
          Verify OTP
        </h1>
        <p className="mt-1 text-center text-sm text-gray-500">
          Enter OTP sent to {phoneNumber}
        </p>
        <label className="mt-5 block text-sm font-medium text-gray-700">
          4-digit OTP
          <input
            type="tel"
            inputMode="numeric"
            maxLength={4}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
            placeholder="Enter OTP"
          />
        </label>
        <button
          type="button"
          onClick={onVerify}
          disabled={isVerifying}
          className="mt-4 flex w-full items-center justify-center rounded-xl bg-orange-500 px-4 py-2.5 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-orange-300"
        >
          {isVerifying ? (
            <span className="inline-flex items-center gap-2">
              <Spinner className="h-4 w-4 text-white" />
              Verifying...
            </span>
          ) : (
            "Verify"
          )}
        </button>
        <button
          type="button"
          onClick={onChangeNumber}
          className="mt-2 w-full rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50"
        >
          Change Number
        </button>
        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

function RegisterView({
  regName,
  regAge,
  regGender,
  setRegName,
  setRegAge,
  setRegGender,
  isRegistering,
  error,
  onRegister,
}: {
  regName: string;
  regAge: string;
  regGender: Gender;
  setRegName: (v: string) => void;
  setRegAge: (v: string) => void;
  setRegGender: (v: Gender) => void;
  isRegistering: boolean;
  error: string;
  onRegister: () => void;
}) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <section className="w-full rounded-xl bg-white p-5 shadow-sm">
        <h1 className="text-center text-xl font-bold text-gray-900">
          Create UTS Account
        </h1>
        <p className="mt-1 text-center text-sm text-gray-500">
          Complete your profile to continue
        </p>

        <label className="mt-5 block text-sm font-medium text-gray-700">
          Name
          <input
            type="text"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
            placeholder="Enter full name"
          />
        </label>

        <label className="mt-3 block text-sm font-medium text-gray-700">
          Age
          <input
            type="number"
            value={regAge}
            onChange={(e) => setRegAge(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
            placeholder="Enter age"
          />
        </label>

        <label className="mt-3 block text-sm font-medium text-gray-700">
          Gender
          <select
            value={regGender}
            onChange={(e) => setRegGender(e.target.value as Gender)}
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
          >
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </label>

        <button
          type="button"
          onClick={onRegister}
          disabled={isRegistering}
          className="mt-4 flex w-full items-center justify-center rounded-xl bg-orange-500 px-4 py-2.5 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-orange-300"
        >
          {isRegistering ? (
            <span className="inline-flex items-center gap-2">
              <Spinner className="h-4 w-4 text-white" />
              Creating Account...
            </span>
          ) : (
            "Register & Continue"
          )}
        </button>

        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

function WalletView({
  walletBalance,
  rechargeAmount,
  setRechargeAmount,
  onProceed,
  error,
}: {
  walletBalance: number;
  rechargeAmount: string;
  setRechargeAmount: (v: string) => void;
  onProceed: () => void;
  error: string;
}) {
  return (
    <main className="flex-1 overflow-y-auto p-4 pb-24 pt-20">
      <section className="rounded-xl bg-white p-5 shadow-sm">
        <p className="text-sm text-gray-500">Your Wallet</p>
        <p className="mt-1 text-4xl font-bold text-gray-900">₹{walletBalance}</p>

        <label className="mt-4 block text-sm font-medium text-gray-700">
          Recharge Amount (₹)
          <input
            type="number"
            inputMode="numeric"
            value={rechargeAmount}
            onChange={(e) => setRechargeAmount(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
            placeholder="Enter amount"
            min={1}
          />
        </label>

        <button
          type="button"
          onClick={onProceed}
          className="mt-4 w-full rounded-xl bg-orange-500 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-orange-600"
        >
          Proceed to Pay
        </button>

        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

function PaymentBottomSheet({
  open,
  amountToPay,
  savedPayments,
  selectedPaymentId,
  setSelectedPaymentId,
  addNewKind,
  setAddNewKind,
  addNewDetail,
  setAddNewDetail,
  onClose,
  onConfirm,
  isProcessing,
}: {
  open: boolean;
  amountToPay: number;
  savedPayments: PaymentMethod[];
  selectedPaymentId: string;
  setSelectedPaymentId: (id: string) => void;
  addNewKind: "UPI" | "Card";
  setAddNewKind: (k: "UPI" | "Card") => void;
  addNewDetail: string;
  setAddNewDetail: (v: string) => void;
  onClose: () => void;
  onConfirm: () => void;
  isProcessing: boolean;
}) {
  return (
    <BottomSheet open={open} title="Secure Payment" onClose={onClose}>
      <div className="rounded-xl bg-gray-50 p-4">
        <p className="text-sm text-gray-600">Amount to Pay</p>
        <p className="text-2xl font-bold text-orange-600">₹{amountToPay}</p>
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
          Payment Methods
        </p>

        {savedPayments.map((p) => {
          const active = selectedPaymentId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPaymentId(p.id)}
              className={`w-full rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? "border-orange-500 bg-orange-50"
                  : "border-gray-200 bg-white hover:bg-gray-50"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{p.type}</p>
                  <p className="text-xs text-gray-600">{p.detail}</p>
                </div>
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${
                    active ? "border-orange-500" : "border-gray-300"
                  }`}
                >
                  <span
                    className={
                      active
                        ? "h-2 w-2 rounded-full bg-orange-500"
                        : "h-2 w-2 rounded-full bg-transparent"
                    }
                  />
                </span>
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setSelectedPaymentId("new")}
          className={`w-full rounded-xl border px-3 py-2 text-left transition ${
            selectedPaymentId === "new"
              ? "border-orange-500 bg-orange-50"
              : "border-gray-200 bg-white hover:bg-gray-50"
          }`}
        >
          <p className="text-sm font-semibold text-gray-900">
            + Add New Payment Method
          </p>
          <p className="mt-1 text-xs text-gray-600">UPI/Card (simulated)</p>
        </button>

        {selectedPaymentId === "new" && (
          <div className="rounded-xl border border-gray-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAddNewKind("UPI")}
                className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${
                  addNewKind === "UPI"
                    ? "bg-orange-50 text-orange-700 ring-2 ring-orange-200"
                    : "bg-gray-50 text-gray-700 hover:bg-gray-100"
                }`}
              >
                UPI
              </button>
              <button
                type="button"
                onClick={() => setAddNewKind("Card")}
                className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${
                  addNewKind === "Card"
                    ? "bg-orange-50 text-orange-700 ring-2 ring-orange-200"
                    : "bg-gray-50 text-gray-700 hover:bg-gray-100"
                }`}
              >
                Card
              </button>
            </div>

            <input
              type="text"
              value={addNewDetail}
              onChange={(e) => setAddNewDetail(e.target.value)}
              className="mt-3 w-full rounded-xl border border-gray-300 px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
              placeholder={addNewKind === "UPI" ? "Enter UPI ID" : "Enter Card PIN"}
            />
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onConfirm}
        disabled={isProcessing || !selectedPaymentId}
        className="mt-4 w-full rounded-xl bg-orange-500 px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-orange-300"
      >
        {isProcessing ? (
          <span className="inline-flex items-center justify-center gap-2">
            <Spinner className="h-4 w-4 text-white" />
            Processing Secure Payment...
          </span>
        ) : (
          "Confirm & Pay"
        )}
      </button>
    </BottomSheet>
  );
}

function RefundModal({
  open,
  reasons,
  selectedReason,
  setSelectedReason,
  descriptionText,
  setDescriptionText,
  onClose,
  onSubmit,
  isSubmitting,
  error,
}: {
  open: boolean;
  reasons: string[];
  selectedReason: string;
  setSelectedReason: (v: string) => void;
  descriptionText: string;
  setDescriptionText: (v: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  error: string;
}) {
  return (
    <Modal open={open} title="Refund Request" onClose={onClose}>
      <label className="block text-sm font-medium text-gray-700">
        Issue Faced
        <select
          value={selectedReason}
          onChange={(e) => setSelectedReason(e.target.value)}
          className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
        >
          {reasons.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>

      <label className="mt-3 block text-sm font-medium text-gray-700">
        Optional description
        <textarea
          value={descriptionText}
          onChange={(e) => setDescriptionText(e.target.value)}
          rows={4}
          className="mt-1 w-full resize-none rounded-xl border border-gray-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
          placeholder="Add any context (optional)"
        />
      </label>

      <button
        type="button"
        onClick={onSubmit}
        disabled={isSubmitting}
        className="mt-4 w-full rounded-xl bg-orange-500 px-4 py-3 font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-orange-300"
      >
        {isSubmitting ? (
          <span className="inline-flex items-center justify-center gap-2">
            <Spinner className="h-4 w-4 text-white" />
            Submitting...
          </span>
        ) : (
          "Submit"
        )}
      </button>

      {error && (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </Modal>
  );
}

function TicketView({
  ticket,
  onBack,
  onOpenRefund,
}: {
  ticket: Ticket;
  onBack: () => void;
  onOpenRefund: () => void;
}) {
  return (
    <>
      <header className="absolute top-0 z-10 flex w-full items-center bg-white px-3 py-3 shadow-sm">
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg px-2 py-1 text-sm font-semibold text-orange-600 hover:bg-orange-50"
        >
          &lt; Back
        </button>
        <h2 className="mx-auto pr-12 text-base font-bold text-gray-900">Digital Ticket</h2>
      </header>

      <main className="flex-1 overflow-y-auto p-4 pt-16">
        <section className="rounded-xl bg-white p-5 shadow-sm">
          <div className="mx-auto grid h-36 w-36 grid-cols-6 gap-1 rounded-lg bg-gray-100 p-2">
            {Array.from({ length: 36 }).map((_, i) => (
              <span
                key={`qr-${i}`}
                className={i % 2 === 0 || i % 5 === 0 ? "bg-gray-900" : "bg-white"}
              />
            ))}
          </div>

          <div className="mt-5 space-y-2 text-sm text-gray-700">
            <p>
              <span className="font-semibold text-gray-900">PNR:</span> {ticket.pnr}
            </p>
            <p>
              <span className="font-semibold text-gray-900">Passenger:</span>{" "}
              {ticket.passengerName}
            </p>
            <p>
              <span className="font-semibold text-gray-900">Route:</span>{" "}
              {ticket.source} → {ticket.destination}
            </p>
            <p>
              <span className="font-semibold text-gray-900">Date & Time:</span>{" "}
              {formatDateTime(ticket.date)}
            </p>
            <p>
              <span className="font-semibold text-gray-900">Fare:</span> ₹{ticket.fare}
            </p>
            <p>
              <span className="font-semibold text-gray-900">Adult:</span> 1
            </p>
            <p>
              <span className="font-semibold text-gray-900">Ticket:</span>{" "}
              {ticket.ticketClass}, {ticket.ticketType}, {ticket.passType}
            </p>
            <p>
              <span className="font-semibold text-gray-900">Status:</span>{" "}
              <span
                className={`font-semibold ${
                  ticket.status === "CONFIRMED"
                    ? "text-emerald-600"
                    : ticket.status === "REFUND_PENDING"
                    ? "text-amber-700"
                    : ticket.status === "REFUNDED"
                    ? "text-emerald-600"
                    : "text-rose-700"
                }`}
              >
                {ticket.status}
              </span>
            </p>
          </div>

          {ticket.status === "CONFIRMED" && (
            <button
              type="button"
              onClick={onOpenRefund}
              className="mt-4 w-full rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm font-semibold text-orange-700 transition hover:bg-orange-100"
            >
              Report Issue & Request Refund
            </button>
          )}

          <p className="mt-4 rounded-lg bg-orange-50 px-3 py-2 text-xs font-medium text-orange-700">
            Journey should commence within 1 hour
          </p>
        </section>
      </main>
    </>
  );
}

function HistoryView({
  tickets,
  isLoading,
  onOpenTicket,
  error,
}: {
  tickets: Ticket[];
  isLoading: boolean;
  onOpenTicket: (t: Ticket) => void;
  error: string;
}) {
  return (
    <main className="flex-1 overflow-y-auto p-4 pb-24 pt-20">
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-gray-900">Recent Journeys</h2>

        {isLoading && (
          <div className="rounded-xl bg-white p-4 text-center shadow-sm">
            <p className="inline-flex items-center gap-2 text-sm text-gray-500">
              <Spinner className="h-4 w-4 text-gray-500" />
              Loading history...
            </p>
          </div>
        )}

        {!isLoading && tickets.length === 0 && (
          <div className="rounded-xl bg-white p-5 text-center shadow-sm">
            <p className="text-sm font-medium text-gray-500">No tickets booked yet</p>
          </div>
        )}

        {!isLoading &&
          tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onOpenTicket(t)}
              className="w-full rounded-xl bg-white p-4 text-left shadow-sm transition hover:shadow"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-gray-900">PNR: {t.pnr}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    t.status === "CONFIRMED"
                      ? "bg-emerald-100 text-emerald-700"
                      : t.status === "REFUND_PENDING"
                      ? "bg-amber-100 text-amber-800"
                      : t.status === "REFUNDED"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {t.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-700">
                {t.source} → {t.destination}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {formatDateTime(t.date)} • ₹{t.fare}
              </p>
            </button>
          ))}

        {error && (
          <p className="mt-1 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

function BookView({
  stations,
  source,
  destination,
  setSource,
  setDestination,
  walletBalance,
  baseFare,
  currentFare,
  currentRoute,
  ticketClass,
  ticketType,
  passType,
  setTicketClass,
  setTicketType,
  setPassType,
  onPayFromWallet,
  isLoadingPayment,
  error,
}: {
  stations: string[];
  source: string;
  destination: string;
  setSource: (v: string) => void;
  setDestination: (v: string) => void;
  walletBalance: number;
  baseFare: number;
  currentFare: number;
  currentRoute: string[];
  ticketClass: string;
  ticketType: string;
  passType: string;
  setTicketClass: (v: string) => void;
  setTicketType: (v: string) => void;
  setPassType: (v: string) => void;
  onPayFromWallet: () => void;
  isLoadingPayment: boolean;
  error: string;
}) {
  return (
    <main className="flex-1 overflow-y-auto p-4 pb-24 pt-20">
      <section className="rounded-xl bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-gray-900">Smart Route Booking</h2>
        <p className="mt-1 text-sm text-gray-500">
          Shortest route + dynamic fare based on your selection.
        </p>

        <label className="mt-4 block text-sm font-medium text-gray-700">
          Source
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
          >
            {stations.map((st) => (
              <option key={`src-${st}`} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-3 block text-sm font-medium text-gray-700">
          Destination
          <select
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-orange-300"
          >
            {stations.map((st) => (
              <option key={`dst-${st}`} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <label className="block text-sm font-medium text-gray-700">
            Class
            <select
              value={ticketClass}
              onChange={(e) => setTicketClass(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-300"
            >
              <option value="Second">Second</option>
              <option value="First">First</option>
              <option value="AC">AC</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Type
            <select
              value={ticketType}
              onChange={(e) => setTicketType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-300"
            >
              <option value="Single">Single</option>
              <option value="Return">Return</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Pass
            <select
              value={passType}
              onChange={(e) => setPassType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-2 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-300"
            >
              <option value="None">None</option>
              <option value="Monthly">Monthly</option>
              <option value="Quarterly">Quarterly</option>
            </select>
          </label>
        </div>

        <div className="mt-4 rounded-xl bg-gray-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Wallet Balance</p>
              <p className="text-xl font-bold text-gray-900">₹{walletBalance}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600">Fare</p>
              <p className="text-2xl font-bold text-orange-600">₹{currentFare}</p>
              <p className="text-xs text-gray-500">Base: ₹{baseFare}</p>
            </div>
          </div>

          {currentRoute.length > 0 ? (
            <p className="mt-2 text-sm text-gray-700">
              Route: {currentRoute.join(" → ")}
            </p>
          ) : (
            <p className="mt-2 text-sm font-medium text-red-600">
              No route found for selected stations.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onPayFromWallet}
          disabled={isLoadingPayment || currentRoute.length === 0 || currentFare <= 0}
          className="mt-5 flex w-full items-center justify-center rounded-xl bg-orange-500 px-4 py-3 font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-orange-300"
        >
          {isLoadingPayment ? (
            <span className="inline-flex items-center gap-2">
              <Spinner className="h-4 w-4 text-white" />
              Processing...
            </span>
          ) : (
            "Pay from Wallet"
          )}
        </button>

        {error && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

function AdminView({
  pendingRefunds,
  isLoading,
  error,
  approvingTicketId,
  rejectingTicketId,
  onApprove,
  onReject,
}: {
  pendingRefunds: Ticket[];
  isLoading: boolean;
  error: string;
  approvingTicketId: string;
  rejectingTicketId: string;
  onApprove: (t: Ticket) => void;
  onReject: (t: Ticket) => void;
}) {
  return (
    <main className="flex-1 overflow-y-auto p-4 pb-24 pt-20">
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-gray-900">Admin Refund Queue</h2>

        {isLoading && (
          <div className="rounded-xl bg-white p-4 text-center shadow-sm">
            <p className="inline-flex items-center gap-2 text-sm text-gray-500">
              <Spinner className="h-4 w-4 text-gray-500" />
              Loading refund requests...
            </p>
          </div>
        )}

        {!isLoading && pendingRefunds.length === 0 && (
          <div className="rounded-xl bg-white p-5 text-center shadow-sm">
            <p className="text-sm font-medium text-gray-500">No refund requests right now</p>
          </div>
        )}

        {!isLoading &&
          pendingRefunds.map((t) => (
            <article key={t.id} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{t.userId}</p>
                  <p className="mt-1 text-sm text-gray-700">
                    {t.source} → {t.destination}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    PNR {t.pnr} • {formatDateTime(t.date)} • ₹{t.fare}
                  </p>
                  <div className="mt-3 space-y-1">
                    <p className="text-xs font-semibold text-gray-900">Issue</p>
                    <p className="text-sm text-gray-700">{t.refundReason ?? "N/A"}</p>
                    {t.refundDescription && (
                      <>
                        <p className="text-xs font-semibold text-gray-900">Details</p>
                        <p className="text-sm text-gray-700">{t.refundDescription}</p>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onApprove(t)}
                    disabled={approvingTicketId === t.id}
                    className="flex items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-emerald-300"
                  >
                    {approvingTicketId === t.id ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner className="h-4 w-4 text-white" />
                        Approving...
                      </span>
                    ) : (
                      "Approve"
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onReject(t)}
                    disabled={rejectingTicketId === t.id}
                    className="flex items-center justify-center rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-rose-300"
                  >
                    {rejectingTicketId === t.id ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner className="h-4 w-4 text-white" />
                        Rejecting...
                      </span>
                    ) : (
                      "Reject"
                    )}
                  </button>
                </div>
              </div>
            </article>
          ))}

        {error && (
          <p className="mt-1 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

export default function HomePage() {
  const stations = useMemo(() => getAllStations(), []);

  const [activeView, setActiveView] = useState<View>("login_phone");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");

  const [currentUserPhone, setCurrentUserPhone] = useState("");
  const isAuthenticated = Boolean(currentUserPhone);

  const [isAdmin, setIsAdmin] = useState(false);

  const [regName, setRegName] = useState("");
  const [regAge, setRegAge] = useState("");
  const [regGender, setRegGender] = useState<Gender>("Male");

  const [walletBalance, setWalletBalance] = useState(0);

  const [savedPayments, setSavedPayments] = useState<PaymentMethod[]>([]);

  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [currentRoute, setCurrentRoute] = useState<string[]>([]);
  const [baseFare, setBaseFare] = useState(0);
  const [currentFare, setCurrentFare] = useState(0);

  const [ticketClass, setTicketClass] = useState("Second");
  const [ticketType, setTicketType] = useState("Single");
  const [passType, setPassType] = useState("None");

  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);

  const [refundQueue, setRefundQueue] = useState<Ticket[]>([]);
  const [isLoadingRefunds, setIsLoadingRefunds] = useState(false);
  const [approvingTicketId, setApprovingTicketId] = useState("");
  const [rejectingTicketId, setRejectingTicketId] = useState("");

  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isLoadingPayment, setIsLoadingPayment] = useState(false);

  const [rechargeAmount, setRechargeAmount] = useState<string>("");
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>("");
  const [addNewPaymentKind, setAddNewPaymentKind] = useState<"UPI" | "Card">("UPI");
  const [addNewPaymentDetail, setAddNewPaymentDetail] = useState<string>("");
  const [isPaymentProcessing, setIsPaymentProcessing] = useState(false);

  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [selectedRefundReason, setSelectedRefundReason] = useState<string>(
    "Train Delayed (>1 Hour)"
  );
  const [refundDescriptionText, setRefundDescriptionText] = useState("");
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    if (stations.length === 0) return;
    setSource((prev) => prev || stations[0]);
    setDestination((prev) => prev || stations[Math.min(1, stations.length - 1)]);
  }, [stations]);

  useEffect(() => {
    if (!source || !destination || source === destination) {
      setCurrentRoute([]);
      setBaseFare(0);
      setCurrentFare(0);
      return;
    }

    const route = findShortestPath(source, destination);
    if (!route) {
      setCurrentRoute([]);
      setBaseFare(0);
      setCurrentFare(0);
      return;
    }

    const base = calculateFare(route);
    setCurrentRoute(route);
    setBaseFare(base);
    setCurrentFare(calculateDynamicFare(base, ticketClass, ticketType, passType));
  }, [source, destination, ticketClass, ticketType, passType]);

  useEffect(() => {
    if (!isAuthenticated || activeView !== "history") return;

    const loadHistory = async () => {
      setIsLoadingTickets(true);
      setError("");
      try {
        const q = query(
          collection(db, "tickets"),
          where("userId", "==", currentUserPhone),
          orderBy("date", "desc")
        );
        const snapshot = await getDocs(q);
        const rows: Ticket[] = snapshot.docs.map((d) => {
          const data = d.data() as Partial<Ticket>;
          return {
            id: d.id,
            userId: data.userId ?? "",
            passengerName: data.passengerName ?? "Passenger",
            source: data.source ?? "N/A",
            destination: data.destination ?? "N/A",
            fare: Number(data.fare ?? 0),
            date: data.date ?? "",
            pnr: data.pnr ?? "N/A",
            ticketClass: data.ticketClass ?? "Second",
            ticketType: data.ticketType ?? "Single",
            passType: data.passType ?? "None",
            status: (data.status as TicketStatus) ?? "CONFIRMED",
            refundReason: data.refundReason,
            refundDescription: data.refundDescription,
          };
        });
        rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setTickets(rows);
      } catch {
        // Fallback (no orderBy) to avoid index/orderBy failures in prototype rules.
        try {
          const fallbackQ = query(
            collection(db, "tickets"),
            where("userId", "==", currentUserPhone)
          );
          const snapshot = await getDocs(fallbackQ);
          const rows: Ticket[] = snapshot.docs.map((d) => {
            const data = d.data() as Partial<Ticket>;
            return {
              id: d.id,
              userId: data.userId ?? "",
              passengerName: data.passengerName ?? "Passenger",
              source: data.source ?? "N/A",
              destination: data.destination ?? "N/A",
              fare: Number(data.fare ?? 0),
              date: data.date ?? "",
              pnr: data.pnr ?? "N/A",
              ticketClass: data.ticketClass ?? "Second",
              ticketType: data.ticketType ?? "Single",
              passType: data.passType ?? "None",
              status: (data.status as TicketStatus) ?? "CONFIRMED",
              refundReason: data.refundReason,
              refundDescription: data.refundDescription,
            };
          });
          rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          setTickets(rows);
        } catch {
          setError("Unable to fetch ticket history. Please try again.");
        }
      } finally {
        setIsLoadingTickets(false);
      }
    };

    void loadHistory();
  }, [activeView, currentUserPhone, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin || activeView !== "admin") return;

    setIsLoadingRefunds(true);
    setError("");

    const q = query(collection(db, "tickets"), where("status", "==", "REFUND_PENDING"));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const rows: Ticket[] = snapshot.docs.map((d) => {
          const data = d.data() as Partial<Ticket>;
          return {
            id: d.id,
            userId: data.userId ?? "",
            passengerName: data.passengerName ?? "Passenger",
            source: data.source ?? "N/A",
            destination: data.destination ?? "N/A",
            fare: Number(data.fare ?? 0),
            date: data.date ?? "",
            pnr: data.pnr ?? "N/A",
            ticketClass: data.ticketClass ?? "Second",
            ticketType: data.ticketType ?? "Single",
            passType: data.passType ?? "None",
            status: (data.status as TicketStatus) ?? "REFUND_PENDING",
            refundReason: data.refundReason,
            refundDescription: data.refundDescription,
          };
        });
        rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setRefundQueue(rows);
        setIsLoadingRefunds(false);
      },
      () => {
        setError("Unable to listen to refund queue. Please try again.");
        setIsLoadingRefunds(false);
      }
    );

    return () => unsub();
  }, [activeView, isAdmin, isAuthenticated]);

  const handleLogout = () => {
    setActiveView("login_phone");
    setPhoneNumber("");
    setOtp("");
    setCurrentUserPhone("");
    setIsAdmin(false);
    setRegName("");
    setRegAge("");
    setRegGender("Male");
    setWalletBalance(0);
    setSavedPayments([]);
    setSelectedTicket(null);
    setTickets([]);
    setRefundQueue([]);
    setRechargeAmount("");
    setIsPaymentModalOpen(false);
    setSelectedPaymentId("");
    setAddNewPaymentKind("UPI");
    setAddNewPaymentDetail("");
    setIsPaymentProcessing(false);
    setIsRefundModalOpen(false);
    setRefundDescriptionText("");
    setError("");
  };

  const handleGetOtp = () => {
    if (!isTenDigitPhone(phoneNumber)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setError("");
    setOtp("");
    setActiveView("login_otp");
  };

  const handleVerifyOtp = async () => {
    // Admin bypass: allow admin dashboard without registration.
    if (phoneNumber === "0000000000") {
      setIsAdmin(true);
      setCurrentUserPhone("0000000000");
      setActiveView("admin");
      setIsVerifyingOtp(false);
      setError("");
      return;
    }

    if (!isFourDigitOtp(otp)) {
      setError("Please enter a valid 4-digit OTP.");
      return;
    }

    setIsVerifyingOtp(true);
    setError("");

    try {
      const userRef = doc(db, "users", phoneNumber);
      const userDoc = await getDoc(userRef);

      if (userDoc.exists()) {
        const userData = userDoc.data() as {
          balance?: number;
          name?: string;
          age?: number;
          gender?: Gender;
          savedPayments?: PaymentMethod[];
        };

        setWalletBalance(Number(userData.balance ?? 0));
        setRegName(userData.name ?? "");
        setRegAge(userData.age ? String(userData.age) : "");
        setRegGender(userData.gender ?? "Male");
        setSavedPayments(Array.isArray(userData.savedPayments) ? userData.savedPayments : []);

        setCurrentUserPhone(phoneNumber);
        setIsAdmin(false);
        setActiveView("book");
      } else {
        setActiveView("register");
      }
    } catch {
      setError("OTP verification failed. Please try again.");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleRegister = async () => {
    setError("");
    if (!regName.trim()) {
      setError("Please enter your name.");
      return;
    }
    const numericAge = Number(regAge);
    if (!Number.isFinite(numericAge) || numericAge <= 0) {
      setError("Please enter a valid age.");
      return;
    }

    setIsRegistering(true);
    try {
      await setDoc(doc(db, "users", phoneNumber), {
        name: regName.trim(),
        age: numericAge,
        gender: regGender,
        balance: 0,
        savedPayments: [],
      });

      setWalletBalance(0);
      setSavedPayments([]);
      setCurrentUserPhone(phoneNumber);
      setIsAdmin(false);
      setActiveView("book");
    } catch {
      setError("Registration failed. Please try again.");
    } finally {
      setIsRegistering(false);
    }
  };

  const handlePayFromWallet = async () => {
    if (!currentUserPhone) {
      setError("Please login first.");
      return;
    }
    if (!source || !destination || source === destination) {
      setError("Please select valid source and destination.");
      return;
    }
    if (currentRoute.length === 0 || currentFare <= 0) {
      setError("No valid route found for this journey.");
      return;
    }
    if (walletBalance < currentFare) {
      setError("Insufficient Wallet Balance");
      return;
    }

    setIsLoadingPayment(true);
    setError("");

    try {
      const userRef = doc(db, "users", currentUserPhone);
      const updatedBalance = walletBalance - currentFare;
      await updateDoc(userRef, { balance: updatedBalance });

      const payload = {
        userId: currentUserPhone,
        passengerName: regName || "Passenger",
        source,
        destination,
        fare: currentFare,
        pnr: createPnr(),
        date: new Date().toISOString(),
        ticketClass,
        ticketType,
        passType,
        status: "CONFIRMED" as TicketStatus,
      };

      const ref = await addDoc(collection(db, "tickets"), payload);
      setSelectedTicket({ id: ref.id, ...payload });
      setWalletBalance(updatedBalance);
      setActiveView("ticket");
    } catch {
      setError("Payment could not be processed. Please try again.");
    } finally {
      setIsLoadingPayment(false);
    }
  };

  const handleProceedToPay = () => {
    const amount = Number(rechargeAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid recharge amount.");
      return;
    }
    setError("");
    setIsPaymentModalOpen(true);
    setSelectedPaymentId(savedPayments[0]?.id ?? "new");
    setAddNewPaymentKind("UPI");
    setAddNewPaymentDetail("");
  };

  const handleConfirmPayment = async () => {
    if (!currentUserPhone) {
      setError("Please login first.");
      return;
    }

    const amountToPay = Number(rechargeAmount);
    if (!Number.isFinite(amountToPay) || amountToPay <= 0) {
      setError("Enter a valid recharge amount.");
      return;
    }

    if (!selectedPaymentId) {
      setError("Select a payment method to continue.");
      return;
    }

    let newPayment: PaymentMethod | null = null;
    if (selectedPaymentId === "new") {
      if (!addNewPaymentDetail.trim()) {
        setError(
          addNewPaymentKind === "UPI"
            ? "Enter a UPI ID to continue."
            : "Enter a Card PIN to continue."
        );
        return;
      }
      newPayment = {
        id: `pay_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type: addNewPaymentKind,
        detail: addNewPaymentDetail.trim(),
      };
    }

    setError("");
    setIsPaymentProcessing(true);

    try {
      await new Promise((r) => setTimeout(r, 2000));

      await runTransaction(db, async (tx) => {
        const userRef = doc(db, "users", currentUserPhone);
        const userSnap = await tx.get(userRef);
        const currentBalance = userSnap.exists()
          ? Number((userSnap.data() as { balance?: number }).balance ?? 0)
          : 0;
        const currentSaved = userSnap.exists()
          ? (userSnap.data() as { savedPayments?: PaymentMethod[] }).savedPayments
          : undefined;
        const safeSaved = Array.isArray(currentSaved) ? currentSaved : [];

        const updatedSaved = newPayment ? [...safeSaved, newPayment] : safeSaved;

        tx.set(
          userRef,
          { balance: currentBalance + amountToPay, savedPayments: updatedSaved },
          { merge: true }
        );
      });

      setWalletBalance((b) => b + amountToPay);
      if (newPayment) setSavedPayments((prev) => [...prev, newPayment]);

      setIsPaymentModalOpen(false);
      setRechargeAmount("");
      setSelectedPaymentId("");
      setAddNewPaymentDetail("");
    } catch {
      setError("Secure payment failed. Please try again.");
    } finally {
      setIsPaymentProcessing(false);
    }
  };

  const handleOpenRefund = () => {
    if (!selectedTicket) return;
    if (selectedTicket.status !== "CONFIRMED") return;
    setSelectedRefundReason("Train Delayed (>1 Hour)");
    setRefundDescriptionText("");
    setIsRefundModalOpen(true);
    setError("");
  };

  const handleSubmitRefund = async () => {
    if (!selectedTicket) return;
    if (!selectedRefundReason) {
      setError("Select an issue reason to continue.");
      return;
    }

    setIsSubmittingRefund(true);
    setError("");

    try {
      const payload = {
        status: "REFUND_PENDING" as TicketStatus,
        refundReason: selectedRefundReason,
        refundDescription: refundDescriptionText.trim() || undefined,
      };
      await updateDoc(doc(db, "tickets", selectedTicket.id), payload);
      setSelectedTicket({ ...selectedTicket, ...payload });
      setIsRefundModalOpen(false);
    } catch {
      setError("Unable to submit refund request. Please try again.");
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  const handleApproveRefund = async (ticket: Ticket) => {
    setApprovingTicketId(ticket.id);
    setError("");
    try {
      await runTransaction(db, async (tx) => {
        const ticketRef = doc(db, "tickets", ticket.id);
        const ticketSnap = await tx.get(ticketRef);
        if (!ticketSnap.exists()) return;
        const current = ticketSnap.data() as Partial<Ticket>;
        if (current.status !== "REFUND_PENDING") return;

        const userId = String(current.userId ?? "");
        const fare = Number(current.fare ?? 0);
        if (!userId) return;

        tx.update(ticketRef, { status: "REFUNDED" as TicketStatus });

        const userRef = doc(db, "users", userId);
        // Use atomic increment to avoid requiring a readable balance (fixes approve failing
        // in many Firestore rule setups where reading other users is restricted).
        tx.set(userRef, { balance: increment(fare) }, { merge: true });
      });
    } catch {
      setError("Refund approval failed. Please try again.");
    } finally {
      setApprovingTicketId("");
    }
  };

  const handleRejectRefund = async (ticket: Ticket) => {
    setRejectingTicketId(ticket.id);
    setError("");
    try {
      await updateDoc(doc(db, "tickets", ticket.id), {
        status: "REFUND_REJECTED" as TicketStatus,
      });
    } catch {
      setError("Refund rejection failed. Please try again.");
    } finally {
      setRejectingTicketId("");
    }
  };

  const showHeader = isAuthenticated && activeView !== "ticket";
  const showBottomNav =
    isAuthenticated &&
    (activeView === "book" ||
      activeView === "wallet" ||
      activeView === "history" ||
      activeView === "admin");

  return (
    <div className="w-full max-w-md mx-auto h-screen flex flex-col relative bg-gray-50 shadow-2xl overflow-hidden">
      {showHeader && (
        <header className="absolute top-0 z-10 flex w-full items-center justify-between bg-orange-500 px-4 py-4 text-white">
          <h1 className="text-lg font-bold">UTS Local</h1>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg bg-white/20 px-3 py-1 text-sm font-semibold transition hover:bg-white/30"
          >
            Logout
          </button>
        </header>
      )}

      {!isAuthenticated && activeView === "login_phone" && (
        <LoginPhoneView
          phoneNumber={phoneNumber}
          setPhoneNumber={setPhoneNumber}
          error={error}
          onGetOtp={handleGetOtp}
        />
      )}

      {!isAuthenticated && activeView === "login_otp" && (
        <LoginOtpView
          phoneNumber={phoneNumber}
          otp={otp}
          setOtp={setOtp}
          isVerifying={isVerifyingOtp}
          error={error}
          onVerify={handleVerifyOtp}
          onChangeNumber={() => {
            setActiveView("login_phone");
            setOtp("");
            setError("");
          }}
        />
      )}

      {!isAuthenticated && activeView === "register" && (
        <RegisterView
          regName={regName}
          regAge={regAge}
          regGender={regGender}
          setRegName={setRegName}
          setRegAge={setRegAge}
          setRegGender={setRegGender}
          isRegistering={isRegistering}
          error={error}
          onRegister={handleRegister}
        />
      )}

      {isAuthenticated && activeView === "book" && (
        <BookView
          stations={stations}
          source={source}
          destination={destination}
          setSource={setSource}
          setDestination={setDestination}
          walletBalance={walletBalance}
          baseFare={baseFare}
          currentFare={currentFare}
          currentRoute={currentRoute}
          ticketClass={ticketClass}
          ticketType={ticketType}
          passType={passType}
          setTicketClass={setTicketClass}
          setTicketType={setTicketType}
          setPassType={setPassType}
          onPayFromWallet={handlePayFromWallet}
          isLoadingPayment={isLoadingPayment}
          error={error}
        />
      )}

      {isAuthenticated && activeView === "wallet" && (
        <WalletView
          walletBalance={walletBalance}
          rechargeAmount={rechargeAmount}
          setRechargeAmount={setRechargeAmount}
          onProceed={handleProceedToPay}
          error={error}
        />
      )}

      {isAuthenticated && activeView === "history" && (
        <HistoryView
          tickets={tickets}
          isLoading={isLoadingTickets}
          error={error}
          onOpenTicket={(t) => {
            setSelectedTicket(t);
            setActiveView("ticket");
          }}
        />
      )}

      {isAuthenticated && activeView === "ticket" && selectedTicket && (
        <>
          <TicketView
            ticket={selectedTicket}
            onBack={() => setActiveView("history")}
            onOpenRefund={handleOpenRefund}
          />
          <RefundModal
            open={isRefundModalOpen}
            reasons={[
              "Train Cancelled",
              "Train Delayed (>1 Hour)",
              "Booked Wrong Route",
              "Payment Deducted Twice",
              "QR Invalid / Error",
              "Other",
            ]}
            selectedReason={selectedRefundReason}
            setSelectedReason={setSelectedRefundReason}
            descriptionText={refundDescriptionText}
            setDescriptionText={setRefundDescriptionText}
            onClose={() => setIsRefundModalOpen(false)}
            onSubmit={handleSubmitRefund}
            isSubmitting={isSubmittingRefund}
            error={error}
          />
        </>
      )}

      {isAuthenticated && isAdmin && activeView === "admin" && (
        <AdminView
          pendingRefunds={refundQueue}
          isLoading={isLoadingRefunds}
          error={error}
          approvingTicketId={approvingTicketId}
          rejectingTicketId={rejectingTicketId}
          onApprove={handleApproveRefund}
          onReject={handleRejectRefund}
        />
      )}

      <PaymentBottomSheet
        open={isPaymentModalOpen}
        amountToPay={Number(rechargeAmount || 0)}
        savedPayments={savedPayments}
        selectedPaymentId={selectedPaymentId}
        setSelectedPaymentId={setSelectedPaymentId}
        addNewKind={addNewPaymentKind}
        setAddNewKind={setAddNewPaymentKind}
        addNewDetail={addNewPaymentDetail}
        setAddNewDetail={setAddNewPaymentDetail}
        onClose={() => {
          if (isPaymentProcessing) return;
          setIsPaymentModalOpen(false);
          setSelectedPaymentId("");
          setAddNewPaymentDetail("");
          setError("");
        }}
        onConfirm={handleConfirmPayment}
        isProcessing={isPaymentProcessing}
      />

      {showBottomNav && (
        <nav className="absolute bottom-0 w-full border-t bg-white">
          {isAdmin ? (
            <div className="grid grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setActiveView("admin");
                  setError("");
                }}
                className={`py-3 text-sm font-semibold ${
                  activeView === "admin" ? "text-orange-500" : "text-gray-400"
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView("history");
                  setError("");
                }}
                className={`py-3 text-sm font-semibold ${
                  activeView === "history" ? "text-orange-500" : "text-gray-400"
                }`}
              >
                History
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setActiveView("book");
                  setError("");
                }}
                className={`py-3 text-sm font-semibold ${
                  activeView === "book" ? "text-orange-500" : "text-gray-400"
                }`}
              >
                Book
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView("wallet");
                  setError("");
                }}
                className={`py-3 text-sm font-semibold ${
                  activeView === "wallet" ? "text-orange-500" : "text-gray-400"
                }`}
              >
                Wallet
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView("history");
                  setError("");
                }}
                className={`py-3 text-sm font-semibold ${
                  activeView === "history" ? "text-orange-500" : "text-gray-400"
                }`}
              >
                History
              </button>
            </div>
          )}
        </nav>
      )}
    </div>
  );
}

