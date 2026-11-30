import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Banknote,
  Lock,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  QrCode,
} from 'lucide-react';
import { CartItem, OrderType, PaymentMethod, OrderDetails, CafeTable } from '../types';
import { CAFE_INFO } from '../data/menuData';
import { DEFAULT_CAFE_TABLES, formatTableLabel } from '../data/tablesData';
import { formatPrice, calculateBill } from '../utils/cafeHelpers';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  orderType: OrderType;
  appliedCoupon: string;
  onOrderSuccess: (order: OrderDetails) => void;
  tables?: CafeTable[];
  scannedTable?: string | null;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  items,
  orderType,
  appliedCoupon,
  onOrderSuccess,
  tables,
  scannedTable,
}) => {
  const availableTables = useMemo(
    () => (tables !== undefined ? tables : DEFAULT_CAFE_TABLES),
    [tables]
  );
  const tableOptions = useMemo(
    () => availableTables.map((t) => ({ id: t.id, label: formatTableLabel(t) })),
    [availableTables]
  );

  // Form states
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [tableNumber, setTableNumber] = useState(() => {
    if (scannedTable?.trim()) return scannedTable.trim();
    const first = availableTables[0];
    return first ? formatTableLabel(first) : '';
  });
  const [pickupTime, setPickupTime] = useState('15-20 mins (Earliest)');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  // Payment method: Counter only per request
  const paymentMethod: PaymentMethod = 'counter';
  const [isProcessing, setIsProcessing] = useState(false);
  const [formError, setFormError] = useState('');

  // Keep selected table synced with QR scan or live admin table updates
  useEffect(() => {
    if (!isOpen) return;
    if (scannedTable?.trim()) {
      setTableNumber(scannedTable.trim());
      return;
    }
    setTableNumber((prev) => {
      if (prev && tableOptions.some((opt) => opt.label === prev)) {
        return prev;
      }
      return tableOptions[0]?.label || '';
    });
  }, [isOpen, scannedTable, tableOptions]);

  if (!isOpen) return null;

  const bill = calculateBill(items, appliedCoupon, orderType);
  const simulatedOrderId = `ES-${Math.floor(100000 + Math.random() * 900000)}`;

  const hasScannedCustomOption =
    Boolean(scannedTable?.trim()) &&
    !tableOptions.some((opt) => opt.label === scannedTable?.trim());

  const handleProcessPayment = (e: React.FormEvent) => {
    e.preventDefault();

    if (!customerName.trim()) {
      setFormError('Please provide your name for the order receipt.');
      return;
    }

    const trimmedPhone = customerPhone.trim();
    if (trimmedPhone.length > 0 && trimmedPhone.length < 10) {
      setFormError('Please enter a valid 10-digit mobile number or leave it blank.');
      return;
    }

    if (orderType === 'dine-in' && !tableNumber.trim()) {
      setFormError('Please select or enter your table number.');
      return;
    }

    if (orderType === 'delivery' && !deliveryAddress.trim()) {
      setFormError('Please provide your complete delivery address.');
      return;
    }

    setFormError('');
    setIsProcessing(true);

    // Simulate express payment gateway processing
    setTimeout(() => {
      setIsProcessing(false);
      const newOrder: OrderDetails = {
        orderId: simulatedOrderId,
        createdAt: new Date().toISOString(),
        orderType,
        tableNumber: orderType === 'dine-in' ? tableNumber.trim() : undefined,
        customerName: customerName.trim(),
        customerPhone: trimmedPhone,
        customerAddress: orderType === 'delivery' ? deliveryAddress.trim() : undefined,
        pickupTime: orderType === 'takeaway' ? pickupTime : undefined,
        items,
        subtotal: bill.subtotal,
        discount: bill.discount,
        couponCode: appliedCoupon || undefined,
        gst: bill.gst,
        serviceCharge: bill.serviceCharge,
        deliveryFee: bill.deliveryFee,
        total: bill.total,
        paymentMethod,
        paymentStatus: 'pending',
        transactionId: `TXN_COUNTER_${Date.now().toString().slice(-8)}`,
        orderStatus: 'received',
      };

      onOrderSuccess(newOrder);
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 w-full h-[100dvh] min-h-screen bg-[#0A0B0E] overflow-y-auto">
      <div className="relative w-full min-h-[100dvh] bg-[#0E1015] flex flex-col text-left animate-in fade-in duration-200">
        {/* Header */}
        <div className="w-full px-4 py-4 sm:px-8 sm:py-5 lg:px-12 border-b border-white/10 bg-[#0A0B0E] shrink-0">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="min-w-0">
              <span className="text-xl sm:text-2xl lg:text-3xl font-light text-[#E5E7EB] block truncate">
                Express Bill &amp; Payment
              </span>
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5 font-light">
                Complete your order for instant kitchen dispatch at <strong className="text-zinc-300 font-medium">{CAFE_INFO.name}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close checkout"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-zinc-900 text-zinc-400 hover:text-white border border-white/10 flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Full-Screen Responsive Form Content */}
        <form onSubmit={handleProcessPayment} className="w-full flex-1 flex flex-col justify-between">
          <div className="w-full max-w-6xl mx-auto flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10 space-y-6">
            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-300 text-xs sm:text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
              {/* Section 1: Customer Contact & Dining Details */}
              <div className="lg:col-span-7 space-y-5 lg:p-6 lg:rounded-2xl lg:bg-[#0A0B0E]/60 lg:border lg:border-white/10">
                <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-[#C29B6B] flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#C29B6B]/20 text-[#C29B6B] flex items-center justify-center text-[11px] font-mono">1</span>
                  <span>Customer Details ({orderType.toUpperCase()})</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-zinc-400 block mb-1.5">
                      Full Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rohan Roy"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3.5 py-3 sm:py-2.5 rounded-xl bg-[#0A0B0E] border border-white/10 text-xs sm:text-sm text-[#E5E7EB] placeholder-zinc-600 focus:outline-none focus:border-[#C29B6B] font-light"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-zinc-400 block mb-1.5">
                      Phone Number <span className="text-zinc-500 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="tel"
                      placeholder="+91 98765 43210 (Optional)"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full px-3.5 py-3 sm:py-2.5 rounded-xl bg-[#0A0B0E] border border-white/10 text-xs sm:text-sm text-[#E5E7EB] placeholder-zinc-600 focus:outline-none focus:border-[#C29B6B] font-mono"
                    />
                  </div>
                </div>

                {/* Conditional field according to OrderType */}
                {orderType === 'dine-in' && (
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-medium text-zinc-400 block">
                        {scannedTable?.trim() ? 'Table Number' : 'Table / Seating Area'}
                      </label>
                      {scannedTable?.trim() && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#C29B6B] font-medium">
                          <QrCode className="w-3 h-3" />
                          <span>QR Verified</span>
                        </span>
                      )}
                    </div>
                    {scannedTable?.trim() ? (
                      <div className="w-full px-3.5 py-3 sm:py-2.5 rounded-xl bg-[#0A0B0E] border border-[#C29B6B]/45 text-xs sm:text-sm text-[#E5E7EB] flex items-center justify-between gap-2">
                        <span className="font-semibold text-white truncate">
                          {scannedTable.trim()}
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#C29B6B]/15 text-[#C29B6B] border border-[#C29B6B]/30 shrink-0">
                          Scanned Table
                        </span>
                      </div>
                    ) : tableOptions.length > 0 || hasScannedCustomOption ? (
                      <select
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        className="w-full px-3.5 py-3 sm:py-2.5 rounded-xl bg-[#0A0B0E] border border-white/10 text-xs sm:text-sm text-[#E5E7EB] focus:outline-none focus:border-[#C29B6B]"
                      >
                        {hasScannedCustomOption && scannedTable?.trim() && (
                          <option value={scannedTable.trim()}>{scannedTable.trim()}</option>
                        )}
                        {tableOptions.map((opt) => (
                          <option key={opt.id} value={opt.label}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="Enter table number (e.g. Table 1)"
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        className="w-full px-3.5 py-3 sm:py-2.5 rounded-xl bg-[#0A0B0E] border border-white/10 text-xs sm:text-sm text-[#E5E7EB] placeholder-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    )}
                  </div>
                )}

                {orderType === 'takeaway' && (
                  <div>
                    <label className="text-xs font-medium text-zinc-400 block mb-1.5">
                      Preferred Pickup Timing
                    </label>
                    <select
                      value={pickupTime}
                      onChange={(e) => setPickupTime(e.target.value)}
                      className="w-full px-3.5 py-3 sm:py-2.5 rounded-xl bg-[#0A0B0E] border border-white/10 text-xs sm:text-sm text-[#E5E7EB] focus:outline-none focus:border-[#C29B6B]"
                    >
                      <option value="15-20 mins (Earliest)">Earliest (15 - 20 mins)</option>
                      <option value="In 30 mins">In 30 mins</option>
                      <option value="In 45 mins">In 45 mins</option>
                      <option value="In 1 hour">In 1 hour</option>
                    </select>
                  </div>
                )}

                {orderType === 'delivery' && (
                  <div>
                    <label className="text-xs font-medium text-zinc-400 block mb-1.5">
                      Complete Delivery Address <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Flat / Building number, Street, Landmark, Pin code..."
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0B0E] border border-white/10 text-xs sm:text-sm text-[#E5E7EB] placeholder-zinc-600 focus:outline-none focus:border-[#C29B6B] font-light"
                    />
                  </div>
                )}
              </div>

              {/* Section 2: Payment Method & Order Summary */}
              <div className="lg:col-span-5 space-y-4 lg:p-6 lg:rounded-2xl lg:bg-[#0A0B0E]/60 lg:border lg:border-white/10 border-t border-white/5 pt-5 lg:pt-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-widest text-[#C29B6B] flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#C29B6B]/20 text-[#C29B6B] flex items-center justify-center text-[11px] font-mono">2</span>
                    <span>Payment Method</span>
                  </h3>
                  <span className="text-xs sm:text-sm font-medium text-zinc-400">
                    Total: <span className="text-[#C29B6B] text-sm sm:text-base font-mono font-semibold">{formatPrice(bill.total)}</span>
                  </span>
                </div>

                {/* Compact Items Preview */}
                <div className="p-3.5 rounded-2xl bg-[#0A0B0E] border border-white/5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-mono text-zinc-500">
                    <span>Order Items ({items.reduce((sum, i) => sum + i.quantity, 0)})</span>
                    <span>Amount</span>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1 text-xs">
                    {items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 text-zinc-300">
                        <span className="truncate">
                          <span className="font-mono text-[#C29B6B] mr-1.5">{item.quantity}x</span>
                          {item.name}
                        </span>
                        <span className="font-mono text-zinc-200 shrink-0">
                          {formatPrice(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pay at Counter Card */}
                <div className="p-4 rounded-2xl bg-[#0A0B0E] border border-[#C29B6B]/40 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#C29B6B]/15 border border-[#C29B6B]/30 flex items-center justify-center text-[#C29B6B] shrink-0">
                      <Banknote className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#E5E7EB]">
                        At Counter
                      </h4>
                      <span className="text-[11px] text-zinc-400">Pay in Cash or Card at Cafe Counter</span>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-400 font-light leading-relaxed pt-2 border-t border-white/5">
                    Your order will be transmitted directly to the kitchen. You can settle your bill of <strong className="text-[#C29B6B] font-mono font-medium">{formatPrice(bill.total)}</strong> when served or upon collecting your order at the barista station.
                  </p>
                </div>

                {/* Security footnote */}
                <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-2 border-t border-white/5 font-mono">
                  <div className="flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-[#C29B6B]" />
                    <span>Direct Kitchen Dispatch</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>Instant Confirmation</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Submit Action Bar */}
          <div className="sticky bottom-0 w-full px-4 py-4 sm:px-8 lg:px-12 bg-[#0A0B0E]/95 backdrop-blur-md border-t border-white/10 shrink-0">
            <div className="max-w-6xl mx-auto">
              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-4 px-6 rounded-xl bg-[#C29B6B] hover:bg-[#B18A5A] text-black font-semibold uppercase tracking-widest text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-[#C29B6B]/10 transition-all active:scale-[0.99] disabled:opacity-50"
              >
                {isProcessing ? (
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full border-2 border-black border-t-transparent animate-spin" />
                    <span>Confirming Order...</span>
                  </div>
                ) : (
                  <>
                    <span>Confirm Order ({formatPrice(bill.total)})</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.2]" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
