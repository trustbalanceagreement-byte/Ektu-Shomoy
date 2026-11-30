import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  RefreshCw,
  LogOut,
  ShoppingBag,
  Calendar,
  MessageSquare,
  TrendingUp,
  Clock,
  Phone,
  CheckCircle2,
  Trash2,
  ChefHat,
  MapPin,
  Tag,
  Plus,
  Image as ImageIcon,
  Check,
  Film,
  Camera,
  Loader2,
  Search,
  RotateCcw,
  Utensils,
  Package,
  Bike,
  FileText,
  Mail,
  UtensilsCrossed,
  Eye,
  EyeOff,
  QrCode,
  Download,
  Copy,
} from 'lucide-react';
import QRCode from 'qrcode';
import { OrderDetails, CafeOffer, MenuItem, CafeTable } from '../types';
import { MENU_ITEMS, MENU_CATEGORIES } from '../data/menuData';
import {
  DEFAULT_TABLE_IDS,
  formatTableLabel,
  mergeCafeTables,
  formatOrderTableDisplay,
} from '../data/tablesData';
import {
  ReservationData,
  InquiryData,
  subscribeToOrders,
  subscribeToReservations,
  subscribeToOffers,
  subscribeToMenuItems,
  subscribeToTables,
  fetchAllOrdersForAdmin,
  fetchAllReservationsForAdmin,
  fetchAllInquiriesForAdmin,
  fetchAllOffers,
  fetchAllMenuItems,
  fetchAllTables,
  saveOrderToFirestore,
  updateOrderStatus,
  deleteOrderDoc,
  updateReservationStatus,
  deleteReservationDoc,
  deleteInquiryDoc,
  saveOfferDoc,
  deleteOfferDoc,
  saveMenuItemDoc,
  deleteMenuItemDoc,
  saveTableDoc,
  deleteTableDoc,
  logOutAdmin,
  ADMIN_EMAIL,
  uploadOfferMediaFile,
  compressImageFile,
  saveVideoInFirestoreChunks,
  loadVideoFromFirestoreChunks,
  cacheVideoBlobUrl,
} from '../firebase';
import { formatPrice } from '../utils/cafeHelpers';
import { useCafeStatus } from '../context/CafeStatusContext';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoggedOut: () => void;
}

type AdminTab = 'orders' | 'menu' | 'tables' | 'reservations' | 'offers' | 'inquiries';
type OrderFilter = 'all' | 'pending' | 'completed';
type ReservationFilter = 'all' | 'confirmed' | 'cancelled';

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

function getTableOrderUrl(table: CafeTable): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://ektushomoy.cafe';
  const label = formatTableLabel(table);
  return `${origin}/?table=${encodeURIComponent(label)}&tableId=${encodeURIComponent(table.id)}`;
}

async function downloadTableQrCard(table: CafeTable): Promise<void> {
  const orderUrl = getTableOrderUrl(table);
  const qrDataUrl = await QRCode.toDataURL(orderUrl, {
    width: 440,
    margin: 2,
    color: {
      dark: '#0A0B0E',
      light: '#FFFFFF',
    },
  });

  const qrImg = new Image();
  qrImg.src = qrDataUrl;
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('QR image load failed'));
  });

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 820;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Card background
  ctx.fillStyle = '#0E1015';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle gold frame
  ctx.strokeStyle = '#C29B6B';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Cafe branding header
  ctx.fillStyle = '#C29B6B';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EKTU SHOMOY CAFE', canvas.width / 2, 86);

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '16px sans-serif';
  ctx.fillText('SCAN QR TO ORDER FROM YOUR TABLE', canvas.width / 2, 118);

  // White QR container
  const boxSize = 440;
  const boxX = (canvas.width - boxSize) / 2;
  const boxY = 152;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(boxX, boxY, boxSize, boxSize);
  ctx.drawImage(qrImg, boxX + 12, boxY + 12, boxSize - 24, boxSize - 24);

  // Table name & area
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(table.tableNumber, canvas.width / 2, 658);

  if (table.area) {
    ctx.fillStyle = '#C29B6B';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(table.area, canvas.width / 2, 698);
  }

  ctx.fillStyle = '#9CA3AF';
  ctx.font = '16px sans-serif';
  ctx.fillText('Instant Kitchen Dispatch · No App Needed', canvas.width / 2, 756);

  const link = document.createElement('a');
  const slug = table.tableNumber.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.download = `ektu-shomoy-${slug || 'table'}-qr.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const TableQrPreview: React.FC<{ table: CafeTable }> = ({ table }) => {
  const [qrSrc, setQrSrc] = useState<string>('');
  const orderUrl = getTableOrderUrl(table);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(orderUrl, {
      width: 240,
      margin: 1,
      color: {
        dark: '#0A0B0E',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrSrc(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [orderUrl]);

  if (!qrSrc) {
    return (
      <div className="w-36 h-36 rounded-xl bg-white flex items-center justify-center text-zinc-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#C29B6B]" />
      </div>
    );
  }

  return (
    <div className="p-2.5 rounded-xl bg-white shadow-md inline-flex items-center justify-center">
      <img
        src={qrSrc}
        alt={`QR code for ${table.tableNumber}`}
        className="w-32 h-32 object-contain"
      />
    </div>
  );
};

// Video Player for Admin Card list supporting direct URLs and chunked videos
const AdminCardVideoPlayer: React.FC<{ offer: CafeOffer }> = ({ offer }) => {
  const [videoSrc, setVideoSrc] = useState<string>(() => {
    const trimmed = offer.mediaUrl?.trim() || '';
    if (trimmed && !trimmed.startsWith('firestore-chunks://')) {
      return trimmed;
    }
    return '';
  });
  const [loading, setLoading] = useState<boolean>(!videoSrc && !!offer.videoChunksCount);

  useEffect(() => {
    if (videoSrc) return;
    if (offer.videoChunksCount) {
      let isMounted = true;
      loadVideoFromFirestoreChunks(offer.id, offer.videoChunksCount, offer.videoMimeType)
        .then((url) => {
          if (isMounted) {
            setVideoSrc(url);
            setLoading(false);
          }
        })
        .catch(() => {
          if (isMounted) setLoading(false);
        });
      return () => {
        isMounted = false;
      };
    }
  }, [offer.id, offer.videoChunksCount, offer.videoMimeType, videoSrc]);

  if (loading) {
    return (
      <div className="w-full h-28 flex items-center justify-center gap-2 bg-black text-zinc-400 text-xs font-mono">
        <Loader2 className="w-4 h-4 animate-spin text-[#C29B6B]" />
        <span>Loading video...</span>
      </div>
    );
  }

  if (!videoSrc.trim()) {
    return (
      <div className="w-full h-24 flex items-center justify-center bg-black text-zinc-400 text-xs font-mono">
        <span>Video Attached</span>
      </div>
    );
  }

  return (
    <video
      src={videoSrc.trim()}
      controls
      playsInline
      className="w-full max-h-36 object-contain bg-black"
    />
  );
};

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  onLoggedOut,
}) => {
  const { isOpen: isCafeOpenStatus, toggleCafeStatus, isLoading: isStatusLoading } = useCafeStatus();
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [reservationFilter, setReservationFilter] = useState<ReservationFilter>('all');
  const [reservationSearchQuery, setReservationSearchQuery] = useState('');

  const [orders, setOrders] = useState<OrderDetails[]>([]);
  const [reservations, setReservations] = useState<ReservationData[]>([]);
  const [inquiries, setInquiries] = useState<InquiryData[]>([]);
  const [offers, setOffers] = useState<CafeOffer[]>([]);
  const [remoteMenuItems, setRemoteMenuItems] = useState<MenuItem[]>([]);
  const [remoteTables, setRemoteTables] = useState<CafeTable[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Table Management State
  const [tableNumberInput, setTableNumberInput] = useState('');
  const [tableAreaInput, setTableAreaInput] = useState('');
  const [tableSeatsInput, setTableSeatsInput] = useState('4');
  const [isSavingTable, setIsSavingTable] = useState(false);

  // Menu Management State
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>('All');
  const [isMenuFormOpen, setIsMenuFormOpen] = useState(false);
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);
  const [isSavingMenuItem, setIsSavingMenuItem] = useState(false);
  const [menuPendingFile, setMenuPendingFile] = useState<File | null>(null);
  const [menuCustomCategory, setMenuCustomCategory] = useState('');
  const [useCustomCategory, setUseCustomCategory] = useState(false);
  const [menuForm, setMenuForm] = useState<{
    name: string;
    category: string;
    price: string;
    description: string;
    image: string;
    isVeg: boolean;
    isChefSpecial: boolean;
    isBestseller: boolean;
    isAvailable: boolean;
    preparationTime: string;
    calories: string;
  }>({
    name: '',
    category: 'Artisan Coffee',
    price: '',
    description: '',
    image: '',
    isVeg: true,
    isChefSpecial: false,
    isBestseller: false,
    isAvailable: true,
    preparationTime: '8-10 mins',
    calories: '',
  });

  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [confirmClearCompleted, setConfirmClearCompleted] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Offer Creation & Edit State
  const [isOfferFormOpen, setIsOfferFormOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [offerForm, setOfferForm] = useState<{
    title: string;
    description: string;
    code: string;
    discountBadge: string;
    mediaType: 'none' | 'video' | 'image';
    mediaUrl: string;
    validUntil: string;
    minOrder: string;
    isActive: boolean;
  }>({
    title: '',
    description: '',
    code: '',
    discountBadge: 'SPECIAL DEAL',
    mediaType: 'none',
    mediaUrl: '',
    validUntil: '',
    minOrder: '',
    isActive: true,
  });

  // Direct Gallery File Upload State
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string>('');
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [isPublishingOffer, setIsPublishingOffer] = useState<boolean>(false);
  const [publishStatusText, setPublishStatusText] = useState<string>('');

  // Load real-time orders, reservations, offers, inquiries, and menu items
  useEffect(() => {
    if (!isOpen) return;

    setIsLoading(true);
    Promise.all([
      fetchAllOrdersForAdmin()
        .then((res) => setOrders(res || []))
        .catch((e) => {
          console.warn('Orders fetch note:', e);
          return [];
        }),
      fetchAllReservationsForAdmin()
        .then((res) => setReservations(res || []))
        .catch((e) => {
          console.warn('Reservations fetch note:', e);
          return [];
        }),
      fetchAllInquiriesForAdmin()
        .then((res) => setInquiries(res || []))
        .catch((e) => {
          console.warn('Inquiries fetch note:', e);
          return [];
        }),
      fetchAllOffers()
        .then((res) => setOffers(res || []))
        .catch((e) => {
          console.warn('Offers fetch note:', e);
          return [];
        }),
      fetchAllMenuItems()
        .then((res) => setRemoteMenuItems(res || []))
        .catch((e) => {
          console.warn('Menu items fetch note:', e);
          return [];
        }),
      fetchAllTables()
        .then((res) => setRemoteTables(res || []))
        .catch((e) => {
          console.warn('Tables fetch note:', e);
          return [];
        }),
    ])
      .catch((err) => console.warn('Admin initial fetch note:', err))
      .finally(() => setIsLoading(false));

    const unsubOrders = subscribeToOrders((updatedOrders) => {
      setOrders(updatedOrders);
    });

    const unsubReservations = subscribeToReservations((updatedReservations) => {
      setReservations(updatedReservations);
    });

    const unsubOffers = subscribeToOffers((updatedOffers) => {
      setOffers(updatedOffers || []);
    });

    const unsubMenu = subscribeToMenuItems((updatedMenu) => {
      setRemoteMenuItems(updatedMenu || []);
    });

    const unsubTables = subscribeToTables((updatedTables) => {
      setRemoteTables(updatedTables || []);
    });

    return () => {
      unsubOrders();
      unsubReservations();
      unsubOffers();
      unsubMenu();
      unsubTables();
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const triggerToast = (message: string, options?: { undoLabel?: string; onUndo?: () => void }) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({
      message,
      undoLabel: options?.undoLabel,
      onUndo: options?.onUndo,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, options?.onUndo ? 5000 : 3000);
  };

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const [ord, res, inq, off, menu, tbls] = await Promise.all([
        fetchAllOrdersForAdmin(),
        fetchAllReservationsForAdmin(),
        fetchAllInquiriesForAdmin(),
        fetchAllOffers(),
        fetchAllMenuItems(),
        fetchAllTables(),
      ]);
      setOrders(ord || []);
      setReservations(res || []);
      setInquiries(inq || []);
      setOffers(off || []);
      setRemoteMenuItems(menu || []);
      setRemoteTables(tbls || []);
      triggerToast('Data synced with Cloud Firestore');
    } catch {
      triggerToast('Could not refresh data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logOutAdmin();
    onLoggedOut();
  };

  const getOrderDocKey = (order: OrderDetails) =>
    order.docId || order.orderId.replace(/[^a-zA-Z0-9_-]/g, '_');

  const handleStatusChange = async (order: OrderDetails, newStatus: OrderDetails['orderStatus']) => {
    const docKey = getOrderDocKey(order);
    const previousStatus = order.orderStatus;
    setOrders((prev) =>
      prev.map((o) => (o.orderId === order.orderId ? { ...o, orderStatus: newStatus } : o))
    );
    try {
      await updateOrderStatus(docKey, newStatus);
      const label =
        newStatus === 'received'
          ? 'New'
          : newStatus === 'preparing'
          ? 'Preparing'
          : newStatus === 'ready'
          ? 'Ready'
          : 'Completed';
      triggerToast(`Order #${order.orderId} marked as ${label}`);
    } catch {
      setOrders((prev) =>
        prev.map((o) => (o.orderId === order.orderId ? { ...o, orderStatus: previousStatus } : o))
      );
      triggerToast('Failed to update order status');
    }
  };

  const handleDeleteOrder = async (order: OrderDetails) => {
    const docKey = getOrderDocKey(order);
    const snapshot = { ...order };
    setDeletingOrderId(order.orderId);
    setOrders((prev) => prev.filter((o) => o.orderId !== order.orderId));

    try {
      await deleteOrderDoc(docKey);
      if (docKey !== order.orderId) {
        await deleteOrderDoc(order.orderId).catch(() => {});
      }
      triggerToast(`Order #${order.orderId} deleted`, {
        undoLabel: 'Undo',
        onUndo: async () => {
          setToast(null);
          try {
            await saveOrderToFirestore(snapshot);
            setOrders((prev) => [snapshot, ...prev]);
            triggerToast(`Order #${snapshot.orderId} restored`);
          } catch {
            triggerToast('Could not restore order');
          }
        },
      });
    } catch (err) {
      console.error('Delete order error:', err);
      setOrders((prev) => [snapshot, ...prev]);
      triggerToast('Failed to delete order');
    } finally {
      setDeletingOrderId(null);
    }
  };

  const handleClearCompletedOrders = async () => {
    const completed = orders.filter((o) => o.orderStatus === 'completed');
    if (completed.length === 0) return;

    setConfirmClearCompleted(false);
    const previous = orders;
    setOrders((prev) => prev.filter((o) => o.orderStatus !== 'completed'));

    try {
      await Promise.all(
        completed.map(async (order) => {
          const docKey = getOrderDocKey(order);
          await deleteOrderDoc(docKey);
          if (docKey !== order.orderId) {
            await deleteOrderDoc(order.orderId).catch(() => {});
          }
        })
      );
      triggerToast(`Cleared ${completed.length} completed order${completed.length > 1 ? 's' : ''}`);
    } catch {
      setOrders(previous);
      triggerToast('Failed to clear some completed orders');
    }
  };

  const handleReservationStatus = async (res: ReservationData, status: 'confirmed' | 'cancelled') => {
    const docKey = res.docId || res.bookingId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const prevStatus = res.status;
    setReservations((prev) =>
      prev.map((r) => (r.bookingId === res.bookingId ? { ...r, status } : r))
    );
    try {
      await updateReservationStatus(docKey, status);
      triggerToast(`Booking #${res.bookingId} marked as ${status === 'confirmed' ? 'Confirmed' : 'Cancelled'}`);
    } catch {
      setReservations((prev) =>
        prev.map((r) => (r.bookingId === res.bookingId ? { ...r, status: prevStatus } : r))
      );
      triggerToast('Failed to update booking status');
    }
  };

  const handleDeleteReservation = async (res: ReservationData) => {
    const docKey = res.docId || res.bookingId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const previous = reservations;
    setReservations((prev) => prev.filter((r) => r.bookingId !== res.bookingId));
    try {
      await deleteReservationDoc(docKey);
      if (docKey !== res.bookingId) {
        await deleteReservationDoc(res.bookingId).catch(() => {});
      }
      triggerToast(`Booking #${res.bookingId} deleted`);
    } catch {
      setReservations(previous);
      triggerToast('Failed to delete booking');
    }
  };

  const handleDeleteInquiry = async (inquiryId: string) => {
    const previous = inquiries;
    setInquiries((prev) => prev.filter((i) => i.id !== inquiryId));
    try {
      await deleteInquiryDoc(inquiryId);
      triggerToast('Message deleted');
    } catch {
      setInquiries(previous);
      triggerToast('Failed to delete message');
    }
  };

  // --- Offers Management Handlers ---
  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const sizeInMb = (file.size / (1024 * 1024)).toFixed(1);
    setSelectedFileName(`${file.name} (${sizeInMb} MB)`);
    setPendingPhotoFile(file);
    setPendingVideoFile(null);

    const localUrl = URL.createObjectURL(file);
    setMediaPreviewUrl(localUrl);

    try {
      const base64Data = await compressImageFile(file, 1200, 0.85);
      setOfferForm((prev) => ({
        ...prev,
        mediaType: 'image',
        mediaUrl: base64Data,
      }));
    } catch {
      setOfferForm((prev) => ({
        ...prev,
        mediaType: 'image',
        mediaUrl: localUrl,
      }));
    }
    triggerToast('Photo attached. Click Publish to save.');
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const sizeInMb = (file.size / (1024 * 1024)).toFixed(1);
    setPendingVideoFile(file);
    setPendingPhotoFile(null);
    setSelectedFileName(`${file.name} (${sizeInMb} MB)`);

    const localUrl = URL.createObjectURL(file);
    setMediaPreviewUrl(localUrl);
    setOfferForm((prev) => ({
      ...prev,
      mediaType: 'video',
      mediaUrl: localUrl,
    }));
    triggerToast('Video attached. Click Publish to save.');
  };

  const handleRemoveMedia = () => {
    setSelectedFileName('');
    setMediaPreviewUrl('');
    setPendingVideoFile(null);
    setPendingPhotoFile(null);
    setOfferForm((prev) => ({
      ...prev,
      mediaType: 'none',
      mediaUrl: '',
    }));
  };

  const handleOpenNewOfferForm = () => {
    setEditingOfferId(null);
    setSelectedFileName('');
    setMediaPreviewUrl('');
    setPendingVideoFile(null);
    setPendingPhotoFile(null);
    setIsPublishingOffer(false);
    setPublishStatusText('');
    setOfferForm({
      title: '',
      description: '',
      code: '',
      discountBadge: '20% OFF',
      mediaType: 'none',
      mediaUrl: '',
      validUntil: '',
      minOrder: '',
      isActive: true,
    });
    setIsOfferFormOpen(true);
  };

  const handleEditOffer = (offer: CafeOffer) => {
    setEditingOfferId(offer.id);
    setSelectedFileName(offer.mediaUrl ? 'Attached Media' : '');
    setMediaPreviewUrl(offer.mediaUrl || '');
    setPendingVideoFile(null);
    setPendingPhotoFile(null);
    setIsPublishingOffer(false);
    setPublishStatusText('');
    setOfferForm({
      title: offer.title,
      description: offer.description,
      code: offer.code || '',
      discountBadge: offer.discountBadge || '',
      mediaType: offer.mediaType || 'none',
      mediaUrl: offer.mediaUrl || '',
      validUntil: offer.validUntil || '',
      minOrder: offer.minOrder || '',
      isActive: offer.isActive,
    });
    setIsOfferFormOpen(true);
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerForm.title.trim() || !offerForm.description.trim()) {
      triggerToast('Please fill in title and description');
      return;
    }

    setIsPublishingOffer(true);
    setPublishStatusText('Publishing...');

    const offerId = editingOfferId || `offer-${Date.now()}`;
    const newOffer: CafeOffer = {
      id: offerId,
      title: offerForm.title.trim(),
      description: offerForm.description.trim(),
      mediaType: offerForm.mediaType,
      isActive: offerForm.isActive,
      createdAt: new Date().toISOString(),
    };

    if (offerForm.code.trim()) newOffer.code = offerForm.code.trim().toUpperCase();
    if (offerForm.discountBadge.trim()) newOffer.discountBadge = offerForm.discountBadge.trim();
    if (offerForm.validUntil.trim()) newOffer.validUntil = offerForm.validUntil.trim();
    if (offerForm.minOrder.trim()) newOffer.minOrder = offerForm.minOrder.trim();

    try {
      if (offerForm.mediaType === 'video' && pendingVideoFile) {
        setPublishStatusText('Uploading video...');

        let cloudUrl: string | null = null;
        try {
          cloudUrl = await uploadOfferMediaFile(pendingVideoFile, 'videos');
          newOffer.mediaUrl = cloudUrl;
        } catch (storageErr) {
          console.warn('Storage upload fallback to Firestore chunks:', storageErr);
        }

        if (!cloudUrl) {
          setPublishStatusText('Saving video to database...');
          const chunkRes = await saveVideoInFirestoreChunks(offerId, pendingVideoFile);
          newOffer.videoChunksCount = chunkRes.chunksCount;
          newOffer.videoMimeType = chunkRes.mimeType;
          newOffer.videoFileName = chunkRes.fileName;
          newOffer.videoSizeMb = chunkRes.sizeMb;
          newOffer.mediaUrl = `firestore-chunks://${offerId}`;
        }

        if (mediaPreviewUrl) {
          cacheVideoBlobUrl(offerId, mediaPreviewUrl);
        }
      } else if (offerForm.mediaType === 'image' && pendingPhotoFile) {
        setPublishStatusText('Saving photo...');
        try {
          const cloudUrl = await uploadOfferMediaFile(pendingPhotoFile, 'photos');
          newOffer.mediaUrl = cloudUrl;
        } catch {
          if (offerForm.mediaUrl) {
            newOffer.mediaUrl = offerForm.mediaUrl;
          }
        }
      } else if (offerForm.mediaUrl.trim()) {
        newOffer.mediaUrl = offerForm.mediaUrl.trim();
      }

      await saveOfferDoc(newOffer);
      setIsOfferFormOpen(false);
      setEditingOfferId(null);
      setPendingVideoFile(null);
      setPendingPhotoFile(null);
      triggerToast(editingOfferId ? 'Offer updated' : 'Offer published live');
    } catch (err: any) {
      console.error('Save offer error:', err);
      triggerToast(err.message || 'Failed to save offer');
    } finally {
      setIsPublishingOffer(false);
      setPublishStatusText('');
    }
  };

  const handleToggleOfferActive = async (offer: CafeOffer) => {
    const updated = { ...offer, isActive: !offer.isActive };
    try {
      await saveOfferDoc(updated);
      triggerToast(
        updated.isActive
          ? `"${offer.title}" is now live`
          : `"${offer.title}" is now hidden`
      );
    } catch {
      triggerToast('Failed to update offer visibility');
    }
  };

  const handleDeleteOffer = async (offerId: string) => {
    const previous = offers;
    setOffers((prev) => prev.filter((o) => o.id !== offerId));
    try {
      await deleteOfferDoc(offerId);
      triggerToast('Offer deleted');
    } catch {
      setOffers(previous);
      triggerToast('Failed to delete offer');
    }
  };

  // --- Menu Management Handlers ---
  const baseMenuIds = new Set(MENU_ITEMS.map((i) => i.id));
  const remoteMenuMap = new Map<string, MenuItem>();
  remoteMenuItems.forEach((item) => remoteMenuMap.set(item.id, item));

  const customMenuItems = remoteMenuItems.filter((i) => !baseMenuIds.has(i.id));
  const defaultMergedMenuItems = MENU_ITEMS.map((item) => {
    const override = remoteMenuMap.get(item.id);
    return override ? { ...item, ...override } : item;
  });
  const combinedMenuItems: MenuItem[] = [...customMenuItems, ...defaultMergedMenuItems];

  const availableCategories = Array.from(
    new Set([
      ...MENU_CATEGORIES.filter((c) => c !== 'All Items'),
      ...combinedMenuItems.map((i) => i.category).filter(Boolean),
    ])
  );

  const filteredAdminMenuItems = combinedMenuItems.filter((item) => {
    if (menuCategoryFilter === 'Custom Added' && !item.isCustom && baseMenuIds.has(item.id)) {
      return false;
    }
    if (
      menuCategoryFilter !== 'All' &&
      menuCategoryFilter !== 'Custom Added' &&
      item.category !== menuCategoryFilter
    ) {
      return false;
    }
    if (menuSearchQuery.trim()) {
      const q = menuSearchQuery.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleOpenNewMenuForm = () => {
    setEditingMenuItemId(null);
    setMenuPendingFile(null);
    setUseCustomCategory(false);
    setMenuCustomCategory('');
    setMenuForm({
      name: '',
      category: availableCategories[0] || 'Artisan Coffee',
      price: '',
      description: '',
      image: '',
      isVeg: true,
      isChefSpecial: false,
      isBestseller: false,
      isAvailable: true,
      preparationTime: '8-10 mins',
      calories: '',
    });
    setIsMenuFormOpen(true);
  };

  const handleEditMenuItem = (item: MenuItem) => {
    setEditingMenuItemId(item.id);
    setMenuPendingFile(null);
    setUseCustomCategory(false);
    setMenuCustomCategory('');
    setMenuForm({
      name: item.name,
      category: item.category,
      price: String(item.price),
      description: item.description,
      image: item.image || '',
      isVeg: item.isVeg,
      isChefSpecial: Boolean(item.isChefSpecial),
      isBestseller: Boolean(item.isBestseller),
      isAvailable: item.isAvailable !== false,
      preparationTime: item.preparationTime || '10 mins',
      calories: item.calories ? String(item.calories) : '',
    });
    setIsMenuFormOpen(true);
  };

  const handleMenuPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMenuPendingFile(file);
    try {
      const compressed = await compressImageFile(file, 800, 0.78);
      setMenuForm((prev) => ({ ...prev, image: compressed }));
      triggerToast('Photo attached');
    } catch {
      const url = URL.createObjectURL(file);
      setMenuForm((prev) => ({ ...prev, image: url }));
    }
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalCategory = useCustomCategory
      ? menuCustomCategory.trim()
      : menuForm.category.trim();

    if (!menuForm.name.trim() || !finalCategory || !menuForm.price) {
      triggerToast('Please enter item name, category, and price');
      return;
    }

    const numericPrice = Number(menuForm.price);
    if (isNaN(numericPrice) || numericPrice < 0) {
      triggerToast('Please enter a valid price');
      return;
    }

    setIsSavingMenuItem(true);
    const itemId = editingMenuItemId || `menu_${Date.now()}`;
    let finalImage = menuForm.image.trim();

    try {
      if (menuPendingFile) {
        try {
          finalImage = await uploadOfferMediaFile(menuPendingFile, 'photos');
        } catch {
          // Keep compressed base64 data URI fallback if storage upload times out
        }
      }

      const existingDefault = MENU_ITEMS.find((i) => i.id === itemId);
      const itemPayload: MenuItem = {
        ...(existingDefault || {}),
        id: itemId,
        name: menuForm.name.trim(),
        category: finalCategory,
        price: Math.round(numericPrice),
        description:
          menuForm.description.trim() ||
          `Freshly prepared ${menuForm.name.trim()} crafted at Ektu Shomoy Cafe.`,
        image: finalImage,
        isVeg: menuForm.isVeg,
        isChefSpecial: menuForm.isChefSpecial,
        isBestseller: menuForm.isBestseller,
        isAvailable: menuForm.isAvailable,
        isCustom: !baseMenuIds.has(itemId),
        preparationTime: menuForm.preparationTime.trim() || '10 mins',
        createdAt: new Date().toISOString(),
      };

      if (menuForm.calories.trim() && !isNaN(Number(menuForm.calories))) {
        itemPayload.calories = Number(menuForm.calories);
      }

      await saveMenuItemDoc(itemPayload);
      setRemoteMenuItems((prev) => {
        const exists = prev.some((i) => i.id === itemId);
        return exists
          ? prev.map((i) => (i.id === itemId ? itemPayload : i))
          : [itemPayload, ...prev];
      });
      setIsMenuFormOpen(false);
      setEditingMenuItemId(null);
      setMenuPendingFile(null);
      triggerToast(
        editingMenuItemId
          ? `"${itemPayload.name}" updated on menu`
          : `"${itemPayload.name}" added to live menu`
      );
    } catch (err: any) {
      console.error('Save menu item error:', err);
      triggerToast(err?.message || 'Failed to save menu item');
    } finally {
      setIsSavingMenuItem(false);
    }
  };

  const handleToggleMenuAvailability = async (item: MenuItem) => {
    const nextAvailable = item.isAvailable === false;
    const updated: MenuItem = {
      ...item,
      isAvailable: nextAvailable,
      isCustom: !baseMenuIds.has(item.id),
      createdAt: item.createdAt || new Date().toISOString(),
    };
    try {
      await saveMenuItemDoc(updated);
      setRemoteMenuItems((prev) => {
        const exists = prev.some((i) => i.id === item.id);
        return exists
          ? prev.map((i) => (i.id === item.id ? updated : i))
          : [updated, ...prev];
      });
      triggerToast(
        nextAvailable
          ? `"${item.name}" is now visible on menu`
          : `"${item.name}" hidden from customer menu`
      );
    } catch {
      triggerToast('Failed to update item availability');
    }
  };

  const handleDeleteMenuItem = async (item: MenuItem) => {
    const isBuiltIn = baseMenuIds.has(item.id);
    if (isBuiltIn) {
      // Hide built-in item cleanly from customer menu
      const hiddenCopy: MenuItem = {
        ...item,
        isAvailable: false,
        createdAt: new Date().toISOString(),
      };
      try {
        await saveMenuItemDoc(hiddenCopy);
        setRemoteMenuItems((prev) => {
          const exists = prev.some((i) => i.id === item.id);
          return exists
            ? prev.map((i) => (i.id === item.id ? hiddenCopy : i))
            : [hiddenCopy, ...prev];
        });
        triggerToast(`"${item.name}" hidden from menu`, {
          undoLabel: 'Undo',
          onUndo: async () => {
            await saveMenuItemDoc({ ...hiddenCopy, isAvailable: true });
            triggerToast(`"${item.name}" restored`);
          },
        });
      } catch {
        triggerToast('Failed to remove item from menu');
      }
      return;
    }

    const previous = remoteMenuItems;
    setRemoteMenuItems((prev) => prev.filter((i) => i.id !== item.id));
    try {
      await deleteMenuItemDoc(item.id);
      triggerToast(`"${item.name}" deleted`, {
        undoLabel: 'Undo',
        onUndo: async () => {
          await saveMenuItemDoc(item);
          setRemoteMenuItems((prev) =>
            prev.some((i) => i.id === item.id)
              ? prev.map((i) => (i.id === item.id ? item : i))
              : [item, ...prev]
          );
          triggerToast(`"${item.name}" restored`);
        },
      });
    } catch {
      setRemoteMenuItems(previous);
      triggerToast('Failed to delete menu item');
    }
  };

  // --- Tables & QR Code Management Handlers ---
  const activeTables = React.useMemo(() => mergeCafeTables(remoteTables), [remoteTables]);

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = tableNumberInput.trim();
    if (!num) {
      triggerToast('Please enter a table name or number (e.g. Table 6)');
      return;
    }

    setIsSavingTable(true);
    const newTable: CafeTable = {
      id: `table_${Date.now()}`,
      tableNumber: num,
      area: tableAreaInput.trim(),
      seats: Math.max(1, Math.min(50, Number(tableSeatsInput) || 4)),
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    try {
      await saveTableDoc(newTable);
      setRemoteTables((prev) =>
        prev.some((t) => t.id === newTable.id)
          ? prev.map((t) => (t.id === newTable.id ? newTable : t))
          : [newTable, ...prev]
      );
      setTableNumberInput('');
      setTableAreaInput('');
      setTableSeatsInput('4');
      triggerToast(`"${formatTableLabel(newTable)}" added with QR code`);
    } catch (err: any) {
      console.error('Add table error:', err);
      triggerToast(err?.message || 'Failed to add table');
    } finally {
      setIsSavingTable(false);
    }
  };

  const handleDeleteTable = async (table: CafeTable) => {
    const isBuiltIn = DEFAULT_TABLE_IDS.has(table.id);
    if (isBuiltIn) {
      const deactivated: CafeTable = { ...table, isActive: false };
      const previous = remoteTables;
      setRemoteTables((prev) => {
        const exists = prev.some((t) => t.id === table.id);
        return exists
          ? prev.map((t) => (t.id === table.id ? deactivated : t))
          : [deactivated, ...prev];
      });
      try {
        await saveTableDoc(deactivated);
        triggerToast(`"${formatTableLabel(table)}" deleted`, {
          undoLabel: 'Undo',
          onUndo: async () => {
            await saveTableDoc({ ...table, isActive: true });
            triggerToast(`"${formatTableLabel(table)}" restored`);
          },
        });
      } catch {
        setRemoteTables(previous);
        triggerToast('Failed to delete table');
      }
      return;
    }

    const previous = remoteTables;
    setRemoteTables((prev) => prev.filter((t) => t.id !== table.id));
    try {
      await deleteTableDoc(table.id);
      triggerToast(`"${formatTableLabel(table)}" deleted`, {
        undoLabel: 'Undo',
        onUndo: async () => {
          await saveTableDoc(table);
          setRemoteTables((prev) =>
            prev.some((t) => t.id === table.id)
              ? prev.map((t) => (t.id === table.id ? table : t))
              : [table, ...prev]
          );
          triggerToast(`"${formatTableLabel(table)}" restored`);
        },
      });
    } catch {
      setRemoteTables(previous);
      triggerToast('Failed to delete table');
    }
  };

  const handleDownloadQr = async (table: CafeTable) => {
    try {
      await downloadTableQrCard(table);
      triggerToast(`Downloaded QR for ${table.tableNumber}`);
    } catch {
      triggerToast('Could not generate QR download');
    }
  };

  const handleCopyTableLink = async (table: CafeTable) => {
    try {
      await navigator.clipboard.writeText(getTableOrderUrl(table));
      triggerToast(`Copied order link for ${table.tableNumber}`);
    } catch {
      triggerToast('Could not copy link');
    }
  };

  if (!isOpen) return null;

  const formatOrderTimestamp = (createdAt: string | undefined) => {
    if (!createdAt) return 'Just now';
    const trimmed = createdAt.trim();
    if (/^\d{1,2}:\d{2}(\s*(AM|PM|am|pm))?$/.test(trimmed)) {
      return trimmed;
    }
    const d = new Date(trimmed);
    if (isNaN(d.getTime())) {
      return trimmed;
    }
    return `${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
  };

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === 'pending' && o.orderStatus === 'completed') return false;
    if (orderFilter === 'completed' && o.orderStatus !== 'completed') return false;
    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.toLowerCase();
      const matchId = (o.orderId || '').toLowerCase().includes(q);
      const matchName = (o.customerName || '').toLowerCase().includes(q);
      const matchPhone = (o.customerPhone || '').toLowerCase().includes(q);
      const matchTable = (o.tableNumber || '').toLowerCase().includes(q);
      const matchItems = (o.items || []).some((item) => item.name.toLowerCase().includes(q));
      return matchId || matchName || matchPhone || matchTable || matchItems;
    }
    return true;
  });

  const filteredReservations = reservations.filter((r) => {
    if (reservationFilter !== 'all' && r.status !== reservationFilter) return false;
    if (reservationSearchQuery.trim()) {
      const q = reservationSearchQuery.toLowerCase();
      return (
        (r.name || '').toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.bookingId || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const orderCounts: Record<OrderFilter, number> = {
    all: orders.length,
    pending: orders.filter((o) => o.orderStatus !== 'completed').length,
    completed: orders.filter((o) => o.orderStatus === 'completed').length,
  };

  const totalRevenue = orders
    .filter((o) => o.paymentStatus === 'paid' || o.orderStatus === 'completed')
    .reduce((acc, curr) => acc + (curr.total || 0), 0);

  const activeOrdersCount = orderCounts.pending;
  const activeOffersCount = offers.filter((o) => o.isActive).length;

  const getOrderTypeIcon = (type: OrderDetails['orderType']) => {
    if (type === 'dine-in') return <Utensils className="w-3.5 h-3.5 text-[#C29B6B]" />;
    if (type === 'takeaway') return <Package className="w-3.5 h-3.5 text-[#C29B6B]" />;
    return <Bike className="w-3.5 h-3.5 text-[#C29B6B]" />;
  };

  const getOrderStatusDisplay = (status: OrderDetails['orderStatus']) => {
    switch (status) {
      case 'received':
        return { label: 'New', classes: 'text-amber-300 bg-amber-500/10 border-amber-500/25' };
      case 'preparing':
        return { label: 'Preparing', classes: 'text-sky-300 bg-sky-500/10 border-sky-500/25' };
      case 'ready':
        return { label: 'Ready', classes: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25' };
      case 'completed':
      default:
        return { label: 'Completed', classes: 'text-zinc-400 bg-zinc-800/80 border-zinc-700/80' };
    }
  };

  return (
    <div
      id="admin-panel-fullpage"
      className="fixed inset-0 z-50 w-full h-full min-h-screen flex flex-col bg-[#0A0B0E] text-zinc-200 overflow-hidden"
    >
      {/* Top Gold Accent Bar */}
      <div className="h-1 w-full bg-gradient-to-r from-amber-600 via-[#C29B6B] to-amber-400 shrink-0" />

      {/* Header Bar */}
      <div className="px-4 sm:px-6 py-3 bg-[#0E1015] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#C29B6B] flex items-center justify-center text-black shrink-0">
            <ChefHat className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-sm sm:text-base font-semibold text-white tracking-tight truncate">
                Cafe Admin
              </h2>
              <button
                id="admin-cafe-status-toggle-btn"
                type="button"
                onClick={() => toggleCafeStatus()}
                disabled={isStatusLoading}
                title={
                  isCafeOpenStatus
                    ? 'Storefront is Open — click to mark Closed'
                    : 'Storefront is Closed — click to mark Open'
                }
                className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border cursor-pointer select-none whitespace-nowrap shrink-0 ${
                  isCafeOpenStatus
                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/35 hover:bg-emerald-900/60'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                }`}
              >
                <span
                  className={`w-6 h-3.5 rounded-full p-0.5 transition-colors flex items-center ${
                    isCafeOpenStatus ? 'bg-emerald-500 justify-end' : 'bg-zinc-600 justify-start'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-white" />
                </span>
                <span>{isCafeOpenStatus ? 'Cafe Open' : 'Cafe Closed'}</span>
              </button>
            </div>
            <p className="text-xs text-zinc-400 truncate hidden sm:block">{ADMIN_EMAIL}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="h-9 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            title="Refresh data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#C29B6B]' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="h-9 px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors shrink-0"
            title="Close admin panel"
            aria-label="Close admin panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Compact KPI Summary Strip (Non-duplicated, clean tabular numbers) */}
      <div className="px-4 sm:px-6 py-3 bg-[#0C0D12] border-b border-white/5 grid grid-cols-2 lg:grid-cols-4 gap-3 shrink-0">
        <div className="px-3.5 py-2.5 rounded-xl bg-[#12141B] border border-white/8 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-zinc-400 block">Total Revenue</span>
            <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-white">
              {formatPrice(totalRevenue)}
            </span>
          </div>
          <TrendingUp className="w-4 h-4 text-[#C29B6B] shrink-0" />
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-[#12141B] border border-white/8 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-zinc-400 block">Pending Orders</span>
            <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-amber-300">
              {activeOrdersCount}
              <span className="text-xs font-normal text-zinc-500 ml-1.5">/ {orders.length} total</span>
            </span>
          </div>
          <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-[#12141B] border border-white/8 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-zinc-400 block">Table Bookings</span>
            <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-white">
              {reservations.length}
            </span>
          </div>
          <Calendar className="w-4 h-4 text-sky-400 shrink-0" />
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-[#12141B] border border-white/8 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-zinc-400 block">Live Offers</span>
            <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-emerald-300">
              {activeOffersCount}
              <span className="text-xs font-normal text-zinc-500 ml-1.5">/ {offers.length} total</span>
            </span>
          </div>
          <Tag className="w-4 h-4 text-emerald-400 shrink-0" />
        </div>
      </div>

      {/* Single Primary Navigation Tab Bar */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#0E1015] border-b border-white/10 flex items-center gap-2 overflow-x-auto scrollbar-none shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'orders'
              ? 'bg-[#C29B6B] text-black font-semibold'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>Orders</span>
          <span className="font-mono tabular-nums text-xs opacity-80">({orders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('menu')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'menu'
              ? 'bg-[#C29B6B] text-black font-semibold'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <UtensilsCrossed className="w-4 h-4 shrink-0" />
          <span>Menu</span>
          <span className="font-mono tabular-nums text-xs opacity-80">({combinedMenuItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tables')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'tables'
              ? 'bg-[#C29B6B] text-black font-semibold'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <QrCode className="w-4 h-4 shrink-0" />
          <span>Tables &amp; QR</span>
          <span className="font-mono tabular-nums text-xs opacity-80">({activeTables.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reservations')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'reservations'
              ? 'bg-[#C29B6B] text-black font-semibold'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>Bookings</span>
          <span className="font-mono tabular-nums text-xs opacity-80">({reservations.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('offers')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'offers'
              ? 'bg-[#C29B6B] text-black font-semibold'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Tag className="w-4 h-4 shrink-0" />
          <span>Offers & Deals</span>
          <span className="font-mono tabular-nums text-xs opacity-80">({offers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('inquiries')}
          className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'inquiries'
              ? 'bg-[#C29B6B] text-black font-semibold'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span>Messages</span>
          <span className="font-mono tabular-nums text-xs opacity-80">({inquiries.length})</span>
        </button>
      </div>

      {/* Main Content Viewport */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5">
        {/* ========================================================= */}
        {/* 1. ORDERS TAB                                             */}
        {/* ========================================================= */}
        {activeTab === 'orders' && (
          <div className="space-y-4 max-w-7xl mx-auto">
            {/* Search, Filter & Clear Completed Toolbar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12141B] border border-white/10">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {(
                  [
                    { id: 'all', label: 'All Orders' },
                    { id: 'pending', label: 'Pending' },
                    { id: 'completed', label: 'Completed' },
                  ] as const
                ).map((f) => {
                  const isSelected = orderFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setOrderFilter(f.id);
                        setConfirmClearCompleted(false);
                      }}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-[#C29B6B] text-black font-semibold'
                          : 'bg-white/5 text-zinc-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <span>{f.label}</span>
                      <span className="font-mono tabular-nums opacity-80">({orderCounts[f.id]})</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {orderCounts.completed > 0 && (
                  <div className="flex items-center gap-1.5">
                    {!confirmClearCompleted ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClearCompleted(true)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-medium text-red-300 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear Completed ({orderCounts.completed})</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleClearCompletedOrders}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                        >
                          Confirm Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearCompleted(false)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-zinc-300 whitespace-nowrap transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="relative w-full sm:w-64 shrink-0">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search ID, name, phone, item..."
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#0A0B0E] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#C29B6B] transition-colors"
                  />
                  {orderSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setOrderSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Orders Grid / Empty State */}
            {filteredOrders.length === 0 ? (
              <div className="text-center py-16 px-4 rounded-xl bg-[#12141B] border border-white/10 space-y-3">
                <div className="w-12 h-12 rounded-xl bg-white/5 text-zinc-500 flex items-center justify-center mx-auto">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-medium text-white">
                    {orderSearchQuery
                      ? `No orders matching "${orderSearchQuery}"`
                      : `No ${orderFilter === 'all' ? '' : orderFilter} orders right now`}
                  </h4>
                  <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                    {orderSearchQuery
                      ? 'Try searching by order ID, customer name, phone, or menu item.'
                      : 'New customer orders placed online appear here automatically.'}
                  </p>
                </div>
                {orderSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setOrderSearchQuery('')}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-zinc-200 font-medium transition-colors"
                  >
                    Clear Search
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredOrders.map((order) => {
                  const isCompleted = order.orderStatus === 'completed';
                  const statusDisplay = getOrderStatusDisplay(order.orderStatus);
                  const isDeleting = deletingOrderId === order.orderId;

                  return (
                    <div
                      key={order.docId || order.orderId}
                      className="p-4 sm:p-5 rounded-xl bg-[#12141B] border border-white/10 hover:border-white/20 transition-colors flex flex-col justify-between gap-4"
                    >
                      {/* Header: Order ID, Type, Timestamp, Status & Delete Button */}
                      <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono tabular-nums text-sm sm:text-base font-semibold text-white">
                              #{order.orderId}
                            </span>
                            {order.tableNumber && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#C29B6B]/20 border border-[#C29B6B]/45 text-[#DFBA8C] text-xs font-semibold">
                                <Utensils className="w-3 h-3 shrink-0" />
                                <span>{formatOrderTableDisplay(order.tableNumber)}</span>
                              </span>
                            )}
                            <span className="text-zinc-600" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-xs text-zinc-300 capitalize">
                              {getOrderTypeIcon(order.orderType)}
                              <span>{order.orderType}</span>
                              {order.pickupTime ? ` · Pickup ${order.pickupTime}` : ''}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5 font-mono tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-[#C29B6B] shrink-0" />
                            <span>{formatOrderTimestamp(order.createdAt)}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-md text-[11px] font-medium border whitespace-nowrap ${statusDisplay.classes}`}
                          >
                            {statusDisplay.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(order)}
                            disabled={isDeleting}
                            className="h-9 w-9 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                            title="Delete Order"
                            aria-label={`Delete order ${order.orderId}`}
                          >
                            {isDeleting ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Customer & Delivery Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="min-w-0">
                          <span className="text-[11px] text-zinc-500 block">
                            Customer {order.tableNumber ? '& Table' : ''}
                          </span>
                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                            <span className="font-medium text-white truncate">
                              {order.customerName}
                            </span>
                            {order.tableNumber && (
                              <span className="text-[11px] font-mono font-semibold text-[#C29B6B] bg-[#C29B6B]/10 border border-[#C29B6B]/30 px-2 py-0.5 rounded">
                                {formatOrderTableDisplay(order.tableNumber)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] text-zinc-500 block">Phone</span>
                          {order.customerPhone && order.customerPhone !== 'N/A' ? (
                            <a
                              href={`tel:${order.customerPhone}`}
                              className="font-mono tabular-nums font-medium text-[#C29B6B] hover:underline inline-flex items-center gap-1.5 mt-0.5"
                            >
                              <Phone className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{order.customerPhone}</span>
                            </a>
                          ) : (
                            <span className="text-zinc-500 italic inline-block mt-0.5">
                              Not provided
                            </span>
                          )}
                        </div>
                        {order.customerAddress && (
                          <div className="sm:col-span-2 pt-2 border-t border-white/5">
                            <span className="text-[11px] text-zinc-500 block">Delivery Address</span>
                            <p className="text-zinc-300 text-xs flex items-start gap-1.5 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 text-[#C29B6B] shrink-0 mt-0.5" />
                              <span>{order.customerAddress}</span>
                            </p>
                          </div>
                        )}
                        {order.specialNotes && (
                          <div className="sm:col-span-2 pt-2 border-t border-white/5">
                            <span className="text-[11px] text-zinc-500 block">Special Notes</span>
                            <p className="text-amber-200/90 text-xs flex items-start gap-1.5 mt-0.5">
                              <FileText className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                              <span>{order.specialNotes}</span>
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Ordered Items */}
                      <div className="pt-3 border-t border-white/10 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-2 text-xs py-1"
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <span className="font-mono tabular-nums font-semibold text-[#C29B6B] shrink-0">
                                {item.quantity}×
                              </span>
                              <div className="min-w-0">
                                <p className="font-medium text-zinc-200">{item.name}</p>
                                {(item.selectedSize || (item.selectedOptions && item.selectedOptions.length > 0)) && (
                                  <p className="text-[11px] text-zinc-400">
                                    {[
                                      item.selectedSize,
                                      ...(item.selectedOptions || []).map((o) => o.selectedOption),
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="font-mono tabular-nums text-zinc-300 shrink-0 font-medium">
                              {formatPrice(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Payment & Total */}
                      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
                        <div className="text-zinc-400">
                          <span className="capitalize text-zinc-200 font-medium">{order.paymentMethod}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span
                            className={
                              order.paymentStatus === 'paid'
                                ? 'text-emerald-400 font-semibold'
                                : 'text-amber-400 font-semibold'
                            }
                          >
                            {order.paymentStatus === 'paid' ? 'Paid' : 'Pay Pending'}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] text-zinc-400 mr-2">Total</span>
                          <span className="font-mono tabular-nums text-base font-bold text-[#C29B6B]">
                            {formatPrice(order.total)}
                          </span>
                        </div>
                      </div>

                      {/* 1-Tap Kitchen & Completion Controls */}
                      <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                        {!isCompleted ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(order, 'preparing')}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                                order.orderStatus === 'preparing'
                                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                  : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                              }`}
                            >
                              Preparing
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(order, 'ready')}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                                order.orderStatus === 'ready'
                                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                  : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                              }`}
                            >
                              Ready
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(order, 'completed')}
                              className="flex-1 min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 bg-[#C29B6B] hover:bg-[#b18a5a] text-black transition-colors whitespace-nowrap"
                            >
                              <Check className="w-4 h-4 stroke-[2.5]" />
                              <span>Mark Completed</span>
                            </button>
                          </>
                        ) : (
                          <div className="w-full flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Order Completed</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(order, 'received')}
                              className="min-h-[34px] px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Reopen</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. TABLE RESERVATIONS TAB                                 */}
        {/* ========================================================= */}
        {activeTab === 'reservations' && (
          <div className="space-y-4 max-w-7xl mx-auto">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12141B] border border-white/10">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {(
                  [
                    { id: 'all', label: 'All Bookings' },
                    { id: 'confirmed', label: 'Confirmed' },
                    { id: 'cancelled', label: 'Cancelled' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setReservationFilter(f.id)}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                      reservationFilter === f.id
                        ? 'bg-[#C29B6B] text-black font-semibold'
                        : 'bg-white/5 text-zinc-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search guest name, phone, ID..."
                  value={reservationSearchQuery}
                  onChange={(e) => setReservationSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#0A0B0E] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#C29B6B] transition-colors"
                />
                {reservationSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setReservationSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {filteredReservations.length === 0 ? (
              <div className="text-center py-16 px-4 rounded-xl bg-[#12141B] border border-white/10 space-y-2">
                <Calendar className="w-10 h-10 text-zinc-600 mx-auto" />
                <p className="text-sm font-medium text-white">No table bookings found</p>
                <p className="text-xs text-zinc-400">
                  When guests reserve a table online, their bookings appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredReservations.map((res) => (
                  <div
                    key={res.docId || res.bookingId}
                    className="p-4 sm:p-5 rounded-xl bg-[#12141B] border border-white/10 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-semibold text-white">{res.name}</h4>
                          <span className="text-xs font-mono tabular-nums text-zinc-400">
                            #{res.bookingId}
                          </span>
                        </div>
                        <a
                          href={`tel:${res.phone}`}
                          className="text-xs font-mono text-[#C29B6B] hover:underline mt-1 inline-flex items-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{res.phone}</span>
                        </a>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium border capitalize ${
                            res.status === 'confirmed'
                              ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                              : 'bg-red-500/10 text-red-300 border-red-500/25'
                          }`}
                        >
                          {res.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteReservation(res)}
                          className="h-9 w-9 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 flex items-center justify-center transition-colors shrink-0"
                          title="Delete booking"
                          aria-label={`Delete booking ${res.bookingId}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Date</span>
                        <span className="font-mono tabular-nums text-zinc-200 font-medium">{res.date}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Time</span>
                        <span className="font-mono tabular-nums text-zinc-200 font-medium">{res.timeSlot}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-zinc-500 block">Guests</span>
                        <span className="font-mono tabular-nums text-zinc-200 font-medium">
                          {res.guests} {res.guests === 1 ? 'Guest' : 'Guests'}
                        </span>
                      </div>
                    </div>

                    {(res.specialRequests || res.notes) && (
                      <p className="text-xs text-zinc-300 pt-2 border-t border-white/5">
                        <span className="text-zinc-500">Note: </span>
                        {res.specialRequests || res.notes}
                      </p>
                    )}

                    <div className="pt-3 border-t border-white/10 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReservationStatus(res, 'confirmed')}
                        disabled={res.status === 'confirmed'}
                        className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-45 text-emerald-300 text-xs font-medium transition-colors"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReservationStatus(res, 'cancelled')}
                        disabled={res.status === 'cancelled'}
                        className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-45 text-amber-300 text-xs font-medium transition-colors"
                      >
                        Cancel Booking
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. OFFERS & VIDEO POSTS MANAGEMENT TAB                    */}
        {/* ========================================================= */}
        {activeTab === 'offers' && (
          <div className="space-y-5 max-w-7xl mx-auto">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#12141B] border border-white/10">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Offers & Promo Deals
                </h3>
                <p className="text-xs text-zinc-400">
                  Post coupon codes, banners, or promo videos directly to the customer Offers page.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenNewOfferForm}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C29B6B] hover:bg-[#b08856] text-black font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>New Offer / Video</span>
              </button>
            </div>

            {isOfferFormOpen && (
              <div className="p-5 rounded-xl bg-[#12141B] border border-[#C29B6B]/40 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#C29B6B]" />
                    <span>{editingOfferId ? 'Edit Offer' : 'Create New Offer'}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOfferFormOpen(false);
                      setEditingOfferId(null);
                    }}
                    className="h-8 w-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveOffer} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Offer Title *</label>
                      <input
                        type="text"
                        required
                        value={offerForm.title}
                        onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
                        placeholder="e.g. 20% Off Cold Brews & Cheesecakes"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Highlight Tag</label>
                      <input
                        type="text"
                        value={offerForm.discountBadge}
                        onChange={(e) => setOfferForm({ ...offerForm, discountBadge: e.target.value })}
                        placeholder="e.g. 20% OFF, WEEKEND DEAL"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-zinc-300 font-medium block">Description & Terms *</label>
                    <textarea
                      rows={3}
                      required
                      value={offerForm.description}
                      onChange={(e) => setOfferForm({ ...offerForm, description: e.target.value })}
                      placeholder="Describe what guests get and any offer terms..."
                      className="w-full p-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Coupon Code</label>
                      <input
                        type="text"
                        value={offerForm.code}
                        onChange={(e) => setOfferForm({ ...offerForm, code: e.target.value.toUpperCase() })}
                        placeholder="e.g. MONSOON20"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs font-mono text-[#C29B6B] placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Valid Until</label>
                      <input
                        type="text"
                        value={offerForm.validUntil}
                        onChange={(e) => setOfferForm({ ...offerForm, validUntil: e.target.value })}
                        placeholder="e.g. 30 Nov 2026"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Minimum Order</label>
                      <input
                        type="text"
                        value={offerForm.minOrder}
                        onChange={(e) => setOfferForm({ ...offerForm, minOrder: e.target.value })}
                        placeholder="e.g. Min bill ₹299"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0A0B0E] border border-white/10 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div>
                        <label className="text-xs font-semibold text-white block">
                          Photo or Video Attachment
                        </label>
                        <p className="text-[11px] text-zinc-400">
                          Choose a photo or video directly from your device gallery
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#12141B] border border-white/10 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => setOfferForm({ ...offerForm, mediaType: 'image' })}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                            offerForm.mediaType === 'image'
                              ? 'bg-[#C29B6B] text-black font-semibold'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>Photo</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setOfferForm({ ...offerForm, mediaType: 'video' })}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                            offerForm.mediaType === 'video'
                              ? 'bg-[#C29B6B] text-black font-semibold'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>Video</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleRemoveMedia}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                            offerForm.mediaType === 'none'
                              ? 'bg-zinc-800 text-white font-semibold'
                              : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          None
                        </button>
                      </div>
                    </div>

                    {offerForm.mediaType === 'image' && (
                      <div className="space-y-3 pt-1">
                        <input
                          type="file"
                          id="photo-upload-input"
                          accept="image/*"
                          onChange={handlePhotoFileChange}
                          className="hidden"
                        />
                        {(mediaPreviewUrl || offerForm.mediaUrl).trim() ? (
                          <div className="relative rounded-lg overflow-hidden border border-[#C29B6B]/40 bg-zinc-950">
                            <img
                              src={(mediaPreviewUrl || offerForm.mediaUrl).trim()}
                              alt="Selected preview"
                              className="w-full max-h-60 object-cover"
                            />
                            <div className="absolute top-2.5 right-2.5 flex items-center gap-2">
                              <label
                                htmlFor="photo-upload-input"
                                className="px-3 py-1.5 rounded-lg bg-black/85 hover:bg-black text-[#C29B6B] text-xs font-semibold border border-[#C29B6B]/50 cursor-pointer flex items-center gap-1.5"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                <span>Change</span>
                              </label>
                              <button
                                type="button"
                                onClick={handleRemoveMedia}
                                className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs"
                                title="Remove photo"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label
                            htmlFor="photo-upload-input"
                            className="flex flex-col items-center justify-center p-6 border border-dashed border-[#C29B6B]/40 hover:border-[#C29B6B] bg-[#12141B] rounded-lg cursor-pointer transition-colors text-center"
                          >
                            <ImageIcon className="w-7 h-7 text-[#C29B6B] mb-2" />
                            <span className="text-xs font-semibold text-white">
                              Choose Photo from Gallery
                            </span>
                            <span className="text-[11px] text-zinc-400 mt-1">JPG, PNG, or WEBP</span>
                          </label>
                        )}
                      </div>
                    )}

                    {offerForm.mediaType === 'video' && (
                      <div className="space-y-3 pt-1">
                        <input
                          type="file"
                          id="video-upload-input"
                          accept="video/*"
                          onChange={handleVideoFileChange}
                          className="hidden"
                        />
                        {(mediaPreviewUrl || offerForm.mediaUrl).trim() ? (
                          <div className="rounded-lg overflow-hidden border border-[#C29B6B]/40 bg-black">
                            <video
                              src={(mediaPreviewUrl || offerForm.mediaUrl).trim()}
                              controls
                              playsInline
                              className="w-full max-h-64 bg-black"
                            />
                            <div className="p-2.5 bg-zinc-900 border-t border-white/10 flex items-center justify-between gap-2">
                              <span className="text-xs text-zinc-200 font-mono truncate">
                                {selectedFileName || 'Video attached'}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <label
                                  htmlFor="video-upload-input"
                                  className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[#C29B6B] text-xs font-semibold cursor-pointer"
                                >
                                  Change
                                </label>
                                <button
                                  type="button"
                                  onClick={handleRemoveMedia}
                                  className="p-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white"
                                  title="Remove video"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <label
                            htmlFor="video-upload-input"
                            className="flex flex-col items-center justify-center p-6 border border-dashed border-[#C29B6B]/40 hover:border-[#C29B6B] bg-[#12141B] rounded-lg cursor-pointer transition-colors text-center"
                          >
                            <Film className="w-7 h-7 text-[#C29B6B] mb-2" />
                            <span className="text-xs font-semibold text-white">
                              Choose Video from Gallery
                            </span>
                            <span className="text-[11px] text-zinc-400 mt-1">MP4, MOV, or WebM</span>
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={offerForm.isActive}
                        onChange={(e) => setOfferForm({ ...offerForm, isActive: e.target.checked })}
                        className="w-4 h-4 rounded accent-[#C29B6B]"
                      />
                      <span className="text-xs text-zinc-300 font-medium">
                        Show immediately on Customer Offers page
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isPublishingOffer}
                        onClick={() => {
                          setIsOfferFormOpen(false);
                          setEditingOfferId(null);
                        }}
                        className="min-h-[38px] px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 text-xs transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isPublishingOffer}
                        className="min-h-[38px] px-5 py-2 rounded-lg font-semibold text-xs flex items-center gap-2 bg-[#C29B6B] hover:bg-[#b08856] text-black transition-colors disabled:opacity-70"
                      >
                        {isPublishingOffer ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>{publishStatusText || 'Publishing...'}</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>{editingOfferId ? 'Update Offer' : 'Publish Offer'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {offers.length === 0 ? (
              <div className="text-center py-16 px-4 rounded-xl bg-[#12141B] border border-white/10 space-y-3">
                <Tag className="w-10 h-10 text-zinc-600 mx-auto" />
                <h4 className="text-sm font-medium text-white">No Offers Posted Yet</h4>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Click &quot;New Offer / Video&quot; above to publish a discount code or promotional video.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {offers.map((offer) => (
                  <div
                    key={offer.id}
                    className={`p-4 sm:p-5 rounded-xl bg-[#12141B] border transition-colors flex flex-col justify-between gap-3 ${
                      offer.isActive ? 'border-[#C29B6B]/40' : 'border-white/10 opacity-75'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                              offer.isActive
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25'
                                : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                            }`}
                          >
                            {offer.isActive ? 'Live' : 'Hidden'}
                          </span>
                          {offer.discountBadge && (
                            <span className="text-xs font-semibold text-[#C29B6B]">
                              {offer.discountBadge}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-zinc-400">
                          {offer.mediaType === 'video'
                            ? 'Video'
                            : offer.mediaType === 'image'
                            ? 'Image'
                            : 'Coupon'}
                        </span>
                      </div>

                      <h4 className="text-sm font-semibold text-white leading-snug">{offer.title}</h4>
                      <p className="text-xs text-zinc-400 line-clamp-2">{offer.description}</p>

                      {(offer.code || offer.validUntil || offer.minOrder) && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono">
                          {offer.code && (
                            <span className="text-[#C29B6B] font-semibold">Code: {offer.code}</span>
                          )}
                          {offer.validUntil && <span>· Valid: {offer.validUntil}</span>}
                          {offer.minOrder && <span>· {offer.minOrder}</span>}
                        </div>
                      )}

                      {(offer.mediaUrl?.trim() || (offer.mediaType === 'video' && offer.videoChunksCount)) && (
                        <div className="mt-2 rounded-lg overflow-hidden border border-white/10 bg-black max-h-36">
                          {offer.mediaType === 'video' ? (
                            <AdminCardVideoPlayer offer={offer} />
                          ) : offer.mediaUrl?.trim() ? (
                            <img
                              src={offer.mediaUrl.trim()}
                              alt={offer.title}
                              className="w-full max-h-36 object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : null}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleOfferActive(offer)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          offer.isActive
                            ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300'
                            : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                        }`}
                      >
                        {offer.isActive ? 'Hide Offer' : 'Make Live'}
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditOffer(offer)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-zinc-200 font-medium transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOffer(offer.id)}
                          className="h-9 w-9 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 flex items-center justify-center transition-colors"
                          title="Delete offer"
                          aria-label={`Delete offer ${offer.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 2. MENU MANAGEMENT TAB                                    */}
        {/* ========================================================= */}
        {activeTab === 'menu' && (
          <div className="space-y-5 max-w-7xl mx-auto">
            {/* Header & Add Menu Item Button */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#12141B] border border-white/10">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Menu Items Manager
                </h3>
                <p className="text-xs text-zinc-400">
                  Add new dishes or drinks, update prices, or hide unavailable items. Updates go live immediately.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenNewMenuForm}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C29B6B] hover:bg-[#b08856] text-black font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Menu Item</span>
              </button>
            </div>

            {/* Add / Edit Menu Item Form */}
            {isMenuFormOpen && (
              <div className="p-5 rounded-xl bg-[#12141B] border border-[#C29B6B]/40 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                    <UtensilsCrossed className="w-4 h-4 text-[#C29B6B]" />
                    <span>{editingMenuItemId ? 'Edit Menu Item' : 'Add New Menu Item'}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuFormOpen(false);
                      setEditingMenuItemId(null);
                    }}
                    className="h-8 w-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSaveMenuItem} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1 md:col-span-2">
                      <label className="text-xs text-zinc-300 font-medium block">Item Name *</label>
                      <input
                        type="text"
                        required
                        value={menuForm.name}
                        onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                        placeholder="e.g. Iced Caramel Macchiato, Paneer Tikka Sandwich"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Price (₹) *</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        value={menuForm.price}
                        onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                        placeholder="e.g. 240"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs font-mono tabular-nums text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="space-y-1 sm:col-span-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs text-zinc-300 font-medium block">Category *</label>
                        <button
                          type="button"
                          onClick={() => setUseCustomCategory(!useCustomCategory)}
                          className="text-[11px] text-[#C29B6B] hover:underline font-medium"
                        >
                          {useCustomCategory ? 'Choose existing' : '+ New category'}
                        </button>
                      </div>
                      {useCustomCategory ? (
                        <input
                          type="text"
                          required
                          value={menuCustomCategory}
                          onChange={(e) => setMenuCustomCategory(e.target.value)}
                          placeholder="Enter new category name..."
                          className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                        />
                      ) : (
                        <select
                          value={menuForm.category}
                          onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })}
                          className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-[#C29B6B]"
                        >
                          {availableCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Dietary Type</label>
                      <div className="grid grid-cols-2 gap-1.5 h-10 p-1 rounded-lg bg-[#0A0B0E] border border-white/10">
                        <button
                          type="button"
                          onClick={() => setMenuForm({ ...menuForm, isVeg: true })}
                          className={`rounded-md text-xs font-medium transition-colors ${
                            menuForm.isVeg
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          Veg
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuForm({ ...menuForm, isVeg: false })}
                          className={`rounded-md text-xs font-medium transition-colors ${
                            !menuForm.isVeg
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          Non-Veg
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-zinc-300 font-medium block">Prep Time</label>
                      <input
                        type="text"
                        value={menuForm.preparationTime}
                        onChange={(e) =>
                          setMenuForm({ ...menuForm, preparationTime: e.target.value })
                        }
                        placeholder="e.g. 8-10 mins"
                        className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-zinc-300 font-medium block">Description</label>
                    <textarea
                      rows={2}
                      value={menuForm.description}
                      onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
                      placeholder="Short description of ingredients and flavor..."
                      className="w-full p-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                    />
                  </div>

                  {/* Photo Upload or URL */}
                  <div className="p-4 rounded-xl bg-[#0A0B0E] border border-white/10 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <label className="text-xs font-semibold text-white block">
                          Item Photo (Optional)
                        </label>
                        <p className="text-[11px] text-zinc-400">
                          Upload from gallery or paste an image link
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="file"
                          id="menu-photo-upload-input"
                          accept="image/*"
                          onChange={handleMenuPhotoChange}
                          className="hidden"
                        />
                        <label
                          htmlFor="menu-photo-upload-input"
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#C29B6B]/15 hover:bg-[#C29B6B]/25 border border-[#C29B6B]/40 text-[#C29B6B] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Choose Photo</span>
                        </label>
                        {menuForm.image && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuPendingFile(null);
                              setMenuForm({ ...menuForm, image: '' });
                            }}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-medium transition-colors"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={menuForm.image.startsWith('data:') ? '' : menuForm.image}
                          onChange={(e) => {
                            setMenuPendingFile(null);
                            setMenuForm({ ...menuForm, image: e.target.value });
                          }}
                          placeholder={
                            menuForm.image.startsWith('data:')
                              ? 'Gallery photo attached'
                              : 'Or paste image URL (https://...)'
                          }
                          className="w-full h-9 px-3 bg-[#12141B] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C29B6B]"
                        />
                      </div>

                      {menuForm.image.trim() && (
                        <div className="h-16 rounded-lg overflow-hidden border border-white/10 bg-black">
                          <img
                            src={menuForm.image.trim()}
                            alt="Menu preview"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Flags & Submit */}
                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={menuForm.isAvailable}
                          onChange={(e) =>
                            setMenuForm({ ...menuForm, isAvailable: e.target.checked })
                          }
                          className="w-4 h-4 rounded accent-[#C29B6B]"
                        />
                        <span>Visible on Menu</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={menuForm.isChefSpecial}
                          onChange={(e) =>
                            setMenuForm({ ...menuForm, isChefSpecial: e.target.checked })
                          }
                          className="w-4 h-4 rounded accent-[#C29B6B]"
                        />
                        <span>Chef&apos;s Special</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={menuForm.isBestseller}
                          onChange={(e) =>
                            setMenuForm({ ...menuForm, isBestseller: e.target.checked })
                          }
                          className="w-4 h-4 rounded accent-[#C29B6B]"
                        />
                        <span>Bestseller</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSavingMenuItem}
                        onClick={() => {
                          setIsMenuFormOpen(false);
                          setEditingMenuItemId(null);
                        }}
                        className="min-h-[38px] px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 text-xs transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingMenuItem}
                        className="min-h-[38px] px-5 py-2 rounded-lg font-semibold text-xs flex items-center gap-2 bg-[#C29B6B] hover:bg-[#b08856] text-black transition-colors disabled:opacity-70"
                      >
                        {isSavingMenuItem ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>{editingMenuItemId ? 'Update Item' : 'Save to Menu'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Menu Filter & Search Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#12141B] border border-white/10">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {['All', 'Custom Added', ...availableCategories].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMenuCategoryFilter(cat)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                      menuCategoryFilter === cat
                        ? 'bg-[#C29B6B] text-black font-semibold'
                        : 'bg-white/5 text-zinc-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-64 shrink-0">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search menu items..."
                  value={menuSearchQuery}
                  onChange={(e) => setMenuSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#0A0B0E] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#C29B6B] transition-colors"
                />
                {menuSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setMenuSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Menu Items Grid */}
            {filteredAdminMenuItems.length === 0 ? (
              <div className="text-center py-16 px-4 rounded-xl bg-[#12141B] border border-white/10 space-y-2">
                <UtensilsCrossed className="w-10 h-10 text-zinc-600 mx-auto" />
                <p className="text-sm font-medium text-white">No menu items found</p>
                <p className="text-xs text-zinc-400">
                  Click &quot;Add Menu Item&quot; to add new dishes or drinks to your cafe menu.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAdminMenuItems.map((item) => {
                  const isHidden = item.isAvailable === false;
                  const isCustomItem = !baseMenuIds.has(item.id);

                  return (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl bg-[#12141B] border transition-colors flex flex-col justify-between gap-3 ${
                        isHidden ? 'border-white/5 opacity-60' : 'border-white/10'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#0A0B0E] border border-white/10 shrink-0 flex items-center justify-center">
                          {item.image?.trim() ? (
                            <img
                              src={item.image.trim()}
                              alt={item.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <UtensilsCrossed className="w-5 h-5 text-[#C29B6B]/70" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-semibold text-white leading-snug line-clamp-1">
                              {item.name}
                            </h4>
                            <span className="font-mono tabular-nums text-sm font-bold text-[#C29B6B] shrink-0">
                              {formatPrice(item.price)}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                            {item.category} · {item.isVeg ? 'Veg' : 'Non-Veg'}
                            {isCustomItem ? ' · Added' : ''}
                            {isHidden ? ' · Hidden' : ''}
                          </p>
                          <p className="text-xs text-zinc-400 line-clamp-2 mt-1">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleMenuAvailability(item)}
                          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                            isHidden
                              ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                              : 'bg-white/5 hover:bg-white/10 text-zinc-300'
                          }`}
                        >
                          {isHidden ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              <span>Show</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" />
                              <span>Hide</span>
                            </>
                          )}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditMenuItem(item)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-zinc-200 font-medium transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMenuItem(item)}
                            className="h-9 w-9 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 flex items-center justify-center transition-colors"
                            title={isCustomItem ? 'Delete menu item' : 'Hide from menu'}
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 4. TABLES & QR CODE MANAGEMENT TAB                        */}
        {/* ========================================================= */}
        {activeTab === 'tables' && (
          <div className="space-y-5 max-w-7xl mx-auto">
            {/* Add Table & Generate QR Form */}
            <div className="p-4 sm:p-5 rounded-xl bg-[#12141B] border border-[#C29B6B]/30 space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-white flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#C29B6B]" />
                  <span>Add Table &amp; Generate QR Code</span>
                </h3>
                <p className="text-xs text-zinc-400">
                  Tables added here appear in the customer Checkout dropdown and get a downloadable QR code for table-side ordering.
                </p>
              </div>

              <form onSubmit={handleAddTable} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300 font-medium block">
                    Table Name / Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={tableNumberInput}
                    onChange={(e) => setTableNumberInput(e.target.value)}
                    placeholder="e.g. Table 6 or VIP 1"
                    className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-zinc-300 font-medium block">
                    Seating Area (Optional)
                  </label>
                  <input
                    type="text"
                    value={tableAreaInput}
                    onChange={(e) => setTableAreaInput(e.target.value)}
                    placeholder="e.g. Rooftop, Indoor AC"
                    className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#C29B6B]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs text-zinc-300 font-medium block">
                    Seats
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={tableSeatsInput}
                    onChange={(e) => setTableSeatsInput(e.target.value)}
                    className="w-full h-10 px-3 bg-[#0A0B0E] border border-white/10 rounded-lg text-xs font-mono text-white focus:outline-none focus:border-[#C29B6B]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingTable}
                  className="h-10 px-4 rounded-lg bg-[#C29B6B] hover:bg-[#b08856] text-black font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-70 whitespace-nowrap"
                >
                  {isSavingTable ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Add Table &amp; QR</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Active Tables Grid */}
            {activeTables.length === 0 ? (
              <div className="text-center py-16 px-4 rounded-xl bg-[#12141B] border border-white/10 space-y-2">
                <QrCode className="w-10 h-10 text-zinc-600 mx-auto" />
                <p className="text-sm font-medium text-white">No Tables Configured</p>
                <p className="text-xs text-zinc-400">
                  Add a table above to generate its QR code and show it in customer checkout.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeTables.map((table) => {
                  const fullLabel = formatTableLabel(table);
                  return (
                    <div
                      key={table.id}
                      className="p-4 sm:p-5 rounded-xl bg-[#12141B] border border-white/10 hover:border-[#C29B6B]/35 transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
                        <div className="min-w-0">
                          <h4 className="text-sm sm:text-base font-semibold text-white truncate">
                            {table.tableNumber}
                          </h4>
                          <p className="text-xs text-zinc-400 mt-0.5 truncate">
                            {table.area || 'Main Cafe Seating'} ·{' '}
                            <span className="font-mono text-[#C29B6B]">{table.seats || 4} Seats</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteTable(table)}
                          className="h-9 w-9 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 flex items-center justify-center transition-colors shrink-0"
                          title={`Delete ${fullLabel}`}
                          aria-label={`Delete ${fullLabel}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-col items-center justify-center py-1 gap-2">
                        <TableQrPreview table={table} />
                        <span className="text-[11px] font-mono text-zinc-400 text-center truncate max-w-full px-2">
                          {fullLabel}
                        </span>
                      </div>

                      <div className="pt-3 border-t border-white/10 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadQr(table)}
                          className="flex-1 min-h-[38px] px-3 py-2 rounded-lg bg-[#C29B6B] hover:bg-[#b08856] text-black font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download QR</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyTableLink(table)}
                          className="min-h-[38px] px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                          title="Copy table order URL"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Link</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 5. GUEST MESSAGES / INQUIRIES TAB                         */}
        {/* ========================================================= */}
        {activeTab === 'inquiries' && (
          <div className="space-y-4 max-w-7xl mx-auto">
            {inquiries.length === 0 ? (
              <div className="text-center py-16 px-4 rounded-xl bg-[#12141B] border border-white/10 space-y-2">
                <MessageSquare className="w-10 h-10 text-zinc-600 mx-auto" />
                <p className="text-sm font-medium text-white">No Customer Messages Yet</p>
                <p className="text-xs text-zinc-400">
                  Inquiries submitted by guests will show up here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-4 sm:p-5 rounded-xl bg-[#12141B] border border-white/10 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-white">{inq.name}</h4>
                        <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
                          <a
                            href={`tel:${inq.phone}`}
                            className="font-mono text-[#C29B6B] hover:underline inline-flex items-center gap-1"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{inq.phone}</span>
                          </a>
                          {inq.email && (
                            <span className="text-zinc-400 inline-flex items-center gap-1 truncate">
                              <Mail className="w-3.5 h-3.5" />
                              <span>{inq.email}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {inq.id && (
                        <button
                          type="button"
                          onClick={() => handleDeleteInquiry(inq.id!)}
                          className="h-9 w-9 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 flex items-center justify-center transition-colors shrink-0"
                          title="Delete message"
                          aria-label="Delete message"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {inq.subject && (
                      <p className="text-xs font-medium text-zinc-200">{inq.subject}</p>
                    )}
                    <p className="text-xs text-zinc-300 leading-relaxed">{inq.message}</p>
                    <p className="text-[11px] font-mono text-zinc-500">
                      {formatOrderTimestamp(inq.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Non-Shifting Action Toast (with optional Undo) */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-[#181A22] border border-[#C29B6B]/40 text-white shadow-2xl flex items-center gap-3 text-xs font-medium animate-in fade-in slide-in-from-bottom-3 duration-150">
          <CheckCircle2 className="w-4 h-4 text-[#C29B6B] shrink-0" />
          <span>{toast.message}</span>
          {toast.undoLabel && toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              className="px-2.5 py-1 rounded-md bg-[#C29B6B] hover:bg-[#b18a5a] text-black font-semibold text-xs transition-colors whitespace-nowrap"
            >
              {toast.undoLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
