import React, { useState, useEffect, useMemo } from "react";
import { MY_PRODUCTS, Product } from "./myProducts";

interface CartItem {
  id: string;
  title: string;
  price: number;
  image: string;
  quantity: number;
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

const CATEGORIES = [
  { key: "All", label: "All Products (38)" },
  { key: "Buy 1 Free 1", label: "Buy 1 Free 1 买一送一 (2)" },
  { key: "Skincare & Masks", label: "Skincare & Masks (10)" },
  { key: "Bags & Accessories", label: "Bags & Accessories (5)" },
  { key: "Fashion & Watches", label: "Fashion & Watches (5)" },
  { key: "Beauty & Tech", label: "Beauty & Tech (6)" },
  { key: "Tech & Gaming", label: "Tech & Gaming (7)" },
  { key: "Lifestyle & Gadgets", label: "Lifestyle & Gadgets (3)" },
];

export default function MalaysiaApp() {
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("pv_my_cart") || "[]");
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [checkingOut, setCheckingOut] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{ type: "success" | "cancel"; text: string } | null>(null);
  const [showReturnPolicy, setShowReturnPolicy] = useState<boolean>(false);

  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const targetSku = urlParams.get("sku");

  useEffect(() => {
    const path = window.location.pathname.toLowerCase();
    if (path.includes("return-policy") || urlParams.get("page") === "return-policy") {
      setShowReturnPolicy(true);
    }

    if (targetSku) {
      const initialVariants: Record<string, number> = {};
      MY_PRODUCTS.forEach((p) => {
        if (p.variants) {
          const vIdx = p.variants.findIndex((v) => v.sku === targetSku);
          if (vIdx !== -1) initialVariants[p.id] = vIdx;
        }
      });
      setSelectedVariantIdx(initialVariants);

      const matched = MY_PRODUCTS.find(
        (p) => p.id === targetSku || (p.variants && p.variants.some((v) => v.sku === targetSku))
      );
      if (matched) {
        if (window.fbq) {
          window.fbq("track", "ViewContent", {
            content_ids: [targetSku],
            content_name: matched.title,
            content_type: "product",
            value: matched.price,
            currency: "MYR",
                  });
      }
      setTimeout(() => {
        document.getElementById('prod-' + matched.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 250);
    }
  }

  const paymentStatus = urlParams.get("payment");
  if (paymentStatus === "success") {
    localStorage.removeItem("pv_my_cart");
    setCart([]);
    setStatusBanner({
      type: "success",
      text: "Thank you! Your Stripe payment was successful. We will process and ship your order within 1–2 business days.",
    });
  } else if (paymentStatus === "cancel") {
    setStatusBanner({
      type: "cancel",
      text: "Checkout was cancelled. Your cart items are still saved below whenever you're ready.",
    });
  }
}, [targetSku, urlParams]);

useEffect(() => {
  localStorage.setItem("pv_my_cart", JSON.stringify(cart));
}, [cart]);

const getActiveItem = (p: Product) => {
  if (p.variants && p.variants.length > 0) {
    const idx = selectedVariantIdx[p.id] || 0;
    const v = p.variants[idx] || p.variants[0];
    return {
      sku: v.sku,
      title: `${p.title} (${v.name})`,
      price: v.price,
      image: v.image || p.image,
    };
  }
  return {
    sku: p.id,
    title: p.title,
    price: p.price,
    image: p.image,
  };
};

const filteredProducts = useMemo(() => {
  const q = searchQuery.trim().toLowerCase();
  return MY_PRODUCTS.filter((p) => {
    const matchCat = activeCategory === "All" || p.category === activeCategory;
    const matchVariant = p.variants && p.variants.some((v) => v.name.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q));
    const matchQuery = !q || p.title.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || Boolean(matchVariant);
    return matchCat && matchQuery;
  });
}, [activeCategory, searchQuery]);

const addToCart = (product: Product) => {
  const active = getActiveItem(product);
  if (window.fbq) {
    window.fbq("track", "AddToCart", {
      content_ids: [active.sku],
      content_name: active.title,
      content_type: "product",
      value: active.price,
      currency: "MYR",
    });
  }
  setCart((prev) => {
    const existing = prev.find((item) => item.id === active.sku);
    if (existing) {
      return prev.map((item) => (item.id === active.sku ? { ...item, quantity: item.quantity + 1 } : item));
    }
    return [...prev, { id: active.sku, title: active.title, price: active.price, image: active.image, quantity: 1 }];
  });
  setCartOpen(true);
};

const changeQty = (id: string, delta: number) => {
  setCart((prev) =>
    prev
      .map((item) => (item.id === id ? { ...item, quantity: item.quantity + delta } : item))
      .filter((item) => item.quantity > 0)
  );
};

const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
const shipping = subtotal >= 100 || subtotal === 0 ? 0 : 8;
const totalPayable = subtotal + shipping;

const checkoutWhatsApp = () => {
  if (cart.length === 0) return;
  if (window.fbq) {
    window.fbq("track", "InitiateCheckout", {
      content_ids: cart.map((c) => c.id),
      num_items: totalItems,
      value: totalPayable,
      currency: "MYR",
    });
  }
  const lines = cart.map(
    (item, idx) => `${idx + 1}. ${item.title} (${item.id}) x${item.quantity} = RM${(item.price * item.quantity).toFixed(2)}`
  );
  const message = [
    "Hi Pavilion Venture Malaysia! I would like to place an order and pay via DuitNow QR / Touch 'n Go eWallet:",
    "",
    ...lines,
    "",
    `Subtotal: RM ${subtotal.toFixed(2)}`,
    `Shipping (Malaysia): ${shipping === 0 ? "FREE" : `RM ${shipping.toFixed(2)}`}`,
    `Total Payable: RM ${totalPayable.toFixed(2)}`,
    "",
    "Please send me your official DuitNow QR code to complete payment. Thank you!",
  ].join("\n");
  window.open(`https://wa.me/60166787883?text=${encodeURIComponent(message)}`, "_blank", "noopener");
};

const checkoutStripe = async () => {
  if (cart.length === 0 || checkingOut) return;
  if (window.fbq) {
    window.fbq("track", "InitiateCheckout", {
      content_ids: cart.map((c) => c.id),
      num_items: totalItems,
      value: totalPayable,

        currency: "MYR",
      });
    }
    setCheckingOut(true);
    try {
      const res = await fetch("/api/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert("Checkout error: " + (data.error || "Please verify STRIPE_SECRET_KEY in Vercel."));
        setCheckingOut(false);
      }
    } catch {
      alert("Network error connecting to checkout. Please try again or use WhatsApp checkout.");
      setCheckingOut(false);
    }
  };

  return (
    <div className="pv-my-root">
      <style>{`
        :root{--bg:#FAF8F5;--surface:#FFFFFF;--primary:#1F2421;--accent:#B48A5A;--accent-dark:#967043;--muted:#6B706C;--border:#EAE4DC;--wa:#1E9E54;--shadow:0 10px 30px rgba(31,36,33,.06)}
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,sans-serif;background-color:var(--bg);color:var(--primary);line-height:1.55;-webkit-font-smoothing:antialiased}
        .top-bar{background:var(--primary);color:#F7F3EC;text-align:center;font-size:12.5px;font-weight:500;padding:9px 14px;letter-spacing:.3px}
        .top-bar span{color:#E5C185;font-weight:700}
        header{position:sticky;top:0;z-index:40;background:rgba(255,255,255,.94);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}
        .nav-wrap{max-width:1220px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}
        .brand{display:flex;flex-direction:column;text-decoration:none;color:var(--primary);cursor:pointer}
        .brand-name{font-family:'Cormorant Garamond',Georgia,serif;font-size:24px;font-weight:700;letter-spacing:.8px;line-height:1.05}
        .brand-sub{font-size:10.5px;text-transform:uppercase;letter-spacing:2px;color:var(--accent-dark);font-weight:600}
        .nav-actions{display:flex;align-items:center;gap:10px}
        .global-link{font-size:12.5px;font-weight:600;color:var(--muted);text-decoration:none;padding:8px 12px;border:1px solid var(--border);border-radius:999px;background:var(--bg);cursor:pointer}
        .global-link:hover{color:var(--primary);border-color:var(--primary)}
        .cart-trigger{display:inline-flex;align-items:center;gap:8px;background:var(--primary);color:#fff;border:none;border-radius:999px;padding:10px 18px;font-size:13.5px;font-weight:600;cursor:pointer}
        .cart-badge{background:var(--accent);color:#fff;font-size:12px;font-weight:700;min-width:22px;height:22px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;padding:0 6px}
        .status-banner{max-width:1220px;margin:16px auto 0;padding:14px 20px;border-radius:12px;font-size:14px;font-weight:600;text-align:center}
        .status-banner.success{background:#E8F7EE;color:#146C38;border:1px solid #BCE5CB}
        .status-banner.cancel{background:#FFF6E6;color:#8A5A00;border:1px solid #F3DCAA}
        .hero{max-width:1220px;margin:22px auto 12px;padding:0 20px}
        .hero-card{background:linear-gradient(135deg,#232825 0%,#3A342C 100%);color:#FFFDF9;border-radius:22px;padding:38px 30px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px;box-shadow:var(--shadow)}
        .hero-text{max-width:640px}
        .hero-pill{display:inline-block;background:rgba(180,138,90,.25);color:#F2D2A2;border:1px solid rgba(242,210,162,.35);font-size:11.5px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:14px}
        .hero h1{font-family:'Cormorant Garamond',Georgia,serif;font-size:clamp(28px,4.5vw,42px);line-height:1.12;margin-bottom:12px;font-weight:700}
        .hero p{color:#DCD6CD;font-size:14.5px;max-width:540px}
        .hero-trust{display:flex;flex-direction:column;gap:10px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);padding:18px 22px;border-radius:16px;font-size:13px;color:#F4EFE6}
        .controls{max-width:1220px;margin:22px auto 16px;padding:0 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px}
        .tabs{display:flex;flex-wrap:wrap;gap:8px}
        .tab-btn{background:var(--surface);border:1px solid var(--border);color:var(--primary);padding:8px 16px;border-radius:999px;font-size:13px;font-weight:600;cursor:pointer}
        .tab-btn.active,.tab-btn:hover{background:var(--primary);color:#fff;border-color:var(--primary)}
        .search-box{flex:1 1 240px;max-width:320px}
        .search-box input{width:100%;padding:10px 16px;border-radius:999px;border:1px solid var(--border);background:var(--surface);font-size:13.5px;outline:none}
        .grid-wrap{max-width:1220px;margin:0 auto 60px;padding:0 20px}
        .product-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:22px}
        .card{background:var(--surface);border:1px solid var(--border);border-radius:18px;overflow:hidden;display:flex;flex-direction:column;transition:transform .2s ease,box-shadow .2s ease}
        .card:hover{transform:translateY(-4px);box-shadow:var(--shadow)}
        .card.highlight{outline:2.5px solid var(--accent);box-shadow:0 12px 34px rgba(180,138,90,.22)}
        .img-box{position:relative;width:100%;aspect-ratio:1/1;background:#F4F1EC;overflow:hidden}
        .img-box img{width:100%;height:100%;object-fit:cover;display:block}
        .badge{position:absolute;top:12px;left:12px;background:rgba(31,36,33,.88);color:#F7E5C8;font-size:10.5px;font-weight:700;letter-spacing:.6px;padding:5px 10px;border-radius:999px}
        .card-body{padding:18px;display:flex;flex-direction:column;flex:1}
        ..cat-label{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--muted);font-weight:700;margin-bottom:6px}
