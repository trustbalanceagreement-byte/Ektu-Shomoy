import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { MenuSection } from './components/MenuSection';
import { CafeExperience } from './components/CafeExperience';
import { OffersPage } from './components/OffersPage';
import { ContactPage } from './components/ContactPage';
import { BottomNav, NavTab } from './components/BottomNav';
import { Footer } from './components/Footer';
import { ItemCustomizerModal } from './components/ItemCustomizerModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { TableBookingModal } from './components/TableBookingModal';
import { OrderHistoryModal } from './components/OrderHistoryModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { FlyToCartOverlay, FlyingCartItem } from './components/FlyToCartOverlay';
import { MenuItem, CartItem, OrderType, OrderDetails, CafeTable } from './types';
import { mergeCafeTables } from './data/tablesData';
import { calculateBill } from './utils/cafeHelpers';
import { Check, UtensilsCrossed } from 'lucide-react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  saveOrderToFirestore,
  fetchUserOrders,
  fetchAllTables,
  subscribeToTables,
  signInWithGoogle,
  logOutUser,
  isUserAdmin,
} from './firebase';

export default function App() {
  // Navigation active tab
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Cart state persisted to localStorage
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('es_cafe_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Order history persisted to localStorage
  const [orderHistory, setOrderHistory] = useState<OrderDetails[]>(() => {
    try {
      const saved = localStorage.getItem('es_cafe_orders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const remoteOrders = await fetchUserOrders(user.uid);
          if (remoteOrders && remoteOrders.length > 0) {
            setOrderHistory((prev) => {
              const existingIds = new Set(prev.map((o) => o.orderId));
              const newOrders = remoteOrders.filter((o) => !existingIds.has(o.orderId));
              return [...newOrders, ...prev];
            });
          }
        } catch (err) {
          console.warn('Could not sync user orders from Firestore:', err);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const [orderType, setOrderType] = useState<OrderType>('dine-in');
  const [appliedCoupon, setAppliedCoupon] = useState<string>('');
  const [remoteTables, setRemoteTables] = useState<CafeTable[]>([]);
  const [scannedTable, setScannedTable] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('table')?.trim();
      if (fromUrl) {
        sessionStorage.setItem('es_cafe_scanned_table', fromUrl);
        return fromUrl;
      }
      return sessionStorage.getItem('es_cafe_scanned_table');
    } catch {
      return null;
    }
  });

  const cafeTables = useMemo(() => mergeCafeTables(remoteTables), [remoteTables]);

  // Sync admin-managed tables in real time
  useEffect(() => {
    fetchAllTables()
      .then((res) => {
        if (res) setRemoteTables(res);
      })
      .catch(() => {});

    const unsubTables = subscribeToTables((updated) => {
      setRemoteTables(updated || []);
    });

    return () => unsubTables();
  }, []);

  // Modals state
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isBookTableOpen, setIsBookTableOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [activeSuccessOrder, setActiveSuccessOrder] = useState<OrderDetails | null>(null);
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);

  // Toast notification & fly-to-cart animation state
  const [toastState, setToastState] = useState<{
    id: number;
    message: string;
    image?: string;
    isCartToast?: boolean;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [flyingItems, setFlyingItems] = useState<FlyingCartItem[]>([]);
  const [cartBumpTrigger, setCartBumpTrigger] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem('es_cafe_cart', JSON.stringify(cartItems));
    } catch {
      // ignore
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem('es_cafe_orders', JSON.stringify(orderHistory));
    } catch {
      // ignore
    }
  }, [orderHistory]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('table')?.trim();
      const justScanned = sessionStorage.getItem('es_cafe_qr_just_scanned') === '1';
      const tableParam = fromUrl || (justScanned ? sessionStorage.getItem('es_cafe_scanned_table')?.trim() : '');

      if (tableParam) {
        setOrderType('dine-in');
        setScannedTable(tableParam);
        sessionStorage.setItem('es_cafe_scanned_table', tableParam);
        sessionStorage.removeItem('es_cafe_qr_just_scanned');
        if (window.location.search) {
          window.history.replaceState({}, '', window.location.pathname || '/');
        }
        showToast(`Table "${tableParam}" selected via QR`);
        setTimeout(() => {
          const el = document.getElementById('menu-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 350);
      }
    } catch {
      // ignore URL parsing issues
    }

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (msg: string, image?: string, isCartToast = false) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastState({ id: Date.now(), message: msg, image, isCartToast });
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, 2900);
  };

  const triggerCartFlight = (
    name: string,
    image?: string,
    sourcePos?: { x: number; y: number }
  ) => {
    const cartTarget = document.getElementById('bottom-nav-cart-target');
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (sourcePos && cartTarget && !prefersReducedMotion) {
      const targetRect = cartTarget.getBoundingClientRect();
      const flightId = `fly-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setFlyingItems((prev) => [
        ...prev,
        {
          id: flightId,
          name,
          image,
          startX: sourcePos.x,
          startY: sourcePos.y,
          targetX: targetRect.left + targetRect.width / 2,
          targetY: targetRect.top + targetRect.height / 2 - 6,
        },
      ]);
    } else {
      setCartBumpTrigger((prev) => prev + 1);
    }
  };

  const handleFlightComplete = useCallback((flightId: string) => {
    setFlyingItems((prev) => prev.filter((item) => item.id !== flightId));
    setCartBumpTrigger((prev) => prev + 1);
  }, []);

  // Cart actions
  const handleAddToCart = (item: CartItem, sourcePos?: { x: number; y: number }) => {
    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) =>
          i.menuItemId === item.menuItemId &&
          i.selectedSize === item.selectedSize &&
          JSON.stringify(i.selectedOptions) === JSON.stringify(item.selectedOptions) &&
          i.specialInstructions === item.specialInstructions
      );

      if (existingIdx > -1) {
        const copy = [...prev];
        copy[existingIdx] = {
          ...copy[existingIdx],
          quantity: copy[existingIdx].quantity + item.quantity,
        };
        return copy;
      } else {
        return [...prev, item];
      }
    });

    triggerCartFlight(item.name, item.image, sourcePos);
    showToast(`Added "${item.name}" to your cart`, item.image, true);
  };

  const handleQuickAdd = (menuItem: MenuItem, sourcePos?: { x: number; y: number }) => {
    const defaultSize = menuItem.availableSizes?.[0]?.name;
    const sizeMultiplier = menuItem.availableSizes?.[0]?.priceMultiplier || 1.0;
    const unitPrice = Math.round(menuItem.price * sizeMultiplier);

    const newItem: CartItem = {
      id: `${menuItem.id}-${Date.now()}`,
      menuItemId: menuItem.id,
      name: menuItem.name,
      basePrice: menuItem.price,
      selectedSize: defaultSize,
      sizeMultiplier,
      selectedOptions: [],
      unitPrice,
      quantity: 1,
      image: menuItem.image,
      isVeg: menuItem.isVeg,
    };

    handleAddToCart(newItem, sourcePos);
  };

  const handleUpdateQuantity = (id: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
    } else {
      setCartItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, quantity: newQty } : item))
      );
    }
  };

  const handleRemoveItem = (id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const handleProceedToCheckout = (coupon: string) => {
    setAppliedCoupon(coupon);
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handleOrderSuccess = (order: OrderDetails) => {
    setOrderHistory((prev) => [order, ...prev]);
    setCartItems([]);
    setIsCheckoutOpen(false);
    setActiveSuccessOrder(order);

    // Save order to Firebase Firestore
    saveOrderToFirestore(order).catch((err) => {
      console.warn('Could not sync order to Firestore:', err);
    });
  };

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartItemQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    cartItems.forEach((item) => {
      map[item.menuItemId] = (map[item.menuItemId] || 0) + item.quantity;
    });
    return map;
  }, [cartItems]);
  const billSummary = calculateBill(cartItems, appliedCoupon, orderType);

  const handleSwitchTab = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#0A0B0E] text-[#E5E7EB] font-sans flex flex-col selection:bg-[#C29B6B] selection:text-black pb-16 sm:pb-20 print:pb-0 print:min-h-0 print:bg-white">
        {/* Fly-to-Cart parabolic food trajectory layer */}
        <FlyToCartOverlay items={flyingItems} onFlightComplete={handleFlightComplete} />

        {/* Animated Toast Notification (positioned above bottom nav) */}
        <AnimatePresence>
          {toastState && (
            <motion.div
              key={toastState.id}
              initial={{ opacity: 0, y: 20, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="fixed bottom-18 sm:bottom-22 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-3.5 py-2 rounded-2xl bg-[#0E1015]/95 backdrop-blur-xl text-[#E5E7EB] border border-[#C29B6B]/30 shadow-[0_14px_35px_rgba(0,0,0,0.7)] flex items-center gap-2.5 text-xs font-medium"
            >
              {toastState.isCartToast ? (
                toastState.image?.trim() ? (
                  <img
                    src={toastState.image.trim()}
                    alt=""
                    className="w-6 h-6 rounded-full object-cover border border-[#C29B6B]/50 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[#C29B6B]/20 text-[#C29B6B] flex items-center justify-center shrink-0">
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                  </div>
                )
              ) : (
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
              <span className="truncate">{toastState.message}</span>
              {(toastState.isCartToast || toastState.message.toLowerCase().includes('coupon')) && (
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="ml-1 text-[#C29B6B] hover:text-[#DFBA8C] font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  View Cart →
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Navbar */}
        <Navbar
          activeTab={activeTab}
          onSelectTab={handleSwitchTab}
          onOpenBookTable={() => setIsBookTableOpen(true)}
          onOpenOrders={() => setIsOrdersOpen(true)}
          ordersCount={orderHistory.length}
          onOpenAdminLogin={() => {
            if (isUserAdmin(currentUser)) {
              setIsAdminPanelOpen(true);
            } else {
              setIsAdminLoginOpen(true);
            }
          }}
          isAdminLoggedIn={isUserAdmin(currentUser)}
        />

        {/* Main Page Layout Based on Selected Tab */}
        <main className="flex-1">
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div
                key="tab-home"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
              >
                <Hero
                  onExploreMenu={() => {
                    const el = document.getElementById('menu-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  onOpenBookTable={() => setIsBookTableOpen(true)}
                  onGoToContact={() => handleSwitchTab('contact')}
                />

                <MenuSection
                  onSelectItem={(item) => setCustomizingItem(item)}
                  onQuickAdd={handleQuickAdd}
                  cartItemQuantities={cartItemQuantities}
                />

                <CafeExperience />
              </motion.div>
            )}

            {activeTab === 'offers' && (
              <motion.div
                key="tab-offers"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                <OffersPage
                  onApplyCoupon={(code) => {
                    setAppliedCoupon(code);
                    showToast(`Coupon "${code}" applied to tray!`);
                  }}
                  onExploreMenu={() => {
                    handleSwitchTab('home');
                    setTimeout(() => {
                      const el = document.getElementById('menu-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }, 60);
                  }}
                  onOpenCart={() => setIsCartOpen(true)}
                />
              </motion.div>
            )}

            {activeTab === 'contact' && (
              <motion.div
                key="tab-contact"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                <ContactPage
                  onOpenBookTable={() => setIsBookTableOpen(true)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Footer */}
        <Footer
          onOpenBookTable={() => setIsBookTableOpen(true)}
          onSelectTab={handleSwitchTab}
          onOpenOrders={() => setIsOrdersOpen(true)}
          ordersCount={orderHistory.length}
        />

        {/* Bottom Navigation Bar with Home, Offer's, Cart, Contact */}
        <BottomNav
          activeTab={activeTab}
          onSelectTab={handleSwitchTab}
          cartCount={totalCartCount}
          cartBumpTrigger={cartBumpTrigger}
          onOpenCart={() => setIsCartOpen(true)}
        />

        {/* Item Customizer Modal */}
        <ItemCustomizerModal
          item={customizingItem}
          onClose={() => setCustomizingItem(null)}
          onAddToCart={handleAddToCart}
        />

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        orderType={orderType}
        onChangeOrderType={setOrderType}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onProceedToCheckout={handleProceedToCheckout}
        scannedTable={scannedTable}
      />

      {/* Express Payment & Checkout Modal */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        items={cartItems}
        orderType={orderType}
        appliedCoupon={appliedCoupon}
        onOrderSuccess={handleOrderSuccess}
        tables={cafeTables}
        scannedTable={scannedTable}
      />

      {/* Order Success & Tax Invoice Modal */}
      <OrderSuccessModal
        order={activeSuccessOrder}
        onClose={() => setActiveSuccessOrder(null)}
        onNewOrder={() => {
          setActiveSuccessOrder(null);
          handleSwitchTab('home');
          setTimeout(() => {
            const el = document.getElementById('menu-section');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }, 60);
        }}
      />

      {/* Table Booking Modal */}
      <TableBookingModal
        isOpen={isBookTableOpen}
        onClose={() => setIsBookTableOpen(false)}
      />

      {/* Order History Modal */}
      <OrderHistoryModal
        isOpen={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
        orders={orderHistory}
        onSelectOrder={(order) => setActiveSuccessOrder(order)}
        currentUser={currentUser}
        onSignInWithGoogle={async () => {
          try {
            await signInWithGoogle();
            showToast('Signed in with Google');
          } catch {
            showToast('Google sign-in cancelled or failed');
          }
        }}
        onSignOut={async () => {
          try {
            await logOutUser();
            showToast('Signed out successfully');
          } catch {
            // ignore
          }
        }}
      />

      {/* Admin Secret Login Modal (Triggered by 4 clicks on CAFE badge) */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={() => setIsAdminLoginOpen(false)}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setIsAdminLoginOpen(false);
          setIsAdminPanelOpen(true);
          showToast('Welcome to Admin Portal, Biki');
        }}
      />

      {/* Full Admin Management Panel */}
      <AdminPanelModal
        isOpen={isAdminPanelOpen}
        onClose={() => setIsAdminPanelOpen(false)}
        onLoggedOut={() => {
          setCurrentUser(null);
          setIsAdminPanelOpen(false);
          showToast('Logged out of Admin Portal. Re-login required.');
        }}
      />
      </div>
    </MotionConfig>
  );
}
