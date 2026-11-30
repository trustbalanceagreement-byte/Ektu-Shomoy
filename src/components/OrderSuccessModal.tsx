import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'motion/react';
import {
  Printer,
  Coffee,
  X,
} from 'lucide-react';
import { OrderDetails } from '../types';
import { CAFE_INFO } from '../data/menuData';
import { formatPrice } from '../utils/cafeHelpers';

interface OrderSuccessModalProps {
  order: OrderDetails | null;
  onClose: () => void;
  onNewOrder: () => void;
}

export const OrderSuccessModal: React.FC<OrderSuccessModalProps> = ({
  order,
  onClose,
  onNewOrder,
}) => {
  useEffect(() => {
    if (order) {
      // Fire celebratory confetti
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.55 },
        colors: ['#C29B6B', '#E5E7EB', '#10B981', '#3B82F6'],
      });
    }
  }, [order]);

  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 w-full h-[100dvh] min-h-screen bg-[#0A0B0E] overflow-y-auto print:static print:inset-auto print:w-full print:h-auto print:min-h-0 print:overflow-visible print:p-0 print:bg-white print:!opacity-100 print:!transform-none"
    >
      <div className="relative w-full min-h-[100dvh] bg-[#0E1015] flex flex-col justify-between text-left print:block print:min-h-0 print:h-auto print:bg-white print:text-black">
        {/* Top Celebration Banner (hidden in print) */}
        <div className="px-4 py-6 sm:px-8 sm:py-7 bg-[#0A0B0E] border-b border-white/10 text-center space-y-2.5 print:hidden relative shrink-0 overflow-hidden">
          {/* Subtle ambient radial glow behind checkmark */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-72 h-40 bg-emerald-500/10 blur-3xl rounded-full"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation screen"
            className="absolute top-4 right-4 sm:top-6 sm:right-6 w-9 h-9 rounded-full bg-zinc-900 text-zinc-400 hover:text-white flex items-center justify-center border border-white/10 transition-colors z-10"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Animated Order Confirmed Badge */}
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 mx-auto flex items-center justify-center">
            <motion.span
              initial={{ scale: 0.7, opacity: 0.7 }}
              animate={{ scale: [0.85, 1.55], opacity: [0.6, 0] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inset-0 rounded-2xl border-2 border-emerald-400/50"
            />
            <motion.span
              initial={{ scale: 0.7, opacity: 0.5 }}
              animate={{ scale: [0.85, 1.35], opacity: [0.45, 0] }}
              transition={{ duration: 1.4, delay: 0.35, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inset-0 rounded-2xl border border-[#C29B6B]/40"
            />
            <motion.div
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.06 }}
              className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 flex items-center justify-center shadow-lg shadow-emerald-950/40"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-7 h-7 sm:w-8 sm:h-8"
              >
                <motion.path
                  d="M20 6L9 17l-5-5"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45, delay: 0.22, ease: 'easeOut' }}
                />
              </svg>
            </motion.div>
          </div>

          <motion.h2
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="text-2xl sm:text-3xl font-light tracking-tight text-[#E5E7EB]"
          >
            Order Confirmed!
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto font-light leading-relaxed"
          >
            Your ticket has been sent to our barista and head chef. Sit back and enjoy the ambient rhythm at <strong className="text-zinc-200 font-medium">{CAFE_INFO.name}</strong>.
          </motion.p>
        </div>

        {/* Printable Digital Tax Invoice Body (Full-screen responsive on desktop & mobile, single-page on print) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-6xl mx-auto flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10 space-y-6 text-[#E5E7EB] print:max-w-none print:w-full print:p-4 print:space-y-3 print:text-black print:break-inside-avoid print:!opacity-100 print:!transform-none"
        >
          {/* Cafe Header & Invoice Metadata */}
          <div className="border-b border-white/10 pb-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:flex-row print:pb-3 print:gap-2 print:border-black/25">
            <div>
              <div className="flex items-center gap-2">
                <Coffee className="w-5 h-5 text-[#C29B6B] print:text-black print:w-4 print:h-4" />
                <h3 className="text-xl sm:text-2xl font-light tracking-tight text-[#E5E7EB] print:text-lg print:font-semibold print:text-black">
                  {CAFE_INFO.name}
                </h3>
              </div>
              <p className="text-xs text-zinc-400 print:text-[10px] print:text-gray-600 font-light">
                {CAFE_INFO.subtitle}
              </p>
              <p className="text-[11px] text-zinc-500 print:text-[10px] print:text-gray-600 mt-0.5 font-mono">
                Hours: {CAFE_INFO.openingHours} Daily • Ph: {CAFE_INFO.phone}
              </p>
            </div>

            <div className="text-left sm:text-right print:text-right">
              <span className="text-[10px] uppercase font-mono tracking-widest text-[#C29B6B] print:text-gray-700 block">
                Official Bill Receipt
              </span>
              <span className="text-sm sm:text-base font-mono font-semibold text-[#E5E7EB] print:text-sm print:text-black">
                #{order.orderId}
              </span>
              <div className="text-[11px] text-zinc-500 print:text-[10px] print:text-gray-600 font-mono">
                {order.createdAt}
              </div>
            </div>
          </div>

          {/* Responsive Two-Column Desktop Layout / Single-Page Print Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start print:block print:space-y-3">
            {/* Left Column: Guest Summary & Itemized List */}
            <div className="lg:col-span-7 space-y-6 print:space-y-3">
              {/* Customer & Order Details Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#0A0B0E] p-4 sm:p-5 rounded-2xl border border-white/5 print:grid-cols-2 print:gap-3 print:p-2.5 print:rounded-lg print:bg-gray-50 print:border-gray-300">
                <div>
                  <span className="text-[10px] uppercase font-mono text-zinc-500 print:text-gray-600 block mb-0.5">
                    Guest Name
                  </span>
                  <strong className="text-[#E5E7EB] print:text-black font-medium text-xs sm:text-sm print:text-xs">
                    {order.customerName}
                  </strong>
                  {order.customerPhone && order.customerPhone !== 'N/A' && (
                    <div className="text-[11px] text-zinc-400 print:text-gray-700 font-mono mt-0.5 print:text-[10px]">
                      {order.customerPhone}
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-[10px] uppercase font-mono text-zinc-500 print:text-gray-600 block mb-0.5">
                    Order Type &amp; Place
                  </span>
                  <strong className="text-[#C29B6B] print:text-black font-semibold uppercase text-xs sm:text-sm print:text-xs">
                    {order.orderType}
                  </strong>
                  <div className="text-[11px] text-zinc-400 print:text-gray-700 font-light mt-0.5 print:text-[10px]">
                    {order.tableNumber || order.pickupTime || order.customerAddress}
                  </div>
                </div>
              </div>

              {/* Itemized Order Table */}
              <div className="space-y-2.5 print:space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-widest text-zinc-400 border-b border-white/10 pb-2 flex justify-between print:text-[10px] print:text-gray-700 print:pb-1 print:border-black/25">
                  <span>Item Description</span>
                  <span>Amount</span>
                </div>

                <div className="space-y-2.5 text-xs sm:text-sm print:space-y-1 print:text-[11px]">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-start gap-4 print:py-0.5">
                      <div>
                        <div className="font-normal text-[#E5E7EB] print:text-black">
                          <span className="font-mono text-zinc-400 print:text-gray-700 mr-1.5">{item.quantity}x</span>
                          {item.name}
                          {item.selectedSize && (
                            <span className="text-[11px] font-light text-zinc-400 print:text-gray-600 ml-1 print:text-[10px]">
                              ({item.selectedSize})
                            </span>
                          )}
                        </div>
                        {item.selectedOptions.length > 0 && (
                          <div className="text-[10px] text-[#C29B6B] print:text-gray-600 font-mono print:text-[9px]">
                            {item.selectedOptions.map((o) => o.selectedOption).join(', ')}
                          </div>
                        )}
                        {item.specialInstructions && (
                          <div className="text-[10px] text-zinc-500 print:text-gray-600 italic print:text-[9px]">
                            Note: {item.specialInstructions}
                          </div>
                        )}
                      </div>
                      <span className="font-mono text-zinc-300 print:text-black shrink-0">
                        {formatPrice(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Payment & Tax Summary */}
            <div className="lg:col-span-5 lg:p-6 lg:rounded-2xl lg:bg-[#0A0B0E] lg:border lg:border-white/10 border-t border-white/10 pt-4 space-y-2 text-xs sm:text-sm text-zinc-400 print:border-t print:border-x-0 print:border-b-0 print:bg-transparent print:rounded-none print:border-black/25 print:pt-2.5 print:p-0 print:space-y-1 print:text-[11px] print:text-gray-700 font-light">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="text-[#E5E7EB] font-mono print:text-black font-medium">{formatPrice(order.subtotal)}</span>
              </div>

              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-400 font-mono print:text-green-700">
                  <span>Discount ({order.couponCode})</span>
                  <span>-{formatPrice(order.discount)}</span>
                </div>
              )}

              {order.gst > 0 && (
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span className="text-[#E5E7EB] font-mono print:text-black font-medium">{formatPrice(order.gst)}</span>
                </div>
              )}

              {order.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span>Service Gratuity (2.5%)</span>
                  <span className="text-[#E5E7EB] font-mono print:text-black font-medium">{formatPrice(order.serviceCharge)}</span>
                </div>
              )}

              {order.deliveryFee > 0 && (
                <div className="flex justify-between">
                  <span>Doorstep Delivery</span>
                  <span className="text-[#E5E7EB] font-mono print:text-black font-medium">{formatPrice(order.deliveryFee)}</span>
                </div>
              )}

              <div className="flex justify-between pt-3 border-t border-white/10 text-sm sm:text-base font-light text-[#E5E7EB] print:pt-2 print:text-sm print:text-black print:border-black/25">
                <span className="uppercase tracking-wider text-xs sm:text-sm print:text-xs font-semibold">Total Paid</span>
                <span className="text-base sm:text-lg font-mono font-medium text-[#C29B6B] print:text-sm print:font-bold print:text-black">{formatPrice(order.total)}</span>
              </div>

              {/* Transaction Stamp */}
              <div className="mt-3 p-3 rounded-xl bg-[#0E1015] border border-white/5 text-[11px] text-zinc-400 flex flex-wrap items-center justify-between gap-2 print:mt-2 print:p-2 print:rounded-lg print:text-[10px] print:bg-gray-100 print:border-gray-300">
                <div>
                  <span className="font-medium uppercase text-emerald-400 print:text-green-700 tracking-wider">
                    {order.paymentStatus === 'paid' ? 'Paid Online' : 'Pay at Counter'}
                  </span>
                  <span className="text-zinc-500 print:text-gray-600 ml-1.5">via {order.paymentMethod.toUpperCase()}</span>
                </div>
                <code className="text-[10px] text-zinc-400 font-mono print:text-gray-700">{order.transactionId}</code>
              </div>

              <p className="hidden print:block text-center text-[9px] text-gray-500 pt-2 font-mono">
                Thank you for dining with {CAFE_INFO.name}!
              </p>
            </div>
          </div>
        </motion.div>

        {/* Responsive Bottom Action Bar (hidden in print) */}
        <div className="sticky bottom-0 w-full px-4 py-4 sm:px-8 lg:px-12 bg-[#0A0B0E]/95 backdrop-blur-md border-t border-white/10 print:hidden shrink-0">
          <div className="max-w-6xl mx-auto flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-3 sm:py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-white/10 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <Printer className="w-4 h-4 text-[#C29B6B]" />
              <span>Print Receipt</span>
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                onClose();
                onNewOrder();
              }}
              className="px-6 py-3 sm:py-2.5 rounded-xl bg-[#C29B6B] hover:bg-[#B18A5A] text-black text-xs font-semibold uppercase tracking-widest transition-all shadow-md"
            >
              Order More Items
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
