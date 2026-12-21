import React, { createContext, useContext, useState, useEffect } from 'react';
import { Product, Category, SpecialOffer, BusinessSettings, CartItem, PendingOrder, ResolvedOrderItem, WeightVariant } from '../types';
import { INITIAL_PRODUCTS, INITIAL_CATEGORIES, INITIAL_OFFERS, INITIAL_SETTINGS, BRAND_ASSETS } from '../data/initialData';
import {
  buildOrderFingerprint,
  normalizeWhatsAppDigits,
  resolveCartItems,
  resolveOrderItemFromProduct,
} from '../utils/whatsappOrder';

const STORAGE_KEYS = {
  PRODUCTS: 'shah_sweets_products_v6',
  CATEGORIES: 'shah_sweets_categories_v1',
  OFFERS: 'shah_sweets_offers_v1',
  SETTINGS: 'shah_sweets_settings_v1',
  AUTH: 'shah_sweets_admin_auth_v1',
  CART: 'shah_sweets_cart_v1',
  CUSTOMER_NAME: 'shah_sweets_customer_name_v1',
};

const OLD_PRODUCT_IDS = new Set([
  'prod-gulab-jamun',
  'prod-pistachio-barfi',
  'prod-cham-cham',
  'prod-gold-celebration-cake',
  'prod-chocolate-fudge-cake',
  'prod-nan-khatai',
  'prod-puff-patties',
  'prod-tea-rusks',
]);

const isOldProduct = (p: Product | { id?: string; name?: string }): boolean => {
  if (p.id && OLD_PRODUCT_IDS.has(p.id)) return true;
  const n = (p.name || '').toLowerCase();
  if (
    n.includes('gulab jamun') ||
    n.includes('pistachio barfi') ||
    n.includes('cham cham') ||
    n.includes('celebration cake') ||
    n.includes('fudge cake') ||
    n.includes('nan khatai') ||
    n.includes('puff patties') ||
    n.includes('tea rusks') ||
    n.includes('saffron & pistachio')
  ) {
    return true;
  }
  return false;
};

interface StoreContextType {
  products: Product[];
  categories: Category[];
  offers: SpecialOffer[];
  settings: BusinessSettings;
  isAdmin: boolean;
  activeNav: string;
  setActiveNav: (nav: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedProductModal: Product | null;
  setSelectedProductModal: (prod: Product | null) => void;
  isWhatsAppNoticeOpen: boolean;
  setIsWhatsAppNoticeOpen: (open: boolean) => void;
  pendingOrderSummary: { text: string; productTitle: string } | null;
  setPendingOrderSummary: (val: { text: string; productTitle: string } | null) => void;

  // Cart & Store Pickup WhatsApp Ordering
  cart: CartItem[];
  resolvedCartItems: ResolvedOrderItem[];
  cartItemCount: number;
  cartGrandTotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  pendingOrder: PendingOrder | null;
  customerName: string;
  setCustomerName: (name: string) => void;
  addToCart: (product: Product, variant: WeightVariant | null, quantity?: number) => void;
  updateCartItemQuantity: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  openOrderConfirmationFromCart: () => boolean;
  openOrderConfirmationDirect: (product: Product, variant: WeightVariant | null, quantity?: number) => boolean;
  closeOrderConfirmation: (returnToCart?: boolean) => void;

  // Actions
  addProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  
  addCategory: (cat: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, updates: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  addOffer: (offer: Omit<SpecialOffer, 'id'>) => void;
  updateOffer: (id: string, updates: Partial<SpecialOffer>) => void;
  deleteOffer: (id: string) => void;

  updateSettings: (updates: Partial<BusinessSettings>) => void;
  loginAdmin: (password: string) => boolean;
  logoutAdmin: () => void;
  resetToDefaults: () => void;
  createWhatsAppLink: (
    product?: Product,
    variantLabel?: string,
    variantPrice?: number,
    quantity?: number,
    customMessage?: string
  ) => {
    isConfigured: boolean;
    cleanNumber: string;
    url: string;
    encodedMessage: string;
    rawMessage: string;
  };
  canGoBack: boolean;
  goBack: () => void;
  syncRequestedProducts: () => { addedCount: number; existingCount: number };
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const normalizeAssetUrl = (url?: string): string => {
  if (!url) return BRAND_ASSETS.categoryMithai;
  if (url.startsWith('/assets/products/')) return url;
  if (url.includes('category_mithai')) return BRAND_ASSETS.categoryMithai;
  if (url.includes('category_cakes')) return BRAND_ASSETS.categoryCakes;
  if (url.includes('category_bakery')) return BRAND_ASSETS.categoryBakery;
  if (url.includes('hero_sweets_banner')) return BRAND_ASSETS.heroBanner;
  if (url.includes('shah_sweets_logo')) return BRAND_ASSETS.logo;
  return url;
};

// Normalize names for fuzzy duplicate detection (stripping Urdu in parenthesis and punctuation)
const normalizeNameForMatching = (name: string): string => {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
};

// Duplicate-safe merger: adds only products that do not already exist in the database and filters old products
const mergeProductsWithDefaults = (existingList: Product[], canonicalList: Product[]): Product[] => {
  const result: Product[] = existingList.filter((p) => !isOldProduct(p));
  
  for (const canonical of canonicalList) {
    if (isOldProduct(canonical)) continue;
    const canonicalKey = normalizeNameForMatching(canonical.name);
    const existingIndex = result.findIndex((p) => {
      if (p.id === canonical.id) return true;
      const existingKey = normalizeNameForMatching(p.name);
      return existingKey === canonicalKey || (canonicalKey.length >= 5 && existingKey.includes(canonicalKey));
    });

    if (existingIndex === -1) {
      result.push(canonical);
    } else {
      // If product has old generic category image or missing image, upgrade to its specific image
      const cur = result[existingIndex];
      if (
        !cur.image ||
        cur.image.includes('category_') ||
        cur.image === BRAND_ASSETS.categoryBakery ||
        cur.image === BRAND_ASSETS.categoryCakes ||
        cur.image === BRAND_ASSETS.categoryMithai
      ) {
        result[existingIndex] = { ...cur, image: canonical.image };
      }
    }
  }

  return result;
};

// Category merger: ensures all required categories exist without removing or altering others
const mergeCategoriesWithDefaults = (existingList: Category[], canonicalList: Category[]): Category[] => {
  const result: Category[] = [...existingList];
  for (const canonical of canonicalList) {
    const exists = result.some(
      (c) => c.id === canonical.id || c.name.toLowerCase() === canonical.name.toLowerCase()
    );
    if (!exists) {
      result.push(canonical);
    }
  }
  return result;
};

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const OFFICIAL_PRICE_LIST_IDS = new Set([
    'prod-mix-mathai',
    'prod-rasbhula-rasgulla',
    'prod-ansa-jalebi',
    'prod-kua-mathai',
    'prod-simple-bakery-biscuit',
    'prod-coconut-biscuit',
    'prod-sugar-free-mix-biscuit',
    'prod-fruit-cake',
    'prod-dry-cake',
    'prod-pineapple-cake',
    'prod-chocolate-cake',
  ]);

  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const savedV6 = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      if (savedV6) {
        const parsed = JSON.parse(savedV6);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const mapped = parsed
            .filter((p: any) => !isOldProduct(p))
            .map((p: any) => ({
              ...p,
              price: Number(p.price) || 0,
              image: normalizeAssetUrl(p.image),
              variants: Array.isArray(p.variants) ? p.variants : [],
              hasVariants: Boolean(p.hasVariants),
              availability: p.availability || 'in_stock',
            }));
          return mergeProductsWithDefaults(mapped, INITIAL_PRODUCTS);
        }
      }

      // Migrate any previous cached catalog (v5/v4/v3) into v6:
      // - Keep all unrelated existing products untouched
      // - Update ONLY price & unit variants of the 11 products matched by the official price list
      // - Add all 13 new products via mergeProductsWithDefaults without duplicates
      const legacyKey = ['shah_sweets_products_v5', 'shah_sweets_products_v4', 'shah_sweets_products_v3'].find((k) =>
        Boolean(localStorage.getItem(k))
      );
      if (legacyKey) {
        const rawLegacy = localStorage.getItem(legacyKey);
        ['shah_sweets_products_v1', 'shah_sweets_products_v2', 'shah_sweets_products_v3', 'shah_sweets_products_v4', 'shah_sweets_products_v5'].forEach(
          (k) => localStorage.removeItem(k)
        );
        if (rawLegacy) {
          const parsedLegacy = JSON.parse(rawLegacy);
          if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
            const canonicalById = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
            const migrated = parsedLegacy
              .filter((p: any) => !isOldProduct(p))
              .map((p: any) => {
                const canonical = canonicalById.get(p.id);
                if (canonical && OFFICIAL_PRICE_LIST_IDS.has(p.id)) {
                  return {
                    ...p,
                    price: canonical.price,
                    hasVariants: canonical.hasVariants,
                    variants: canonical.variants,
                    image: normalizeAssetUrl(p.image),
                    availability: p.availability || 'in_stock',
                  };
                }
                return {
                  ...p,
                  price: Number(p.price) || 0,
                  image: normalizeAssetUrl(p.image),
                  variants: Array.isArray(p.variants) ? p.variants : [],
                  hasVariants: Boolean(p.hasVariants),
                  availability: p.availability || 'in_stock',
                };
              });
            return mergeProductsWithDefaults(migrated, INITIAL_PRODUCTS);
          }
        }
      }

      return INITIAL_PRODUCTS;
    } catch {
      return INITIAL_PRODUCTS;
    }
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const mapped = parsed.map((c: any) => ({
            ...c,
            image: normalizeAssetUrl(c.image),
          }));
          return mergeCategoriesWithDefaults(mapped, INITIAL_CATEGORIES);
        }
      }
      return INITIAL_CATEGORIES;
    } catch {
      return INITIAL_CATEGORIES;
    }
  });

  const [offers, setOffers] = useState<SpecialOffer[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.OFFERS);
      return saved ? JSON.parse(saved) : INITIAL_OFFERS;
    } catch {
      return INITIAL_OFFERS;
    }
  });

  const [settings, setSettings] = useState<BusinessSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...INITIAL_SETTINGS,
          ...parsed,
          location: parsed.location && parsed.location.includes('Peshawar Road') ? parsed.location : INITIAL_SETTINGS.location,
          address: parsed.address || INITIAL_SETTINGS.address,
          googleMapsQueryUrl: parsed.googleMapsQueryUrl && parsed.googleMapsQueryUrl.includes('destination=') ? parsed.googleMapsQueryUrl : INITIAL_SETTINGS.googleMapsQueryUrl,
          googleMapsPlaceUrl: parsed.googleMapsPlaceUrl || INITIAL_SETTINGS.googleMapsPlaceUrl,
          whatsAppNumber: (parsed.whatsAppNumber && parsed.whatsAppNumber.length >= 7) ? parsed.whatsAppNumber : INITIAL_SETTINGS.whatsAppNumber,
          phoneNumber: (parsed.phoneNumber && parsed.phoneNumber.length >= 7) ? parsed.phoneNumber : INITIAL_SETTINGS.phoneNumber,
          phoneConfigured: true,
        };
      }
      return INITIAL_SETTINGS;
    } catch {
      return INITIAL_SETTINGS;
    }
  });

  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.AUTH) === 'true';
    } catch {
      return false;
    }
  });

  const getPathForRoute = (nav: string, cat?: string): string => {
    if (nav === 'admin') return '/admin';
    if (nav === 'about') return '/about';
    if (nav === 'locations' || nav === 'location' || nav === 'contact') return '/location';
    const catLower = (cat || '').trim().toLowerCase();
    if (nav === 'sweets' || catLower.includes('mithai')) return '/sweets';
    if (nav === 'cakes' || catLower.includes('cake') || catLower.includes('pastr')) return '/cakes';
    if (nav === 'bakery' || catLower.includes('bakery') || catLower.includes('savor')) return '/bakery';
    if (nav === 'products' || nav === 'chocolates') return '/products';
    return '/';
  };

  const getInitialRouteState = (): { nav: string; category: string; scrollTarget?: string } => {
    if (typeof window === 'undefined') return { nav: 'home', category: 'all' };
    const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    if (pathname === '/admin') return { nav: 'admin', category: 'all' };
    if (pathname === '/sweets') return { nav: 'sweets', category: 'Traditional Mithai', scrollTarget: 'products' };
    if (pathname === '/cakes') return { nav: 'cakes', category: 'Cakes & Pastries', scrollTarget: 'products' };
    if (pathname === '/bakery') return { nav: 'bakery', category: 'Fresh Bakery & Savories', scrollTarget: 'products' };
    if (pathname === '/products') return { nav: 'products', category: 'all', scrollTarget: 'products' };
    if (pathname === '/about') return { nav: 'about', category: 'all', scrollTarget: 'about' };
    if (pathname === '/location' || pathname === '/contact') return { nav: 'locations', category: 'all', scrollTarget: 'location' };
    return { nav: 'home', category: 'all' };
  };

  const initialRoute = React.useMemo(() => getInitialRouteState(), []);

  const [activeNav, setActiveNavState] = useState<string>(initialRoute.nav);
  const [selectedCategory, setSelectedCategoryState] = useState<string>(initialRoute.category);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProductModal, setSelectedProductModalState] = useState<Product | null>(null);
  const [isWhatsAppNoticeOpen, setIsWhatsAppNoticeOpen] = useState<boolean>(false);
  const [pendingOrderSummary, setPendingOrderSummary] = useState<{ text: string; productTitle: string } | null>(null);

  // Shopping Cart (persisted in localStorage, prices always resolved live from products)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CART);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((item: any) => item && typeof item.productId === 'string' && Number(item.quantity) >= 1)
            .map((item: any) => ({
              key: typeof item.key === 'string' ? item.key : `${item.productId}__${item.variantId || 'base'}`,
              productId: item.productId,
              variantId: item.variantId || null,
              variantLabel: typeof item.variantLabel === 'string' ? item.variantLabel : undefined,
              quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
            }));
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  const [customerName, setCustomerName] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CUSTOMER_NAME) || '';
    } catch {
      return '';
    }
  });

  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(null);

  useEffect(() => {
    if (initialRoute.scrollTarget && typeof window !== 'undefined') {
      setTimeout(() => {
        const el = document.getElementById(initialRoute.scrollTarget!);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 150);
    }
  }, []);

  interface NavSnapshot {
    nav: string;
    category: string;
    search: string;
    scrollY: number;
  }
  const [navHistory, setNavHistory] = useState<NavSnapshot[]>([]);
  const isBackInProgressRef = React.useRef(false);

  const setActiveNav = (nav: string) => {
    if (!isBackInProgressRef.current && nav !== activeNav) {
      setNavHistory((prev) => [
        ...prev,
        {
          nav: activeNav,
          category: selectedCategory,
          search: searchQuery,
          scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
        },
      ]);
      try {
        const nextPath = getPathForRoute(nav, nav === 'home' ? 'all' : selectedCategory);
        window.history.pushState({ nav, category: selectedCategory }, '', nextPath);
      } catch (e) {
        // ignore
      }
    }
    setActiveNavState(nav);
  };

  const setSelectedCategory = (cat: string) => {
    if (!isBackInProgressRef.current && cat !== selectedCategory) {
      setNavHistory((prev) => [
        ...prev,
        {
          nav: activeNav,
          category: selectedCategory,
          search: searchQuery,
          scrollY: typeof window !== 'undefined' ? window.scrollY : 0,
        },
      ]);
      try {
        const nextPath = getPathForRoute(cat === 'all' ? 'products' : '', cat);
        window.history.pushState({ nav: activeNav, category: cat }, '', nextPath);
      } catch (e) {
        // ignore
      }
    }
    setSelectedCategoryState(cat);
  };

  const lastScrollYRef = React.useRef<number>(0);

  const setSelectedProductModal = (prod: Product | null) => {
    if (!isBackInProgressRef.current) {
      if (prod) {
        if (typeof window !== 'undefined') {
          lastScrollYRef.current = window.scrollY;
        }
        try {
          window.history.pushState({ productModal: prod.id }, '', `#view-${prod.id}`);
        } catch (e) {
          // ignore
        }
      }
    }
    setSelectedProductModalState(prod);
  };

  const canGoBack =
    Boolean(selectedProductModal) ||
    isWhatsAppNoticeOpen ||
    activeNav !== 'home' ||
    selectedCategory !== 'all' ||
    Boolean(searchQuery) ||
    navHistory.length > 0;

  const goBack = (isFromPopState = false) => {
    // 1. If product modal is open, close it and restore scroll position
    if (selectedProductModal) {
      const closedProductId = selectedProductModal.id;
      const targetScroll = lastScrollYRef.current;
      setSelectedProductModalState(null);
      if (!isFromPopState && window.location.hash.startsWith('#view-')) {
        try {
          window.history.back();
        } catch (e) {}
      }
      setTimeout(() => {
        const el = document.getElementById(`product-${closedProductId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'auto', block: 'nearest' });
        } else if (typeof window !== 'undefined') {
          window.scrollTo({ top: targetScroll, behavior: 'auto' });
        }
      }, 20);
      return;
    }

    // 2. If WhatsApp notice dialog is open, close it
    if (isWhatsAppNoticeOpen) {
      setIsWhatsAppNoticeOpen(false);
      return;
    }

    // 3. If in Admin, return to public store
    if (activeNav === 'admin') {
      setActiveNav('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 4. If search query is active, clear it
    if (searchQuery) {
      setSearchQuery('');
      return;
    }

    // 5. If category filter is active, reset to 'all'
    if (selectedCategory !== 'all') {
      setSelectedCategoryState('all');
      return;
    }

    // 6. If history stack has previous pages/views, restore previous
    if (navHistory.length > 0) {
      isBackInProgressRef.current = true;
      const prev = navHistory[navHistory.length - 1];
      setNavHistory((stack) => stack.slice(0, -1));
      setActiveNavState(prev.nav);
      setSelectedCategoryState(prev.category);
      setSearchQuery(prev.search);
      if (typeof window !== 'undefined' && prev.scrollY !== undefined) {
        window.scrollTo({ top: prev.scrollY, behavior: 'smooth' });
      }
      setTimeout(() => {
        isBackInProgressRef.current = false;
      }, 60);
      return;
    }

    // 7. Otherwise trigger standard browser history back
    if (!isFromPopState && window.history.length > 1) {
      window.history.back();
    } else {
      setActiveNavState('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Sync with browser native back button (popstate event)
  useEffect(() => {
    const handlePopState = () => {
      goBack(true);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  });

  // Sync state to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    } catch (e) {
      console.error('Failed to save products', e);
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    } catch (e) {
      console.error('Failed to save categories', e);
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OFFERS, JSON.stringify(offers));
    } catch (e) {
      console.error('Failed to save offers', e);
    }
  }, [offers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save settings', e);
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
    } catch (e) {
      console.error('Failed to save cart', e);
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOMER_NAME, customerName);
    } catch (e) {
      console.error('Failed to save customer name', e);
    }
  }, [customerName]);

  // Derived live cart values (always calculated from current products catalog)
  const resolvedCartItems = React.useMemo(() => resolveCartItems(cart, products), [cart, products]);
  const cartItemCount = React.useMemo(
    () => resolvedCartItems.reduce((sum, item) => sum + item.selectedQuantity, 0),
    [resolvedCartItems]
  );
  const cartGrandTotal = React.useMemo(
    () => resolvedCartItems.reduce((sum, item) => sum + item.subtotal, 0),
    [resolvedCartItems]
  );

  // Cart & Order Confirmation Actions
  const addToCart = (product: Product, variant: WeightVariant | null, quantity: number = 1) => {
    if (!product || product.availability === 'out_of_stock') return;
    const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
    const effectiveVariant =
      variant ||
      (product.hasVariants && Array.isArray(product.variants) && product.variants.length > 0
        ? product.variants[0]
        : null);
    const key = `${product.id}__${effectiveVariant ? effectiveVariant.id : 'base'}`;

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx !== -1) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + safeQty,
        };
        return updated;
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          variantId: effectiveVariant ? effectiveVariant.id : null,
          variantLabel: effectiveVariant?.label,
          quantity: safeQty,
        },
      ];
    });
  };

  const updateCartItemQuantity = (key: string, quantity: number) => {
    const safeQty = Math.floor(Number(quantity) || 0);
    if (safeQty <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: Math.min(99, safeQty) } : item))
    );
  };

  const removeFromCart = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const clearCart = () => {
    setCart([]);
  };

  const openOrderConfirmationFromCart = (): boolean => {
    if (resolvedCartItems.length === 0 || cartGrandTotal <= 0) {
      return false;
    }
    setPendingOrder({
      source: 'cart',
      items: resolvedCartItems,
      grandTotal: cartGrandTotal,
      fingerprint: buildOrderFingerprint(resolvedCartItems, customerName),
    });
    setIsCartOpen(false);
    return true;
  };

  const openOrderConfirmationDirect = (
    product: Product,
    variant: WeightVariant | null,
    quantity: number = 1
  ): boolean => {
    if (!product || product.availability === 'out_of_stock') return false;
    const effectiveVariant =
      variant ||
      (product.hasVariants && Array.isArray(product.variants) && product.variants.length > 0
        ? product.variants[0]
        : null);
    const resolvedItem = resolveOrderItemFromProduct(product, effectiveVariant, quantity);
    if (resolvedItem.subtotal <= 0) return false;

    setSelectedProductModalState(null);
    setPendingOrder({
      source: 'direct',
      items: [resolvedItem],
      grandTotal: resolvedItem.subtotal,
      fingerprint: buildOrderFingerprint([resolvedItem], customerName),
    });
    return true;
  };

  const closeOrderConfirmation = (returnToCart: boolean = false) => {
    const shouldReturn = returnToCart && pendingOrder?.source === 'cart';
    setPendingOrder(null);
    if (shouldReturn) {
      setIsCartOpen(true);
    }
  };

  // Product actions
  const addProduct = (newProd: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => {
    const id = `prod-${Date.now()}`;
    const product: Product = {
      ...newProd,
      id,
      price: Number(newProd.price) || 0,
      image: normalizeAssetUrl(newProd.image?.trim()),
      variants: Array.isArray(newProd.variants) ? newProd.variants : [],
      hasVariants: Boolean(newProd.hasVariants && newProd.variants && newProd.variants.length > 0),
      availability: newProd.availability || 'in_stock',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setProducts((prev) => [product, ...prev]);
  };

  const updateProduct = (id: string, updates: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              ...updates,
              price: updates.price !== undefined ? (Number(updates.price) || 0) : item.price,
              image: updates.image !== undefined ? (updates.image?.trim() || item.image) : item.image,
              variants: updates.variants !== undefined ? (Array.isArray(updates.variants) ? updates.variants : []) : item.variants,
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((item) => item.id !== id));
  };

  // Category actions
  const addCategory = (newCat: Omit<Category, 'id'>) => {
    const id = `cat-${Date.now()}`;
    setCategories((prev) => [...prev, { ...newCat, id }]);
  };

  const updateCategory = (id: string, updates: Partial<Category>) => {
    setCategories((prev) =>
      prev.map((cat) => (cat.id === id ? { ...cat, ...updates } : cat))
    );
  };

  const deleteCategory = (id: string) => {
    setCategories((prev) => prev.filter((cat) => cat.id !== id));
  };

  // Offer actions
  const addOffer = (newOffer: Omit<SpecialOffer, 'id'>) => {
    const id = `offer-${Date.now()}`;
    setOffers((prev) => [...prev, { ...newOffer, id }]);
  };

  const updateOffer = (id: string, updates: Partial<SpecialOffer>) => {
    setOffers((prev) =>
      prev.map((off) => (off.id === id ? { ...off, ...updates } : off))
    );
  };

  const deleteOffer = (id: string) => {
    setOffers((prev) => prev.filter((off) => off.id !== id));
  };

  // Settings
  const updateSettings = (updates: Partial<BusinessSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  };

  // Admin Auth
  const loginAdmin = (password: string): boolean => {
    // Default master pass key is 'shah1234' or saved password
    const validPassword = settings.adminPasswordHash || 'shah1234';
    if (password === validPassword) {
      setIsAdmin(true);
      try {
        localStorage.setItem(STORAGE_KEYS.AUTH, 'true');
      } catch (e) {
        console.error(e);
      }
      return true;
    }
    return false;
  };

  const logoutAdmin = () => {
    setIsAdmin(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
    } catch (e) {
      console.error(e);
    }
  };

  const resetToDefaults = () => {
    setProducts(INITIAL_PRODUCTS);
    setCategories(INITIAL_CATEGORIES);
    setOffers(INITIAL_OFFERS);
    setSettings(INITIAL_SETTINGS);
  };

  // WhatsApp order builder
  const createWhatsAppLink = (
    product?: Product,
    variantLabel?: string,
    variantPrice?: number,
    quantity: number = 1,
    customMessage?: string
  ) => {
    // Exact business WhatsApp number with country code, without +, spaces, brackets, or hyphens
    const cleanNumber = normalizeWhatsAppDigits(settings.whatsAppNumber);

    let rawMessage = customMessage || '';

    if (product) {
      // Clean English product name: remove Urdu script in parentheses if present (e.g. "Fruit Cake (فروٹ کیک)" -> "Fruit Cake")
      const cleanName = product.name.replace(/\s*\([\u0600-\u06FF\s/—\-]+\)$/g, '').trim() || product.name.trim();

      // Determine selected weight, portion, or quantity option
      const weightText =
        variantLabel ||
        (product.hasVariants && product.variants && product.variants.length > 0
          ? product.variants[0].label
          : 'Standard');

      const singlePrice = variantPrice !== undefined ? variantPrice : product.price;
      const totalCost = singlePrice * (quantity || 1);

      // Direct, clean WhatsApp format requested:
      // Product: [Selected Product Name]
      // Weight: [Selected Weight / Portion]
      // Price: PKR [Total Calculated Price]
      rawMessage = `Product: ${cleanName}\nWeight: ${weightText}\nPrice: PKR ${totalCost.toLocaleString()}`;
    }

    const encodedMessage = encodeURIComponent(rawMessage.trim());
    const url = rawMessage.trim()
      ? `https://wa.me/${cleanNumber}?text=${encodedMessage}`
      : `https://wa.me/${cleanNumber}`;

    return {
      isConfigured: true,
      cleanNumber,
      url,
      encodedMessage,
      rawMessage,
    };
  };

  const syncRequestedProducts = () => {
    let addedCount = 0;
    setProducts((current) => {
      const merged = mergeProductsWithDefaults(current, INITIAL_PRODUCTS);
      addedCount = merged.length - current.length;
      return merged;
    });
    setCategories((current) => mergeCategoriesWithDefaults(current, INITIAL_CATEGORIES));
    return { addedCount, existingCount: products.length };
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        offers,
        settings,
        isAdmin,
        activeNav,
        setActiveNav,
        selectedCategory,
        setSelectedCategory,
        searchQuery,
        setSearchQuery,
        selectedProductModal,
        setSelectedProductModal,
        isWhatsAppNoticeOpen,
        setIsWhatsAppNoticeOpen,
        pendingOrderSummary,
        setPendingOrderSummary,
        cart,
        resolvedCartItems,
        cartItemCount,
        cartGrandTotal,
        isCartOpen,
        setIsCartOpen,
        pendingOrder,
        customerName,
        setCustomerName,
        addToCart,
        updateCartItemQuantity,
        removeFromCart,
        clearCart,
        openOrderConfirmationFromCart,
        openOrderConfirmationDirect,
        closeOrderConfirmation,
        addProduct,
        updateProduct,
        deleteProduct,
        addCategory,
        updateCategory,
        deleteCategory,
        addOffer,
        updateOffer,
        deleteOffer,
        updateSettings,
        loginAdmin,
        logoutAdmin,
        resetToDefaults,
        createWhatsAppLink,
        canGoBack,
        goBack,
        syncRequestedProducts,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
