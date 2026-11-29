import React from 'react';
import { Home, Tag, ShoppingBag, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export type NavTab = 'home' | 'offers' | 'contact';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  cartCount: number;
  cartBumpTrigger?: number;
  onOpenCart: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  cartCount,
  cartBumpTrigger = 0,
  onOpenCart,
}) => {
  return (
    <nav
      id="bottom-navigation-bar"
      aria-label="Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#0A0B0E]/95 backdrop-blur-xl border-t border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.6)]"
    >
      <div className="max-w-md mx-auto px-4 py-1.5 flex items-center justify-around">
        {/* 1. Home */}
        <motion.button
          id="bottom-nav-home"
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors relative ${
            activeTab === 'home'
              ? 'text-[#C29B6B]'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="relative">
            <Home className="w-5 h-5" />
            {activeTab === 'home' && (
              <motion.span
                layoutId="bottom-nav-active-dot"
                transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1 rounded-full bg-[#C29B6B]"
              />
            )}
          </div>
          <span className="text-[10px] tracking-wider uppercase font-medium mt-1">
            Home
          </span>
        </motion.button>

        {/* 2. Offer's */}
        <motion.button
          id="bottom-nav-offers"
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelectTab('offers')}
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors relative ${
            activeTab === 'offers'
              ? 'text-[#C29B6B]'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="relative">
            <Tag className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#C29B6B]" />
            {activeTab === 'offers' && (
              <motion.span
                layoutId="bottom-nav-active-dot"
                transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1 rounded-full bg-[#C29B6B]"
              />
            )}
          </div>
          <span className="text-[10px] tracking-wider uppercase font-medium mt-1">
            Offer&apos;s
          </span>
        </motion.button>

        {/* 3. Cart */}
        <motion.button
          id="bottom-nav-cart"
          whileTap={{ scale: 0.92 }}
          onClick={onOpenCart}
          className="flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors text-zinc-400 hover:text-[#C29B6B] relative group"
        >
          <div id="bottom-nav-cart-target" className="relative">
            {/* Expanding golden impulse ring on item arrival */}
            <AnimatePresence>
              {cartBumpTrigger > 0 && (
                <motion.span
                  key={`ripple-${cartBumpTrigger}`}
                  initial={{ scale: 0.8, opacity: 0.75 }}
                  animate={{ scale: 2.1, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 -mt-3.5 rounded-full border-2 border-[#C29B6B] pointer-events-none"
                />
              )}
            </AnimatePresence>

            <motion.div
              key={`bag-${cartBumpTrigger}`}
              initial={false}
              animate={
                cartBumpTrigger > 0
                  ? {
                      scale: [1, 1.24, 0.92, 1.06, 1],
                      rotate: [0, -10, 8, -3, 0],
                    }
                  : { scale: 1, rotate: 0 }
              }
              transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
              className="w-9 h-9 -mt-3.5 rounded-full bg-[#C29B6B] text-black flex items-center justify-center shadow-lg shadow-[#C29B6B]/25"
            >
              <ShoppingBag className="w-4 h-4 stroke-[2.4]" />
            </motion.div>

            <AnimatePresence mode="popLayout">
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: [0.4, 1.25, 1], opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute -top-4 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono tabular-nums font-bold flex items-center justify-center border border-[#0A0B0E] shadow-md"
                >
                  {cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <span className="text-[10px] tracking-wider uppercase font-medium mt-0.5 text-zinc-300 group-hover:text-[#C29B6B]">
            Cart
          </span>
        </motion.button>

        {/* 4. Contact */}
        <motion.button
          id="bottom-nav-contact"
          whileTap={{ scale: 0.92 }}
          onClick={() => onSelectTab('contact')}
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors relative ${
            activeTab === 'contact'
              ? 'text-[#C29B6B]'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <div className="relative">
            <MapPin className="w-5 h-5" />
            {activeTab === 'contact' && (
              <motion.span
                layoutId="bottom-nav-active-dot"
                transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1 rounded-full bg-[#C29B6B]"
              />
            )}
          </div>
          <span className="text-[10px] tracking-wider uppercase font-medium mt-1">
            Contact
          </span>
        </motion.button>
      </div>
    </nav>
  );
};
