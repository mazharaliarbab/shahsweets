import { Product, WeightVariant, ResolvedOrderItem, CartItem } from '../types';
import { BRAND_ASSETS } from '../data/initialData';

/**
 * Normalize WhatsApp owner number using the existing configured number only.
 * Strips spaces, dashes, brackets, and ensures Pakistan country code 92.
 */
export function normalizeWhatsAppDigits(rawNumber?: string): string {
  const fallback = rawNumber || '03059898409';
  let digits = fallback.replace(/[^0-9]/g, '');
  if (digits.startsWith('0092')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = '92' + digits.slice(1);
  }
  return digits.length >= 10 ? digits : '923059898409';
}

/**
 * Remove only the final parenthesized Urdu script label so names like
 * "Namkeen (Salted) Biscuit (نمکین بسکٹ)" stay "Namkeen (Salted) Biscuit".
 */
export function cleanProductName(rawName: string): string {
  const trimmed = (rawName || '').trim();
  const match = trimmed.match(/^(.*)\s*\(([^()]*[\u0600-\u06FF]+[^()]*)\)$/);
  if (match && match[1].trim()) {
    return match[1].trim();
  }
  return trimmed;
}

/**
 * Convert a relative product image path (e.g. /assets/products/...) into a full absolute URL
 * so WhatsApp message links are clickable references.
 */
export function resolveAbsoluteImageUrl(imagePath?: string): string {
  const fallback = BRAND_ASSETS.categoryMithai;
  const src = (imagePath || fallback).trim();
  if (/^https?:\/\//i.test(src)) {
    return src;
  }
  if (src.startsWith('data:')) {
    return '';
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    const normalizedPath = src.startsWith('/') ? src : `/${src}`;
    return `${window.location.origin}${normalizedPath}`;
  }
  return src;
}

/**
 * Format unit pricing and quantities cleanly for KG, Pound, Piece, and custom packs.
 * Ensures e.g. Chocolate Cake (2 lbs variant x 1) displays:
 *   Price: Rs. 800/Pound
 *   Quantity: 2 Pounds
 *   Subtotal: Rs. 1,600
 * And Mix Mithai (1 kg variant x 1) displays:
 *   Price: Rs. 800/KG
 *   Quantity: 1 KG
 *   Subtotal: Rs. 800
 */
export function resolveOrderItemFromProduct(
  product: Product,
  variant: WeightVariant | null,
  quantity: number
): ResolvedOrderItem {
  const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
  const name = cleanProductName(product.name);
  const label = (variant?.label || '').trim();
  const labelLower = label.toLowerCase();
  const selectedPrice = variant ? Number(variant.price) || 0 : Number(product.price) || 0;
  const subtotal = selectedPrice * safeQty;

  let unitPrice = selectedPrice;
  let unitLabel = 'Unit';
  let quantityDisplay = `${safeQty}`;

  // Detect Pound / lb variants (e.g. "1 lb (Per Pound)", "2 lbs (Pounds)")
  const poundMatch = labelLower.match(/^(\d+(?:\.\d+)?)\s*(?:lb|lbs|pound|pounds)\b/);
  // Detect KG variants (e.g. "1 kg", "2 kg (Family Box)")
  const kgMatch = labelLower.match(/^(\d+(?:\.\d+)?)\s*kg\b/);
  // Detect gram variants (e.g. "500 g", "250 g")
  const gramMatch = labelLower.match(/^(\d+(?:\.\d+)?)\s*g\b/);
  // Detect single piece variants (e.g. "1 Piece (Each)")
  const pieceMatch = labelLower.match(/^1\s*piece\b/);

  if (poundMatch) {
    const multiplier = Number(poundMatch[1]) || 1;
    const totalPounds = multiplier * safeQty;
    unitPrice = Math.round(selectedPrice / multiplier);
    unitLabel = 'Pound';
    quantityDisplay = `${totalPounds} ${totalPounds === 1 ? 'Pound' : 'Pounds'}`;
  } else if (kgMatch) {
    const multiplier = Number(kgMatch[1]) || 1;
    const totalKg = multiplier * safeQty;
    unitPrice = Math.round(selectedPrice / multiplier);
    unitLabel = 'KG';
    quantityDisplay = `${totalKg} KG`;
  } else if (gramMatch) {
    const grams = Number(gramMatch[1]) || 500;
    unitPrice = selectedPrice;
    unitLabel = `${grams} g`;
    quantityDisplay = safeQty === 1 ? `${grams} g` : `${safeQty} x ${grams} g`;
  } else if (pieceMatch) {
    unitPrice = selectedPrice;
    unitLabel = 'Piece';
    quantityDisplay = `${safeQty} ${safeQty === 1 ? 'Piece' : 'Pieces'}`;
  } else if (label) {
    unitPrice = selectedPrice;
    unitLabel = label;
    quantityDisplay = safeQty === 1 ? label : `${safeQty} x ${label}`;
  } else {
    // No variant selected — infer unit from product description/category
    const descLower = (product.description || '').toLowerCase();
    const catLower = (product.category || '').toLowerCase();
    if (descLower.includes('per pound')) {
      unitLabel = 'Pound';
      quantityDisplay = `${safeQty} ${safeQty === 1 ? 'Pound' : 'Pounds'}`;
    } else if (catLower.includes('pastr') && !catLower.includes('cake')) {
      unitLabel = 'Piece';
      quantityDisplay = `${safeQty} ${safeQty === 1 ? 'Piece' : 'Pieces'}`;
    } else {
      unitLabel = 'KG';
      quantityDisplay = `${safeQty} KG`;
    }
  }

  const priceDisplay = `Rs. ${unitPrice.toLocaleString()}/${unitLabel}`;
  const key = `${product.id}__${variant ? variant.id : 'base'}`;

  return {
    key,
    productId: product.id,
    name,
    image: product.image || BRAND_ASSETS.categoryMithai,
    unitPrice,
    unitLabel,
    priceDisplay,
    quantityDisplay,
    subtotal,
    selectedQuantity: safeQty,
    variantLabel: label || undefined,
  };
}

/**
 * Resolve all cart items against the live products catalog so prices always
 * reflect current database values and deleted/out-of-stock products are handled cleanly.
 */
export function resolveCartItems(cart: CartItem[], products: Product[]): ResolvedOrderItem[] {
  const resolved: ResolvedOrderItem[] = [];
  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || product.availability === 'out_of_stock') continue;
    let variant: WeightVariant | null = null;
    if (item.variantId && product.hasVariants && Array.isArray(product.variants)) {
      variant = product.variants.find((v) => v.id === item.variantId) || product.variants[0] || null;
    } else if (product.hasVariants && Array.isArray(product.variants) && product.variants.length > 0) {
      variant = product.variants[0];
    }
    resolved.push(resolveOrderItemFromProduct(product, variant, item.quantity));
  }
  return resolved;
}

/**
 * Create a deterministic fingerprint for duplicate/accidental order detection.
 */
export function buildOrderFingerprint(items: ResolvedOrderItem[], customerName: string): string {
  const itemKey = items
    .map((i) => `${i.key}:${i.selectedQuantity}:${i.subtotal}`)
    .sort()
    .join('|');
  return `${customerName.trim().toLowerCase()}::${itemKey}`;
}

/**
 * Build the exact Store Pickup Only WhatsApp order message requested by the owner.
 */
export function buildWhatsAppOrderMessage(
  items: ResolvedOrderItem[],
  customerName: string,
  includeImageUrls: boolean = true
): string {
  const grandTotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const safeName = customerName.trim() || 'Customer';

  const productBlocks = items.map((item, idx) => {
    const lines = [
      `Product ${idx + 1}:`,
      `Name: ${item.name}`,
      `Price: ${item.priceDisplay}`,
      `Quantity: ${item.quantityDisplay}`,
      `Subtotal: Rs. ${item.subtotal.toLocaleString()}`,
    ];
    if (includeImageUrls) {
      const absUrl = resolveAbsoluteImageUrl(item.image);
      if (absUrl) {
        lines.push(`Image: ${absUrl}`);
      }
    }
    return lines.join('\n');
  });

  return [
    'SHAH SWEETS & BAKERS',
    'NEW CUSTOMER ORDER',
    '',
    'Order Details:',
    '',
    productBlocks.join('\n\n'),
    '',
    `Grand Total: Rs. ${grandTotal.toLocaleString()}`,
    '',
    'Order Collection: STORE PICKUP ONLY',
    `Customer Name: ${safeName}`,
    '',
    'Please confirm the availability and preparation of this order.',
    '',
    'Thank you for choosing Shah Sweets & Bakers!',
  ].join('\n');
}

/**
 * Build a properly URL-encoded wa.me click-to-chat URL using the owner's existing number.
 */
export function buildWhatsAppUrl(rawNumber: string | undefined, message: string): string {
  const cleanNumber = normalizeWhatsAppDigits(rawNumber);
  const trimmed = message.trim();
  if (!trimmed) {
    return `https://wa.me/${cleanNumber}`;
  }
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(trimmed)}`;
}

/**
 * Friendly unit string for displaying product card / modal rate (e.g. "Rs. 800/Pound").
 */
export function getUnitBadgeLabel(product: Product, variant: WeightVariant | null): string {
  return resolveOrderItemFromProduct(product, variant, 1).priceDisplay;
}
