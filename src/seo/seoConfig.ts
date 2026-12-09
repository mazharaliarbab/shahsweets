import { Product } from '../types';

export interface RouteSeoMetadata {
  path: string;
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  robots: string;
}

export const SITE_BASE_URL = 'https://shahsweets.vercel.app';
export const DEFAULT_OG_IMAGE = `${SITE_BASE_URL}/src/assets/images/hero_sweets_banner_1792472731048.jpg`;

export const ROUTE_SEO_MAP: Record<string, RouteSeoMetadata> = {
  home: {
    path: '/',
    title: 'Shah Sweets and Bakers | Mithai, Cakes & Bakery Shabqadar',
    description:
      'Visit Shah Sweets and Bakers on Peshawar Road Shabqadar for fresh Pakistani mithai, celebration cakes, pastries, and crispy bakery biscuits. Order via WhatsApp.',
    keywords:
      'Shah Sweets and Bakers, Shabqadar bakery, sweets in Shabqadar, Peshawar Road Shabqadar bakery, Pakistani mithai, fresh cakes Shabqadar, bakery biscuits Pakistan',
    canonical: `${SITE_BASE_URL}/`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  sweets: {
    path: '/sweets',
    title: 'Traditional Mithai & Fresh Sweets | Shah Sweets Shabqadar',
    description:
      'Order authentic Pakistani mithai in Shabqadar including Mix Mathai, Rasgulla, Ansa Jalebi, Kua Mathai, and Khai Wajaat made daily with pure khoya and desi ghee.',
    keywords:
      'Pakistani mithai Shabqadar, Mix Mathai, Rasgulla, Ansa Jalebi, Kua Mathai, Khai Wajaat, desi ghee sweets Shabqadar, Shah Sweets and Bakers',
    canonical: `${SITE_BASE_URL}/sweets`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  cakes: {
    path: '/cakes',
    title: 'Fresh Celebration Cakes & Pastries | Shah Sweets Shabqadar',
    description:
      'Explore freshly baked Fruit Cake, Dry Cake, Pineapple Cake, Chocolate Cake, and creamy pastries in Shabqadar at Shah Sweets and Bakers. Daily fresh batches.',
    keywords:
      'birthday cakes Shabqadar, fresh cakes Peshawar Road, Chocolate Cake, Pineapple Cake, Fruit Cake, Dry Cake, pastries Shabqadar, Shah Sweets and Bakers',
    canonical: `${SITE_BASE_URL}/cakes`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  bakery: {
    path: '/bakery',
    title: 'Fresh Bakery Biscuits & Dry Fruit Cookies | Shah Sweets',
    description:
      'Shop oven-fresh Almond, Cashew, Coconut, Namkeen, Sugar-Free, and Mix Dry Fruit bakery biscuits baked daily at Shah Sweets and Bakers on Peshawar Road Shabqadar.',
    keywords:
      'bakery biscuits Shabqadar, Almond Biscuit, Cashew Biscuit, Coconut Biscuit, Namkeen Biscuit, Sugar-Free Biscuit, dry fruit cookies Shabqadar',
    canonical: `${SITE_BASE_URL}/bakery`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  products: {
    path: '/products',
    title: 'Complete Sweets, Cakes & Bakery Menu | Shah Sweets Shabqadar',
    description:
      'Browse the complete menu and PKR prices at Shah Sweets and Bakers Shabqadar: traditional mithai, birthday cakes, fresh pastries, and gourmet bakery biscuits.',
    keywords:
      'Shah Sweets menu, Shabqadar bakery prices, mithai rates PKR, fresh cakes menu Shabqadar, bakery biscuits price list',
    canonical: `${SITE_BASE_URL}/products`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  about: {
    path: '/about',
    title: 'About Shah Sweets and Bakers | Peshawar Road, Shabqadar',
    description:
      'Learn about Shah Sweets and Bakers on Peshawar Road Shabqadar. Crafted daily with pure khoya, desi ghee, and traditional recipes. Open daily 6 AM to 10 PM.',
    keywords:
      'About Shah Sweets and Bakers, Shabqadar sweet shop, pure khoya mithai, Peshawar Road Shabqadar, Saeed Abdullah Shah',
    canonical: `${SITE_BASE_URL}/about`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  location: {
    path: '/location',
    title: 'Location, Timings & Contact | Shah Sweets & Bakers Shabqadar',
    description:
      'Find Shah Sweets and Bakers at Peshawar Road Shabqadar (25000). Open daily 6:00 AM to 10:00 PM. Call or WhatsApp 0305-9898409 for directions and fresh orders.',
    keywords:
      'Shah Sweets contact number, Shah Sweets Shabqadar location, bakery near me Shabqadar, Peshawar Road Shabqadar 25000, 03059898409',
    canonical: `${SITE_BASE_URL}/location`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  },
  admin: {
    path: '/admin',
    title: 'Admin Portal | Shah Sweets and Bakers',
    description: 'Store administration portal for Shah Sweets and Bakers.',
    keywords: 'Shah Sweets Admin',
    canonical: `${SITE_BASE_URL}/admin`,
    robots: 'noindex, nofollow',
  },
};

export function resolveSeoKeyFromState(activeNav: string, selectedCategory: string): string {
  if (activeNav === 'admin') return 'admin';
  if (activeNav === 'about') return 'about';
  if (activeNav === 'locations' || activeNav === 'location' || activeNav === 'contact') return 'location';

  const catLower = (selectedCategory || '').trim().toLowerCase();
  if (activeNav === 'sweets' || catLower.includes('mithai')) return 'sweets';
  if (activeNav === 'cakes' || catLower.includes('cake') || catLower.includes('pastr')) return 'cakes';
  if (activeNav === 'bakery' || catLower.includes('bakery') || catLower.includes('savor')) return 'bakery';
  if (activeNav === 'products' || activeNav === 'chocolates') return 'products';

  return 'home';
}

export function buildProductSeo(product: Product): RouteSeoMetadata {
  const cleanName =
    product.name.replace(/\s*\([\u0600-\u06FF\s/—\-]+\)$/g, '').trim() || product.name.trim();
  const rawPrice = Number(product.price) || 0;
  const variantText =
    product.hasVariants && product.variants && product.variants.length > 0
      ? ` (${product.variants.map((v) => `${v.label} PKR ${v.price.toLocaleString()}`).join(', ')})`
      : '';

  const title = `${cleanName} — PKR ${rawPrice.toLocaleString()} | Shah Sweets Shabqadar`;
  const description = `${cleanName} at Shah Sweets and Bakers Shabqadar${variantText}. ${
    product.description || 'Prepared fresh daily on Peshawar Road Shabqadar.'
  }`.slice(0, 160);

  return {
    path: `/products#${product.id}`,
    title: title.length > 65 ? `${cleanName} | Shah Sweets and Bakers Shabqadar` : title,
    description,
    keywords: `${cleanName}, ${product.category}, Shah Sweets and Bakers, Shabqadar bakery, Peshawar Road Shabqadar`,
    canonical: `${SITE_BASE_URL}/products`,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  };
}
