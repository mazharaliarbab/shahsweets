import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { BRAND_ASSETS } from '../data/initialData';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  MessageCircle,
  Store,
  User,
  ArrowLeft,
} from 'lucide-react';

export const CartDrawer: React.FC = () => {
  const {
    isCartOpen,
    setIsCartOpen,
    resolvedCartItems,
    cartItemCount,
    cartGrandTotal,
    updateCartItemQuantity,
    removeFromCart,
    customerName,
    setCustomerName,
    openOrderConfirmationFromCart,
  } = useStore();

  useEffect(() => {
    if (!isCartOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCartOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  const isEmpty = resolvedCartItems.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={() => setIsCartOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div
        className="relative w-full max-w-md h-full bg-[#170509] border-l border-[#c99846]/40 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 bg-[#130407] border-b border-[#c99846]/25 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#260810] border border-[#c99846]/40 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 text-[#e8c86a]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold font-serif-brand text-[#fdfaf4] truncate">
                Your Order Cart
              </h2>
              <p className="text-[11px] text-[#e8c86a]">
                {cartItemCount === 0
                  ? 'No items selected'
                  : `${cartItemCount} ${cartItemCount === 1 ? 'item' : 'items'} selected`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="p-2 rounded-full bg-[#260810] hover:bg-[#3d0e19] text-[#f8f1e3]/80 hover:text-white border border-[#c99846]/30 transition-colors cursor-pointer shrink-0"
            aria-label="Close Cart"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Store Pickup Only Notice */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#23080e] border-b border-[#c99846]/20 flex items-center gap-2 text-xs text-[#f5df9e] shrink-0">
          <Store className="w-4 h-4 text-[#c99846] shrink-0" />
          <div className="min-w-0">
            <span className="font-bold">Store Pickup Only: </span>
            <span className="text-[#f8f1e3]/90">Pickup from Shah Sweets &amp; Bakers Store</span>
          </div>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3">
          {isEmpty ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4 space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#260810] border border-[#c99846]/30 flex items-center justify-center">
                <ShoppingBag className="w-7 h-7 text-[#c99846]/70" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-bold font-serif-brand text-[#fdfaf4]">
                  Your cart is empty
                </h3>
                <p className="text-xs sm:text-sm text-[#f8f1e3]/65 max-w-xs mx-auto">
                  Select mithai, cakes, or bakery items to build your Store Pickup order for WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#c99846] hover:bg-[#e8c86a] text-[#140508] font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Continue Shopping</span>
              </button>
            </div>
          ) : (
            resolvedCartItems.map((item) => (
              <div
                key={item.key}
                className="flex gap-3 p-3 rounded-2xl bg-[#1f070e] border border-[#c99846]/25 shadow-sm"
              >
                {/* Product Image */}
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-[#120407] border border-[#c99846]/25 shrink-0">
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

                {/* Product Details */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold font-serif-brand text-[#fdfaf4] leading-snug truncate">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-[#e8c86a] font-medium">
                        {item.priceDisplay}
                        {item.variantLabel ? ` • ${item.quantityDisplay}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      className="p-1.5 rounded-lg text-[#f8f1e3]/50 hover:text-rose-400 hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                      aria-label={`Remove ${item.name}`}
                      title={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Qty Stepper & Subtotal */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 bg-[#2a0912] border border-[#c99846]/30 px-2 py-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => updateCartItemQuantity(item.key, item.selectedQuantity - 1)}
                        className="text-[#e8c86a] hover:text-white p-0.5 cursor-pointer"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-bold w-5 text-center text-white">
                        {item.selectedQuantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartItemQuantity(item.key, item.selectedQuantity + 1)}
                        className="text-[#e8c86a] hover:text-white p-0.5 cursor-pointer"
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-[#f8f1e3]/55 block leading-none">
                        Subtotal
                      </span>
                      <span className="text-sm font-black font-crest text-[#fdfaf4]">
                        Rs. {item.subtotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Checkout Area */}
        {!isEmpty && (
          <div className="px-4 sm:px-5 py-4 bg-[#130407] border-t border-[#c99846]/30 space-y-3 shrink-0">
            {/* Customer Name Input */}
            <div className="space-y-1">
              <label
                htmlFor="cart-customer-name"
                className="text-[11px] font-semibold text-[#e8c86a] flex items-center gap-1.5"
              >
                <User className="w-3.5 h-3.5 text-[#c99846]" />
                <span>Customer Name</span>
              </label>
              <input
                id="cart-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter your name for pickup order"
                maxLength={80}
                className="w-full bg-[#240810] border border-[#c99846]/35 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-[#fdfaf4] placeholder-[#f8f1e3]/45 focus:outline-none focus:border-[#c99846]"
              />
            </div>

            {/* Grand Total */}
            <div className="flex items-center justify-between bg-[#260810]/80 px-3.5 py-2.5 rounded-xl border border-[#c99846]/25">
              <div>
                <span className="text-xs font-semibold text-[#f8f1e3]/85 block">
                  Grand Total
                </span>
                <span className="text-[10px] text-[#e8c86a]">
                  Pickup from Shah Sweets &amp; Bakers Store
                </span>
              </div>
              <span className="text-xl sm:text-2xl font-black font-crest text-[#fdfaf4]">
                Rs. {cartGrandTotal.toLocaleString()}
              </span>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={openOrderConfirmationFromCart}
                disabled={isEmpty}
                className="w-full py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 fill-white text-[#25D366]" />
                <span>Order on WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#260810] hover:bg-[#380d16] text-[#e8c86a] hover:text-white border border-[#c99846]/35 font-semibold text-xs transition-all cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
