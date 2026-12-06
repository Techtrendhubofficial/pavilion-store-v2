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
          document.getElementById(`prod-${matched.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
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
      const matchVariant =
        p.variants && p.variants.some((v) => v.name.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q));
      const matchQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        Boolean(matchVariant);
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
      (item, idx) => `${idx + 1}. ${item.title} (${item.id}) x${item.quantity} = RM ${(item.price * item.quantity).toFixed(2)}`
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
        .cat-label{font-size:11px;text-transform:uppercase;letter-spacing:1px;color:var(--accent-dark);font-weight:700;margin-bottom:5px}
        .card-title{font-size:15px;font-weight:700;color:var(--primary);line-height:1.38;margin-bottom:8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .card-desc{font-size:12.5px;color:var(--muted);margin-bottom:12px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;flex:1}
        .variant-select{width:100%;padding:8px 10px;margin-bottom:12px;border-radius:9px;border:1px solid var(--border);background:var(--bg);color:var(--primary);font-size:12.5px;font-weight:600;outline:none;cursor:pointer}
        .price-row{display:flex;align-items:baseline;gap:8px;margin-bottom:14px}
        .price{font-size:19px;font-weight:700;color:var(--primary)}
        .old-price{font-size:13px;color:#9A9E9B;text-decoration:line-through}
        .actions{display:grid;grid-template-columns:1fr auto;gap:8px}
        .btn-add{background:var(--primary);color:#fff;border:none;border-radius:11px;padding:11px 14px;font-size:13px;font-weight:600;cursor:pointer}
        .btn-add:hover{background:var(--accent-dark)}
        .btn-wa{display:inline-flex;align-items:center;justify-content:center;background:#E9F7EF;color:var(--wa);border:1px solid #C5ECD5;border-radius:11px;padding:0 13px;text-decoration:none;font-size:12.5px;font-weight:700}
        .drawer-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:60}
        .drawer{position:fixed;top:0;right:0;width:100%;max-width:400px;height:100%;background:var(--surface);z-index:70;display:flex;flex-direction:column;box-shadow:-10px 0 30px rgba(0,0,0,.12)}
        .drawer-head{padding:18px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between}
        .drawer-head h2{font-size:17px;font-weight:700}
        .close-btn{background:none;border:none;font-size:22px;cursor:pointer;color:var(--muted)}
        .drawer-body{flex:1;overflow-y:auto;padding:16px 20px}
        .cart-item{display:flex;gap:12px;padding-bottom:14px;margin-bottom:14px;border-bottom:1px solid var(--border)}
        .cart-item img{width:62px;height:62px;border-radius:10px;object-fit:cover;background:#F4F1EC}
        .cart-item-info{flex:1}
        .cart-item-title{font-size:13px;font-weight:600;margin-bottom:4px}
        .cart-item-price{font-size:13.5px;font-weight:700;color:var(--accent-dark)}
        .qty-row{display:flex;align-items:center;gap:10px;margin-top:8px}
        .qty-btn{width:26px;height:26px;border-radius:6px;border:1px solid var(--border);background:var(--bg);font-weight:700;cursor:pointer}
        .drawer-foot{padding:18px 20px;border-top:1px solid var(--border);background:#FCFBF9}
        .summary-line{display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:8px;color:var(--muted)}
        .summary-total{display:flex;justify-content:space-between;font-size:17px;font-weight:700;margin:12px 0 14px;color:var(--primary)}
        .btn-checkout{width:100%;background:var(--primary);color:#fff;border:none;border-radius:12px;padding:13px;font-size:14px;font-weight:700;cursor:pointer}
        .btn-checkout:disabled{opacity:.55;cursor:not-allowed}
        .btn-wa-checkout{width:100%;background:var(--wa);color:#fff;border:none;border-radius:12px;padding:13px;font-size:14px;font-weight:700;cursor:pointer;margin-top:9px;display:flex;align-items:center;justify-content:center;gap:6px}
        .btn-wa-checkout:hover{background:#188546}
        .btn-wa-checkout:disabled{opacity:.55;cursor:not-allowed}
        .pay-note{text-align:center;font-size:11.5px;color:var(--muted);margin-top:9px}
        .policy-card{max-width:860px;margin:36px auto 60px;background:#fff;border:1px solid var(--border);border-radius:20px;padding:34px 28px;box-shadow:var(--shadow)}
        .policy-card h1{font-family:'Cormorant Garamond',Georgia,serif;font-size:32px;margin-bottom:14px}
        .policy-card h2{font-size:17px;margin:20px 0 8px;color:var(--accent-dark)}
        .policy-card p,.policy-card li{font-size:14px;color:#3E423F;margin-bottom:8px}
        .policy-card ul{padding-left:20px;margin-bottom:12px}
        footer{background:#1C201E;color:#D7D3CC;padding:48px 20px 32px;font-size:13px}
        .footer-grid{max-width:1220px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:28px;padding-bottom:32px;border-bottom:1px solid rgba(255,255,255,.1)}
        footer h4{color:#FFFDF9;font-size:14px;margin-bottom:12px;letter-spacing:.4px}
        footer p{margin-bottom:8px;color:#B9B4AC}
        .footer-bottom{max-width:1220px;margin:22px auto 0;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;color:#8F8B84;font-size:12px}
      `}</style>

      <div className="top-bar">
        <span>BUY 1 FREE 1 买一送一</span> Skincare Deals Live Now · Free Malaysia Shipping on Orders <span>RM 100+</span>
      </div>

      <header>
        <div className="nav-wrap">
          <div
            className="brand"
            onClick={() => {
              setShowReturnPolicy(false);
              window.history.pushState({}, "", "/my/");
            }}
          >
            <span className="brand-name">PAVILION VENTURE</span>
            <span className="brand-sub">Malaysia Official Store</span>
          </div>
          <div className="nav-actions">
            <button
              className="global-link"
              onClick={() => {
                const next = !showReturnPolicy;
                setShowReturnPolicy(next);
                window.history.pushState({}, "", next ? "/my/return-policy" : "/my/");
              }}
            >
              {showReturnPolicy ? "Back to Store" : "Return Policy"}
            </button>
            <a href="/" className="global-link">
              Global Store
            </a>
            <button className="cart-trigger" onClick={() => setCartOpen(true)}>
              <span>Cart</span>
              <span className="cart-badge">{totalItems}</span>
            </button>
          </div>
        </div>
      </header>

      {statusBanner && <div className={`status-banner ${statusBanner.type}`}>{statusBanner.text}</div>}

      {showReturnPolicy ? (
        <main style={{ padding: "0 20px" }}>
          <div className="policy-card">
            <h1>Return, Refund &amp; Shipping Policy (Malaysia)</h1>
            <p>
              <strong>Merchant:</strong> Pavilion Venture / Tech Trend Hub (Shah Alam, Selangor, Malaysia)
            </p>
            <h2>1. 7-Day Return &amp; Exchange Window</h2>
            <p>
              We accept return or exchange requests within <strong>7 days</strong> of delivery for damaged, defective, or incorrect items in their original, unopened packaging.
            </p>
            <h2>2. How to Initiate a Return</h2>
            <ul>
              <li>Contact our Malaysia customer support team via WhatsApp at <strong>+60 16-678 7883</strong> or email <strong>techtrenhub.my@gmail.com</strong> with your order number and unboxing photo/video.</li>
              <li>Return shipping address: <strong>Shah Alam, Selangor, Malaysia</strong> (exact unit/parcel drop-off instructions provided upon RMA approval).</li>
              <li>Approved refunds are processed back to your original payment method (Stripe Card / FPX / DuitNow / TNG) within <strong>3–5 business days</strong> after inspection.</li>
            </ul>
            <h2>3. Malaysia Shipping &amp; Delivery</h2>
            <p>
              Orders are dispatched within 1–2 business days from Selangor, Malaysia. Standard shipping is <strong>RM 8.00</strong> (Free shipping on orders <strong>RM 100.00 and above</strong>). Estimated delivery: West Malaysia 2–4 business days; East Malaysia 4–7 business days.
            </p>
          </div>
        </main>
      ) : (
        <>
          <section className="hero">
            <div className="hero-card">
              <div className="hero-text">
                <span className="hero-pill">Malaysia Ready Stock &amp; Curated Picks</span>
                <h1>Radiant Skincare &amp; Lifestyle Favorites, Delivered Fast.</h1>
                <p>
                  Discover our Buy 1 Free 1 polypeptide eye serums, hydrating masks, designer bags, gaming consoles, and daily lifestyle picks. Secure instant checkout with Visa, Mastercard, FPX &amp; DuitNow QR.
                </p>
              </div>
              <div className="hero-trust">
                <div>✓ <strong>100% Secure Checkout</strong> via Stripe (FPX &amp; Cards)</div>
                <div>✓ <strong>DuitNow QR / TNG</strong> Instant Transfer via WhatsApp</div>
                <div>✓ <strong>Fast Dispatch</strong> within 1–2 Business Days (MY)</div>
              </div>
            </div>
          </section>

          <section className="controls">
            <div className="tabs">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  className={`tab-btn ${activeCategory === c.key ? "active" : ""}`}
                  onClick={() => setActiveCategory(c.key)}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="search-box">
              <input
                type="text"
                placeholder="Search skincare, bags, console, drone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </section>

          <main className="grid-wrap">
            <div className="product-grid">
              {filteredProducts.map((p) => {
                const active = getActiveItem(p);
                const isHighlighted = Boolean(
                  targetSku && (p.id === targetSku || (p.variants && p.variants.some((v) => v.sku === targetSku)))
                );
                const waText = encodeURIComponent(
                  `Hi Pavilion Venture, I would like to ask about: ${active.title} (SKU: ${active.sku} - RM ${active.price.toFixed(2)})`
                );
                return (
                  <article className={`card ${isHighlighted ? "highlight" : ""}`} id={`prod-${p.id}`} key={p.id}>
                    <div className="img-box">
                      <span className="badge">{p.badge}</span>
                      <img src={active.image} alt={active.title} loading="lazy" />
                    </div>
                    <div className="card-body">
                      <div className="cat-label">{p.category}</div>
                      <h3 className="card-title">{p.title}</h3>
                      <p className="card-desc">{p.desc}</p>
                      {p.variants && p.variants.length > 1 && (
                        <select
                          className="variant-select"
                          value={selectedVariantIdx[p.id] || 0}
                          onChange={(e) =>
                            setSelectedVariantIdx((prev) => ({ ...prev, [p.id]: parseInt(e.target.value, 10) }))
                          }
                        >
                          {p.variants.map((v, idx) => (
                            <option key={v.sku} value={idx}>
                              {v.name} — RM {v.price.toFixed(2)}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="price-row">
                        <span className="price">RM {active.price.toFixed(2)}</span>
                        {p.original_price && <span className="old-price">RM {p.original_price.toFixed(2)}</span>}
                      </div>
                      <div className="actions">
                        <button className="btn-add" onClick={() => addToCart(p)}>
                          + Add to Cart
                        </button>
                        <a
                          className="btn-wa"
                          href={`https://wa.me/60166787883?text=${waText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </main>
        </>
      )}

      {cartOpen && (
        <>
          <div className="drawer-backdrop" onClick={() => setCartOpen(false)} />
          <aside className="drawer">
            <div className="drawer-head">
              <h2>Your Shopping Cart</h2>
              <button className="close-btn" onClick={() => setCartOpen(false)}>
                &times;
              </button>
            </div>
            <div className="drawer-body">
              {cart.length === 0 ? (
                <p style={{ color: "#6B706C", textAlign: "center", marginTop: "40px" }}>Your cart is currently empty.</p>
              ) : (
                cart.map((item) => (
                  <div className="cart-item" key={item.id}>
                    <img src={item.image} alt={item.title} />
                    <div className="cart-item-info">
                      <div className="cart-item-title">{item.title}</div>
                      <div className="cart-item-price">RM {(item.price * item.quantity).toFixed(2)}</div>
                      <div className="qty-row">
                        <button className="qty-btn" onClick={() => changeQty(item.id, -1)}>
                          -
                        </button>
                        <span>{item.quantity}</span>
                        <button className="qty-btn" onClick={() => changeQty(item.id, 1)}>
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="drawer-foot">
              <div className="summary-line">
                <span>Subtotal</span>
                <span>RM {subtotal.toFixed(2)}</span>
              </div>
              <div className="summary-line">
                <span>Malaysia Shipping (Free RM 100+)</span>
                <span>{cart.length === 0 ? "RM 0.00" : shipping === 0 ? "FREE" : `RM ${shipping.toFixed(2)}`}</span>
              </div>
              <div className="summary-total">
                <span>Total (MYR)</span>
                <span>RM {totalPayable.toFixed(2)}</span>
              </div>
              <button className="btn-checkout" disabled={cart.length === 0 || checkingOut} onClick={checkoutStripe}>
                {checkingOut ? "Connecting to Stripe..." : "Checkout with Stripe (FPX / Card)"}
              </button>
              <button className="btn-wa-checkout" disabled={cart.length === 0} onClick={checkoutWhatsApp}>
                Pay via DuitNow QR / TNG (WhatsApp)
              </button>
              <p className="pay-note">256-bit SSL Encrypted · FPX, Card, GrabPay &amp; DuitNow QR</p>
            </div>
          </aside>
        </>
      )}

      <footer id="policies">
        <div className="footer-grid">
          <div>
            <h4>Contact Information</h4>
            <p>
              <strong>Pavilion Venture / Tech Trend Hub</strong>
            </p>
            <p>Location: Shah Alam, Selangor, Malaysia</p>
            <p>WhatsApp / Phone: +60 16-678 7883</p>
            <p>Email: techtrenhub.my@gmail.com</p>
          </div>
          <div>
            <h4>Shipping &amp; Delivery Policy</h4>
            <p>Orders are processed and dispatched within 1–2 business days from Selangor, Malaysia.</p>
            <p>Estimated Delivery: West Malaysia 2–4 business days; East Malaysia 4–7 business days.</p>
            <p>Standard shipping is RM 8.00 (Free shipping on orders RM 100.00 and above).</p>
          </div>
          <div>
            <h4>Return &amp; Refund Policy</h4>
            <p>We accept return or exchange requests within 7 days of delivery for damaged, defective, or incorrect items in original unopened packaging.</p>
            <p>Contact us with your order number and unboxing photo/video to initiate a refund or replacement within 3–5 business days.</p>
          </div>
          <div>
            <h4>Accepted Payment Methods</h4>
            <p>All online transactions are securely processed in Malaysian Ringgit (MYR) via Stripe or official Pavilion Venture Enterprise DuitNow QR.</p>
            <p>Supported methods: Visa, Mastercard, FPX Online Banking, GrabPay, Touch 'n Go eWallet, and DuitNow QR.</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>&copy; 2026 Pavilion Venture. All rights reserved.</span>
          <span>Malaysia Official Storefront · shop.pavilionventure.com/my/</span>
        </div>
      </footer>
    </div>
  );
                         }
