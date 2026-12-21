import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { BRAND_ASSETS } from '../data/initialData';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  buildOrderFingerprint,
} from '../utils/whatsappOrder';
import {
  X,
  MessageCircle,
  Store,
  User,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Info,
  Trash2,
} from 'lucide-react';

export const OrderConfirmationModal: React.FC = () => {
  const {
    pendingOrder,
    closeOrderConfirmation,
    customerName,
    setCustomerName,
    settings,
    clearCart,
  } = useStore();

  const [nameError, setNameError] = useState<string>('');
  const [isHandedOff, setIsHandedOff] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const lastSubmittedRef = useRef<{ fingerprint: string; timestamp: number } | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Reset confirmation modal state whenever a new order is opened
  useEffect(() => {
    if (pendingOrder) {
      setNameError('');
      setIsHandedOff(false);
      setIsLocked(false);
    }
  }, [pendingOrder]);

  useEffect(() => {
    if (!pendingOrder) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeOrderConfirmation(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingOrder, closeOrderConfirmation]);

  if (!pendingOrder || pendingOrder.items.length === 0) return null;

  const trimmedName = customerName.trim();
  const orderMessage = buildWhatsAppOrderMessage(pendingOrder.items, trimmedName || 'Customer', true);
  const whatsappUrl = buildWhatsAppUrl(settings.whatsAppNumber, orderMessage);
  const fingerprint = buildOrderFingerprint(pendingOrder.items, trimmedName);

  const handleConfirmClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pendingOrder.items.length === 0 || pendingOrder.grandTotal <= 0) {
      e.preventDefault();
      return;
    }

    if (!trimmedName) {
      e.preventDefault();
      setNameError('Please enter your name before confirming the order.');
      nameInputRef.current?.focus();
      return;
    }

    // Prevent accidental rapid duplicate clicks on the same order within 3 seconds
    const now = Date.now();
    if (
      isLocked ||
      (lastSubmittedRef.current &&
        lastSubmittedRef.current.fingerprint === fingerprint &&
        now - lastSubmittedRef.current.timestamp < 3000)
    ) {
      e.preventDefault();
      return;
    }

    setNameError('');
    setIsLocked(true);
    lastSubmittedRef.current = { fingerprint, timestamp: now };
    setIsHandedOff(true);
    // Do NOT clear cart automatically here — customer must press Send in WhatsApp first.
    setTimeout(() => setIsLocked(false), 3000);
  };

  const handleCancel = () => {
    setNameError('');
    closeOrderConfirmation(true);
  };

  const handleClearAndClose = () => {
    if (pendingOrder.source === 'cart') {
      clearCart();
    }
    closeOrderConfirmation(false);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto"
      onClick={handleCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-confirmation-title"
    >
      <div
        className="relative w-full max-w-lg bg-[#170509] border border-[#c99846]/50 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#130407] border-b border-[#c99846]/25 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-0.5 min-w-0">
            <h2
              id="order-confirmation-title"
              className="text-lg sm:text-xl font-bold font-serif-brand text-[#fdfaf4]"
            >
              {isHandedOff ? 'Order Ready in WhatsApp' : 'Do you want to confirm this order?'}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#e8c86a]">
              {isHandedOff
                ? 'Please tap Send inside WhatsApp to finish placing your order.'
                : 'Review your order details below before opening WhatsApp.'}
            </p>
          </div>
          <button
            type="button"
            onClick={isHandedOff ? () => closeOrderConfirmation(false) : handleCancel}
            className="p-1.5 rounded-full bg-[#260810] hover:bg-[#3d0e19] text-[#f8f1e3]/75 hover:text-white border border-[#c99846]/30 transition-colors cursor-pointer shrink-0"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Store Pickup Only Badge */}
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#240810] border border-[#c99846]/35 text-xs text-[#f5df9e]">
            <Store className="w-4 h-4 text-[#c99846] shrink-0" />
            <div>
              <div className="font-bold uppercase tracking-wide text-[11px] text-[#e8c86a]">
                Order type: Store Pickup Only
              </div>
              <div className="text-[#f8f1e3]/85 text-[11px]">
                Pickup from Shah Sweets &amp; Bakers Store
              </div>
            </div>
          </div>

          {/* Complete Order Summary */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#c99846]">
              Order Summary ({pendingOrder.items.length}{' '}
              {pendingOrder.items.length === 1 ? 'Product' : 'Products'})
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {pendingOrder.items.map((item, idx) => (
                <div
                  key={`${item.key}-${idx}`}
                  className="flex items-center gap-3 p-2.5 rounded-xl bg-[#1f070e] border border-[#c99846]/20"
                >
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden bg-[#120407] border border-[#c99846]/25 shrink-0">
                    <img
                      src={item.image || BRAND_ASSETS.categoryMithai}
                      alt={item.name}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = BRAND_ASSETS.categoryMithai;
                      }}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#fdfaf4] truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-[#f8f1e3]/70">
                      {item.priceDisplay} • Qty: {item.quantityDisplay}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs sm:text-sm font-black font-crest text-[#e8c86a]">
                      Rs. {item.subtotal.toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Grand Total */}
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#260810] border border-[#c99846]/35">
            <span className="text-xs sm:text-sm font-bold text-[#f8f1e3]">Total Amount</span>
            <span className="text-xl sm:text-2xl font-black font-crest text-[#fdfaf4]">
              Rs. {pendingOrder.grandTotal.toLocaleString()}
            </span>
          </div>

          {/* Customer Name */}
          {!isHandedOff && (
            <div className="space-y-1.5">
              <label
                htmlFor="confirm-customer-name"
                className="text-xs font-semibold text-[#e8c86a] flex items-center gap-1.5"
              >
                <User className="w-3.5 h-3.5 text-[#c99846]" />
                <span>Customer Name *</span>
              </label>
              <input
                ref={nameInputRef}
                id="confirm-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  if (nameError && e.target.value.trim()) {
                    setNameError('');
                  }
                }}
                placeholder="Enter your full name"
                maxLength={80}
                className={`w-full bg-[#240810] border rounded-xl px-3.5 py-2.5 text-sm text-[#fdfaf4] placeholder-[#f8f1e3]/45 focus:outline-none ${
                  nameError
                    ? 'border-rose-500 focus:border-rose-400'
                    : 'border-[#c99846]/35 focus:border-[#c99846]'
                }`}
              />
              {nameError && (
                <p className="text-xs text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{nameError}</span>
                </p>
              )}
            </div>
          )}

          {/* Post-handoff confirmation instructions */}
          {isHandedOff ? (
            <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-100 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>WhatsApp opened with your order</span>
              </div>
              <p className="leading-relaxed text-emerald-100/90">
                Your cart has <span className="font-semibold">not</span> been cleared yet. After you press <span className="font-bold">Send</span> in WhatsApp to send the order to Shah Sweets &amp; Bakers, you can clear your cart below.
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#120407] border border-[#c99846]/20 text-[11px] text-[#f8f1e3]/70 flex items-start gap-2 leading-relaxed">
              <Info className="w-4 h-4 text-[#c99846] shrink-0 mt-0.5" />
              <span>
                WhatsApp opens with your complete order text and product image link(s) prefilled. Images are not auto-attached via a standard WhatsApp link. Please press <strong className="text-[#fdfaf4]">Send</strong> inside WhatsApp to submit your order.
              </span>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="px-5 py-4 bg-[#130407] border-t border-[#c99846]/25 shrink-0">
          {!isHandedOff ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCancel}
                className="w-full py-3 px-4 rounded-xl bg-[#260810] hover:bg-[#380d16] text-[#f8f1e3] border border-[#c99846]/35 font-bold text-sm transition-all cursor-pointer order-2 sm:order-1"
              >
                Cancel
              </button>

              <a
                href={trimmedName ? whatsappUrl : '#confirm-customer-name'}
                target={trimmedName ? '_blank' : undefined}
                rel={trimmedName ? 'noopener noreferrer' : undefined}
                onClick={handleConfirmClick}
                aria-disabled={isLocked}
                className={`w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer order-1 sm:order-2 ${
                  isLocked ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <MessageCircle className="w-4 h-4 fill-white text-[#25D366] shrink-0" />
                <span>Confirm Order</span>
              </a>
            </div>
          ) : (
            <div className="space-y-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow transition-all cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open WhatsApp Again</span>
              </a>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => closeOrderConfirmation(pendingOrder.source === 'cart')}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#260810] hover:bg-[#380d16] text-[#e8c86a] border border-[#c99846]/35 font-bold text-xs transition-all cursor-pointer"
                >
                  {pendingOrder.source === 'cart' ? 'Keep Cart & Return' : 'Close'}
                </button>

                {pendingOrder.source === 'cart' && (
                  <button
                    type="button"
                    onClick={handleClearAndClose}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#c99846] hover:bg-[#e8c86a] text-[#140508] font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Order Sent — Clear Cart</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
