import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { UtensilsCrossed } from 'lucide-react';

export interface FlyingCartItem {
  id: string;
  name: string;
  image?: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

interface FlyToCartOverlayProps {
  items: FlyingCartItem[];
  onFlightComplete: (id: string) => void;
}

export const FlyToCartOverlay: React.FC<FlyToCartOverlayProps> = ({
  items,
  onFlightComplete,
}) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[75] overflow-hidden"
    >
      <AnimatePresence>
        {items.map((item) => {
          const dx = item.targetX - item.startX;
          const dy = item.targetY - item.startY;
          // Arc control peak: lift upward first before swooping into the cart bag
          const arcPeakY = Math.min(0, dy) - 64;
          const midX = dx * 0.42;
          const hasValidImage = Boolean(item.image?.trim());

          return (
            <React.Fragment key={item.id}>
              {/* Subtle warm origin ripple where the item was tapped */}
              <motion.div
                initial={{
                  x: item.startX - 24,
                  y: item.startY - 24,
                  scale: 0.4,
                  opacity: 0.85,
                }}
                animate={{
                  scale: 1.75,
                  opacity: 0,
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.42,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="fixed top-0 left-0 w-12 h-12 rounded-full border-2 border-[#C29B6B] bg-[#C29B6B]/15"
              />

              {/* Flying thumbnail / artisan dish token */}
              <motion.div
                initial={{
                  x: item.startX - 26,
                  y: item.startY - 26,
                  scale: 0.85,
                  rotate: 0,
                  opacity: 1,
                }}
                animate={{
                  x: [item.startX - 26, item.startX + midX - 26, item.targetX - 26],
                  y: [item.startY - 26, item.startY + arcPeakY - 26, item.targetY - 26],
                  scale: [0.85, 1.18, 0.32],
                  rotate: [0, -10, 12],
                  opacity: [1, 1, 0.85],
                }}
                exit={{
                  opacity: 0,
                  scale: 0.2,
                }}
                transition={{
                  duration: 0.62,
                  times: [0, 0.38, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                onAnimationComplete={() => onFlightComplete(item.id)}
                className="fixed top-0 left-0 w-[52px] h-[52px] rounded-full p-0.5 bg-gradient-to-br from-[#E4C294] via-[#C29B6B] to-[#8D6B43] shadow-[0_10px_28px_rgba(194,155,107,0.55)] flex items-center justify-center"
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-[#0E1015] border border-black/40 flex items-center justify-center">
                  {hasValidImage ? (
                    <img
                      src={item.image!.trim()}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UtensilsCrossed className="w-5 h-5 text-[#C29B6B]" />
                  )}
                </div>
              </motion.div>
            </React.Fragment>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
