import React, { useState } from 'react';
import { Product, WeightVariant } from '../types';
import { useStore } from '../context/StoreContext';
import { BRAND_ASSETS } from '../data/initialData';
import { getUnitBadgeLabel } from '../utils/whatsappOrder';
import { MessageCircle, Sparkles, CheckCircle2, XCircle, Clock, ShoppingBag, Check } from 'lucide-react';

interface ProductCardProps {
  product: Product;
}

// Helper: Split name into English and Urdu parts if available "English Name (اردو نام)"
const parseProductTitle = (fullName: string): { english: string; urdu: string } => {
  const match = fullName.match(/^(.*?)\s*\((.*?)\)$/);
  if (match) {
    return {
      english: match[1].trim(),
      urdu: match[2].trim(),
    };
  }
  return {
    english: fullName.trim(),
    urdu: '',
  };
};

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { setSelectedProductModal, addToCart, openOrderConfirmationDirect } = useStore();

  // If variants exist, initialize selected variant to first variant
  const [selectedVariant, setSelectedVariant] = useState<WeightVariant | null>(
    product.hasVariants && product.variants.length > 0 ? product.variants[0] : null
  );
  const [justAdded, setJustAdded] = useState(false);

  // Dynamic price based on selected variant or base price
  const currentPrice = selectedVariant ? (Number(selectedVariant.price) || 0) : (Number(product.price) || 0);
  const unitRateDisplay = getUnitBadgeLabel(product, selectedVariant);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.availability === 'out_of_stock') return;
    addToCart(product, selectedVariant, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const handleOrderNow = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.availability === 'out_of_stock') return;
    openOrderConfirmationDirect(product, selectedVariant, 1);
  };

  const { english, urdu } = parseProductTitle(product.name);

  // Default fallback image depending on category
  const getCategoryFallback = () => {
    const cat = (product.category || '').toLowerCase();
    if (cat.includes('cake') || cat.includes('pastr')) return BRAND_ASSETS.categoryCakes;
    if (cat.includes('biscuit') || cat.includes('baker') || cat.includes('savor')) return BRAND_ASSETS.categoryBakery;
    return BRAND_ASSETS.categoryMithai;
  };

  const getAvailabilityBadge = () => {
    switch (product.availability) {
      case 'in_stock':
        return (
          <span className="inline-flex items-center gap-1 text-[9px] sm:text-[11px] font-semibold text-emerald-300 bg-emerald-950/85 border border-emerald-500/40 px-1.5 sm:px-2 py-0.5 rounded-full backdrop-blur-md shadow-sm">
            <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400" />
            <span>In Stock</span>
          </span>
        );
      case 'out_of_stock':
        return (
          <span className="inline-flex items-center gap-1 text-[9px] sm:text-[11px] font-semibold text-rose-300 bg-rose-950/85 border border-rose-500/40 px-1.5 sm:px-2 py-0.5 rounded-full backdrop-blur-md shadow-sm">
            <XCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-400" />
            <span>Out of Stock</span>
          </span>
        );
      case 'pre_order':
        return (
          <span className="inline-flex items-center gap-1 text-[9px] sm:text-[11px] font-semibold text-amber-200 bg-amber-950/85 border border-amber-500/40 px-1.5 sm:px-2 py-0.5 rounded-full backdrop-blur-md shadow-sm">
            <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300" />
            <span>Pre-order</span>
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div
      id={`product-${product.id}`}
      onClick={() => setSelectedProductModal(product)}
      className="group relative flex flex-col h-full rounded-xl sm:rounded-2xl bg-[#17060a] hover:bg-[#1e080f] border border-[#c99846]/25 hover:border-[#c99846]/75 shadow-md sm:shadow-lg hover:shadow-2xl hover:shadow-[#c99846]/15 transition-all duration-300 ease-out transform hover:-translate-y-1 active:scale-[0.99] overflow-hidden cursor-pointer select-none"
    >
      {/* Product Image Section */}
      <div className="relative w-full h-28 sm:h-48 md:h-52 overflow-hidden bg-[#120407] border-b border-[#c99846]/20 shrink-0">
        <img
          src={product.image || getCategoryFallback()}
          alt={`${english} — ${product.category} at Shah Sweets and Bakers Shabqadar`}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = getCategoryFallback();
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out will-change-transform"
          loading="lazy"
          referrerPolicy="no-referrer"
        />

        {/* Subtle Bottom Media Scrim for contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#17060a] via-transparent to-black/25 pointer-events-none" />

        {/* Top Badges: Stock status & Featured tag */}
        <div className="absolute top-1.5 sm:top-2.5 left-1.5 sm:left-2.5 right-1.5 sm:right-2.5 flex items-center justify-between gap-1 pointer-events-none">
          <div>{getAvailabilityBadge()}</div>

          {product.isFeatured && (
            <span
              className="inline-flex items-center gap-0.5 sm:gap-1 bg-gradient-to-r from-[#c99846] to-[#a8792c] text-[#140508] font-bold text-[9px] sm:text-[10px] uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full shadow-md backdrop-blur-sm"
              title="Featured Delicacy"
            >
              <Sparkles className="w-2.5 h-2.5" />
              <span>Special</span>
            </span>
          )}
        </div>
      </div>

      {/* Card Body Content */}
      <div className="p-2.5 sm:p-4 flex-1 flex flex-col justify-between space-y-1.5 sm:space-y-3">
        {/* Title, Category & Urdu Name */}
        <div className="space-y-0.5 sm:space-y-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[9px] sm:text-[10px] uppercase font-bold tracking-wider text-[#c99846] truncate">
              {product.category}
            </span>
            {urdu && (
              <span
                className="text-[10px] sm:text-xs font-serif text-[#e8c86a]/90 font-medium tracking-wide truncate max-w-[70px] sm:max-w-none"
                dir="rtl"
                title={urdu}
              >
                {urdu}
              </span>
            )}
          </div>

          <h3 className="text-xs sm:text-lg font-bold font-serif-brand text-[#fdfaf4] group-hover:text-[#e8c86a] transition-colors leading-tight line-clamp-1 sm:line-clamp-none">
            {english}
          </h3>

          {product.description && (
            <p className="hidden sm:block text-xs text-[#f8f1e3]/70 line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        {/* Weight / Portion Variants */}
        <div className="pt-1 border-t border-[#c99846]/15 space-y-1.5 sm:space-y-2">
          {/* Mobile compact variant display */}
          <div className="sm:hidden flex items-center justify-between text-[9.5px] text-[#e8c86a] font-medium truncate">
            <span>Portion:</span>
            <span className="text-[#f8f1e3]/80">{selectedVariant ? selectedVariant.label : 'Standard Pack'}</span>
          </div>

          {/* Desktop full interactive variant buttons */}
          <div className="hidden sm:block">
            {product.hasVariants && product.variants && product.variants.length > 0 ? (
              <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between text-[10px] uppercase font-bold tracking-wider text-[#c99846]/80">
                  <span>Select Weight / Portion:</span>
                  {selectedVariant && (
                    <span className="text-[#f8f1e3]/60 font-medium lowercase">
                      {selectedVariant.label}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {product.variants.map((v) => {
                    const isSelected = selectedVariant?.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#c99846] text-[#140508] font-bold shadow-md ring-1 ring-[#e8c86a]'
                            : 'bg-[#22070e] text-[#f8f1e3]/80 hover:bg-[#320a15] hover:text-white border border-[#c99846]/25'
                        }`}
                        title={`Select ${v.label} - PKR ${v.price.toLocaleString()}`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-[#f8f1e3]/55 italic py-0.5">
                Standard Bakery Pack
              </div>
            )}
          </div>

          {/* Price & Total Display */}
          <div className="flex items-baseline justify-between pt-0.5 sm:pt-1">
            <span className="text-[9px] sm:text-[10px] uppercase font-bold text-[#c99846]/80 tracking-wider truncate">
              {unitRateDisplay}
            </span>
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="text-[10px] sm:text-xs text-[#c99846] font-bold">PKR</span>
              <span className="text-sm sm:text-2xl font-black font-crest text-[#fdfaf4]">
                {currentPrice.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Add to Cart & WhatsApp Order Buttons */}
          <div className="pt-1">
            {product.availability === 'out_of_stock' ? (
              <button
                type="button"
                disabled
                className="w-full py-1.5 sm:py-2.5 px-2 rounded-lg sm:rounded-xl bg-gray-800/80 text-gray-400 font-semibold text-[10px] sm:text-xs flex items-center justify-center gap-1 cursor-not-allowed border border-gray-700/60"
              >
                <XCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="truncate">Out of Stock</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className={`shrink-0 p-1.5 sm:px-3 sm:py-2.5 rounded-lg sm:rounded-xl border font-bold text-xs flex items-center justify-center gap-1 transition-all duration-200 cursor-pointer ${
                    justAdded
                      ? 'bg-[#c99846] text-[#140508] border-[#e8c86a]'
                      : 'bg-[#260810] hover:bg-[#380d16] text-[#e8c86a] border-[#c99846]/40 hover:border-[#c99846]'
                  }`}
                  title={justAdded ? 'Added to cart' : `Add ${english} to cart`}
                  aria-label={justAdded ? 'Added to cart' : `Add ${english} to cart`}
                >
                  {justAdded ? (
                    <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  ) : (
                    <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  )}
                  <span className="hidden sm:inline">{justAdded ? 'Added' : 'Add'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOrderNow}
                  className="flex-1 min-w-0 py-1.5 sm:py-2.5 px-2 rounded-lg sm:rounded-xl bg-[#25D366] hover:bg-[#20ba59] active:scale-[0.98] text-white font-bold text-[10px] sm:text-sm flex items-center justify-center gap-1 sm:gap-2 shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer"
                  title={`Order ${english} on WhatsApp`}
                >
                  <MessageCircle className="w-3 h-3 sm:w-4 sm:h-4 fill-white text-[#25D366] shrink-0" />
                  <span className="truncate">Order on WhatsApp</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
