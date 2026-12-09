import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import {
  ROUTE_SEO_MAP,
  SITE_BASE_URL,
  DEFAULT_OG_IMAGE,
  resolveSeoKeyFromState,
  buildProductSeo,
} from '../seo/seoConfig';

const setMetaTag = (attrName: 'name' | 'property', attrValue: string, content: string) => {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attrName, attrValue);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
};

const setCanonicalLink = (href: string) => {
  if (typeof document === 'undefined') return;
  let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
};

export const SeoHead: React.FC = () => {
  const { activeNav, selectedCategory, selectedProductModal, products } = useStore();

  useEffect(() => {
    const seoKey = resolveSeoKeyFromState(activeNav, selectedCategory);
    const meta = selectedProductModal
      ? buildProductSeo(selectedProductModal)
      : ROUTE_SEO_MAP[seoKey] || ROUTE_SEO_MAP.home;

    document.title = meta.title;
    setMetaTag('name', 'description', meta.description);
    setMetaTag('name', 'keywords', meta.keywords);
    setMetaTag('name', 'robots', meta.robots);
    setCanonicalLink(meta.canonical);

    setMetaTag('property', 'og:title', meta.title);
    setMetaTag('property', 'og:description', meta.description);
    setMetaTag('property', 'og:url', meta.canonical);
    setMetaTag('name', 'twitter:title', meta.title);
    setMetaTag('name', 'twitter:description', meta.description);

    // Update og:image if viewing a product with a local image
    const productImg =
      selectedProductModal?.image && selectedProductModal.image.startsWith('/')
        ? `${SITE_BASE_URL}${selectedProductModal.image}`
        : DEFAULT_OG_IMAGE;
    setMetaTag('property', 'og:image', productImg);
    setMetaTag('name', 'twitter:image', productImg);

    // Inject dynamic Product JSON-LD when viewing a product detail modal
    const dynamicScriptId = 'dynamic-product-jsonld';
    const existingScript = document.getElementById(dynamicScriptId);

    if (selectedProductModal) {
      const cleanName =
        selectedProductModal.name.replace(/\s*\([\u0600-\u06FF\s/—\-]+\)$/g, '').trim() ||
        selectedProductModal.name.trim();
      const prices =
        selectedProductModal.hasVariants && selectedProductModal.variants?.length
          ? selectedProductModal.variants.map((v) => Number(v.price) || 0)
          : [Number(selectedProductModal.price) || 0];
      const lowPrice = Math.min(...prices);
      const highPrice = Math.max(...prices);
      const availabilityUrl =
        selectedProductModal.availability === 'out_of_stock'
          ? 'https://schema.org/OutOfStock'
          : selectedProductModal.availability === 'pre_order'
          ? 'https://schema.org/PreOrder'
          : 'https://schema.org/InStock';

      const productSchema = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: cleanName,
        description: selectedProductModal.description,
        category: selectedProductModal.category,
        image: productImg,
        brand: {
          '@type': 'Brand',
          name: 'Shah Sweets and Bakers',
        },
        offers:
          prices.length > 1
            ? {
                '@type': 'AggregateOffer',
                priceCurrency: 'PKR',
                lowPrice,
                highPrice,
                offerCount: prices.length,
                availability: availabilityUrl,
              }
            : {
                '@type': 'Offer',
                priceCurrency: 'PKR',
                price: lowPrice,
                availability: availabilityUrl,
                url: meta.canonical,
              },
      };

      const script = existingScript || document.createElement('script');
      script.id = dynamicScriptId;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(productSchema);
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }

    // Keep dynamic catalog ItemList schema updated for crawlers that render JS
    const catalogScriptId = 'dynamic-catalog-jsonld';
    let catalogScript = document.getElementById(catalogScriptId);
    if (!catalogScript) {
      catalogScript = document.createElement('script');
      catalogScript.id = catalogScriptId;
      catalogScript.setAttribute('type', 'application/ld+json');
      document.head.appendChild(catalogScript);
    }

    const visibleItems =
      seoKey === 'sweets' || seoKey === 'cakes' || seoKey === 'bakery'
        ? products.filter((p) => {
            const c = p.category.toLowerCase();
            if (seoKey === 'sweets') return c.includes('mithai');
            if (seoKey === 'cakes') return c.includes('cake') || c.includes('pastr');
            if (seoKey === 'bakery') return c.includes('bakery') || c.includes('savor');
            return true;
          })
        : products;

    const itemListSchema = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: meta.title,
      url: meta.canonical,
      numberOfItems: visibleItems.length,
      itemListElement: visibleItems.map((item, idx) => {
        const clean =
          item.name.replace(/\s*\([\u0600-\u06FF\s/—\-]+\)$/g, '').trim() || item.name.trim();
        return {
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Product',
            name: clean,
            description: item.description,
            image: item.image?.startsWith('/') ? `${SITE_BASE_URL}${item.image}` : DEFAULT_OG_IMAGE,
            offers: {
              '@type': 'Offer',
              priceCurrency: 'PKR',
              price: Number(item.price) || 0,
              availability:
                item.availability === 'out_of_stock'
                  ? 'https://schema.org/OutOfStock'
                  : 'https://schema.org/InStock',
            },
          },
        };
      }),
    };
    catalogScript.textContent = JSON.stringify(itemListSchema);
  }, [activeNav, selectedCategory, selectedProductModal, products]);

  return null;
};
