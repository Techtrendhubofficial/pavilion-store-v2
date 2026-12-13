import React, { useState, useEffect, useMemo } from "react";
import { MY_PRODUCTS, Product } from "./myProducts";

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
  }
}

interface CartItem {
  id: string;
  title: string;
  price: number;
  image: string;
  quantity: number;
}

export default function MalaysiaApp() {
  const [route, setRoute] = useState<"store" | "return-policy">(() =>
    window.location.pathname.includes("return-policy") ? "return-policy" : "store"
  );
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedVariantIdx, setSelectedVariantIdx] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem("pv_my_cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [checkingOut, setCheckingOut] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{ type: "success" | "cancel"; text: string } | null>(null);

  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const targetSku = urlParams.get("sku");

  const categories = useMemo(() => {
    const cats = Array.from(new Set(MY_PRODUCTS.map((p) => p.category)));
    return ["All", ...cats];
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(window.location.pathname.includes("return-policy") ? "return-policy" : "store");
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (targetSku) {
      const matched = MY_PRODUCTS.find(
        (p) =>
          p.id.toLowerCase() === targetSku.toLowerCase() ||
          (p.variants && p.variants.some((v) => v.sku.toLowerCase() === targetSku.toLowerCase()))
      );
      if (matched) {
        setActiveCategory("All");
        if (matched.variants) {
          const vIdx = matched.variants.findIndex((v) => v.sku.toLowerCase() === targetSku.toLowerCase());
          if (vIdx >= 0) {
            setSelectedVariantIdx((prev) => ({ ...prev, [matched.id]: vIdx }));
          }
        }
        setTimeout(() => {
          document.getElementById("prod-" + matched.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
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

  const navigateTo = (target: "store" | "return-policy") => {
    setRoute(target);
    const nextPath = target === "return-policy" ? "/my/return-policy" : "/my/";
    window.history.pushState({}, "", nextPath);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
        p.variants &&
        p.variants.some((v) => v.name.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q));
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
        body: JSON.stringify({ items: cart, currency: "myr" }),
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
        :root{--bg:#FAF8F5;--surface:#FFFFFF;--primary:#1F2421;--accent:#B48A5A;--accent-dark:#967043;--muted:#6B706C;--border:#E8E2D9;--shadow:0 8px 24px rgba(31,36,33,0.06)}
        *{box-sizing:border-box;margin:0;padding:0}
        body{font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,sans-serif;background-color:var(--bg);color:var(--primary);line-height:1.5}
        .top-bar{background:var(--primary);color:#F7F3EC;text-align:center;font-size:12.5px;font-weight:500;padding:8px 16px;letter-spacing:0.3px}
        .top-bar span{color:#E5C185;font-weight:700}
        header{position:sticky;top:0;z-index:40;background:rgba(255,255,255,0.94);backdrop-filter:blur(12px);border-bottom:1px solid var(--border)}
        .nav-wrap{max-width:1220px;margin:0 auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px}
        .brand{display:flex;flex-direction:column;text-decoration:none;color:var(--primary);cursor:pointer}
        .brand-name{font-family:'Cormorant Garamond',Georgia,serif;font-size:24px;font-weight:700;letter-spacing:0.8px;line-height:1.1}
        .brand-sub{font-size:10.5px;text-transform:uppercase;letter-spacing:2px;color:var(--accent-dark);font-weight:600}
        .nav-actions{display:flex;align-items:center;gap:14px}
        .global-link{font-size:12.5px;font-weight:600;color:var(--muted);text-decoration:none;padding:6px 12px;border:1px solid var(--border);border-radius:999px;background:transparent;cursor:pointer}
        .global-link:hover{color:var(--primary);border-color:var(--primary)}
        .cart-trigger{display:inline-flex;align-items:center;gap:8px;background:var(--primary);color:#fff;border:none;border-radius:999px;padding:9px 16px;font-size:13.5px;font-weight:600;cursor:pointer}
        .cart-badge{background:var(--accent);color:#fff;font-size:12px;font-weight:700;min-width:22px;height:22px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;padding:0 6px}
        .status-banner{max-width:1220px;margin:16px auto 0;padding:14px 20px;border-radius:12px;font-size:14px;font-weight:500}
        .status-banner.success{background:#EAF7EE;color:#166534;border:1px solid #BBF7D0}
        .status-banner.cancel{background:#FFFBEB;color:#92400E;border:1px solid #FDE68A}
        .hero{max-width:1220px;margin:22px auto 12px;padding:0 20px}
        .hero-card{background:linear-gradient(135deg,#232825 0%,#3A342C 100%);color:#FFFDF9;border-radius:22px;padding:36px 28px;box-shadow:var(--shadow)}
        .hero-text{max-width:640px}
        .hero-pill{display:inline-block;background:rgba(180,138,90,0.25);color:#F2D2A2;border:1px solid rgba(242,210,162,0.35);font-size:11.5px;font-weight:600;padding:4px 12px;border-radius:999px;margin-bottom:12px}
        .hero h1{font-family:'Cormorant Garamond',Georgia,serif;font-size:clamp(28px,4.5vw,42px);line-height:1.12;margin-bottom:10px}
        .hero p{color:#DCD6CC;font-size:14.5px;max-width:560px}
        .hero-trust{display:flex;flex-wrap:wrap;gap:14px;margin-top:20px;font-size:12.5px;color:#E8DFD3}
        .controls{max-width:1220px;margin:22px auto;padding:0 20px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px}
        .tabs{display:flex;flex-wrap:wrap;gap:8px}
        .tab-btn{background:var(--surface);border:1px solid var(--border);color:var(--primary);padding:8px 16px;border-radius:999px;font-size:13px;font-weight:600;cursor:pointer;transition:all 0.2s}
        .tab-btn.active,.tab-btn:hover{background:var(--primary);color:#fff;border-color:var(--primary)}
        .search-box{flex:1 1 240px;max-width:320px}
        .search-box input{width:100%;padding:10px 16px;border-radius:999px;border:1px solid var(--border);background:var(--surface);font-size:13.5px;outline:none}
        .grid-wrap{max-width:1220px;margin:0 auto 60px;padding:0 20px}
        .product-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(265px,1fr));gap:22px}
        .card{background:var(--surface);border:1px solid var(--border);border-radius:18px;overflow:hidden;display:flex;flex-direction:column;box-shadow:var(--shadow);transition:transform 0.2s}
        .card:hover{transform:translateY(-4px)}
        .card.highlight{outline:2.5px solid var(--accent);box-shadow:0 12px 34px rgba(180,138,90,0.28)}
        .img-box{position:relative;width:100%;aspect-ratio:1/1;background:#F4F1EC;overflow:hidden}
        .img-box img{width:100%;height:100%;object-fit:cover;display:block}
        .badge{position:absolute;top:12px;left:12px;background:rgba(31,36,33,0.88);color:#F7E5C8;font-size:10.5px;font-weight:700;padding:4px 10px;border-radius:999px}
        .card-body{padding:18px;display:flex;flex-direction:column;flex:1}
        .cat-label{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--muted);font-weight:700;margin-bottom:4px}
        .prod-title{font-size:16px;font-weight:700;color:var(--primary);margin-bottom:6px;line-height:1.35}
        .prod-desc{font-size:13px;color:var(--muted);margin-bottom:14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .variants{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
        .var-btn{font-size:11.5px;padding:4px 10px;border-radius:8px;border:1px solid var(--border);background:#FAF8F5;color:var(--primary);cursor:pointer}
        .var-btn.selected{background:var(--accent);color:#fff;border-color:var(--accent);font-weight:600}
        .card-footer{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:12px;border-top:1px solid var(--border)}
        .price{font-size:18px;font-weight:800;color:var(--primary)}
        .add-btn{background:var(--primary);color:#fff;border:none;border-radius:10px;padding:9px 14px;font-size:13px;font-weight:600;cursor:pointer}
        .add-btn:hover{background:var(--accent-dark)}
        .drawer-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:60;display:flex;justify-content:flex-end}
        .drawer{width:100%;max-width:420px;background:#fff;height:100%;display:flex;flex-direction:column;box-shadow:-8px 0 30px rgba(0,0,0,0.12)}
        .drawer-head{padding:18px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between}
        .drawer-body{flex:1;overflow-y:auto;padding:18px 20px}
        .cart-item{display:flex;gap:12px;padding-bottom:14px;margin-bottom:14px;border-bottom:1px solid var(--border)}
        .cart-item img{width:64px;height:64px;border-radius:10px;object-fit:cover;background:#F4F1EC}
        .qty-row{display:flex;align-items:center;gap:10px;margin-top:8px}
        .qty-btn{width:26px;height:26px;border-radius:6px;border:1px solid var(--border);background:#FAF8F5;font-weight:700;cursor:pointer}
        .drawer-foot{padding:18px 20px;border-top:1px solid var(--border);background:#FAF8F5}
        .sum-row{display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:6px;color:var(--muted)}
        .sum-total{display:flex;justify-content:space-between;font-size:16.5px;font-weight:800;color:var(--primary);margin:10px 0 14px}
        .pay-btn{width:100%;padding:12px;border-radius:12px;border:none;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:8px}
        .pay-stripe{background:var(--primary);color:#fff}
        .pay-wa{background:#16A34A;color:#fff}
        .policy-wrap{max-width:820px;margin:32px auto 64px;padding:32px 24px;background:#fff;border:1px solid var(--border);border-radius:20px;box-shadow:var(--shadow)}
        .policy-wrap h1{font-family:'Cormorant Garamond',Georgia,serif;font-size:32px;margin-bottom:8px}
        .policy-wrap h2{font-size:17px;margin:22px 0 8px;color:var(--primary)}
        .policy-wrap p,.policy-wrap li{font-size:14px;color:#444845;line-height:1.7;margin-bottom:8px}
        .policy-wrap ul{padding-left:20px}
        footer{background:var(--primary);color:#DCD6CC;padding:36px 20px;font-size:13px}
        .foot-inner{max-width:1220px;margin:0 auto;display:flex;flex-wrap:wrap;justify-content:space-between;gap:24px}
        .foot-links button{background:none;border:none;color:#F2D2A2;text-decoration:underline;cursor:pointer;font-size:13px;padding:0}
      `}</style>

      <div className="top-bar">
        🇲🇾 Malaysia Official Store • <span>FREE Shipping</span> on orders RM100 &amp; above across Peninsular &amp; East Malaysia
      </div>

      <header>
        <div className="nav-wrap">
          <div className="brand" onClick={() => navigateTo("store")}>
            <span className="brand-name">Pavilion Venture</span>
            <span className="brand-sub">Malaysia Store • MYR</span>
          </div>
          <div className="nav-actions">
            <button className="global-link" onClick={() => navigateTo("return-policy")}>
              Return Policy
            </button>
            <a
              className="global-link"
              href="https://shop.pavilionventure.com/?store=us"
              onClick={(e) => {
                e.preventDefault();
                window.location.assign("https://shop.pavilionventure.com/?store=us");
              }}
            >
              US Store (USD)
            </a>
            <button className="cart-trigger" onClick={() => setCartOpen(true)}>
              Cart <span className="cart-badge">{totalItems}</span>
            </button>
          </div>
        </div>
      </header>

      {statusBanner && (
        <div style={{ padding: "0 20px" }}>
          <div className={`status-banner ${statusBanner.type}`}>{statusBanner.text}</div>
        </div>
      )}

      {route === "return-policy" ? (
        <main style={{ padding: "0 20px" }}>
          <div className="policy-wrap">
            <button className="global-link" style={{ marginBottom: "16px" }} onClick={() => navigateTo("store")}>
              ← Back to Malaysia Store
            </button>
            <h1>Return &amp; Refund Policy (Malaysia)</h1>
            <p>Last updated: December 2026 • Operated by Pavilion Venture (Shah Alam, Selangor, Malaysia)</p>

            <h2>1. 14-Day Return Window</h2>
            <p>
              We accept return and exchange requests within <strong>14 calendar days</strong> from the date your parcel is delivered in Malaysia. To be eligible, items must be unused, in original packaging, and accompanied by proof of purchase.
            </p>

            <h2>2. Damaged, Defective, or Incorrect Items</h2>
            <p>
              If you receive a defective, damaged, or wrong item, please contact our support team within 48 hours of delivery with clear photos or an unboxing video. We will arrange a free replacement or full refund including return postage.
            </p>

            <h2>3. How to Initiate a Return</h2>
            <ul>
              <li>Email us at <strong>Support@pavilionventure.com</strong> or WhatsApp <strong>+60 16-678 7883</strong> with your order details.</li>
              <li>Our team in Shah Alam, Selangor will verify your request within 1–2 business days and provide the designated return drop-off/courier instructions.</li>
            </ul>

            <h2>4. Refund Processing</h2>
            <p>
              Once your returned parcel is received and inspected, approved refunds will be credited back via your original payment method (Stripe FPX / Card or DuitNow / Touch &apos;n Go eWallet) within <strong>3–5 business days</strong>.
            </p>
          </div>
        </main>
      ) : (
        <main>
          <section className="hero">
            <div className="hero-card">
              <div className="hero-text">
                <span className="hero-pill">Local MYR Pricing • Fast Malaysia Dispatch</span>
                <h1>Curated Tech, Lifestyle &amp; Daily Essentials</h1>
                <p>
                  Shop directly in Malaysian Ringgit (MYR) with secure FPX, Credit/Debit Card, or instant DuitNow QR &amp; Touch &apos;n Go eWallet checkout.
                </p>
                <div className="hero-trust">
                  <span>✓ Ships from Shah Alam, Selangor</span>
                  <span>✓ 14-Day Malaysia Return Guarantee</span>
                  <span>✓ Direct WhatsApp Support</span>
                </div>
              </div>
            </div>
          </section>

          <section className="controls">
            <div className="tabs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={`tab-btn ${activeCategory === cat ? "active" : ""}`}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="search-box">
              <input
                type="text"
                placeholder="Search products or SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </section>

          <section className="grid-wrap">
            <div className="product-grid">
              {filteredProducts.map((p) => {
                const active = getActiveItem(p);
                const isHighlighted =
                  targetSku &&
                  (p.id.toLowerCase() === targetSku.toLowerCase() ||
                    (p.variants && p.variants.some((v) => v.sku.toLowerCase() === targetSku.toLowerCase())));
                return (
                  <div key={p.id} id={`prod-${p.id}`} className={`card ${isHighlighted ? "highlight" : ""}`}>
                    <div className="img-box">
                      <img src={active.image} alt={active.title} loading="lazy" />
                      {p.badge && <span className="badge">{p.badge}</span>}
                    </div>
                    <div className="card-body">
                      <div className="cat-label">{p.category}</div>
                      <h3 className="prod-title">{p.title}</h3>
                      <p className="prod-desc">{p.desc}</p>
                      {p.variants && p.variants.length > 0 && (
                        <div className="variants">
                          {p.variants.map((v, idx) => (
                            <button
                              key={v.sku}
                              className={`var-btn ${(selectedVariantIdx[p.id] || 0) === idx ? "selected" : ""}`}
                              onClick={() => setSelectedVariantIdx((prev) => ({ ...prev, [p.id]: idx }))}
                            >
                              {v.name}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="card-footer">
                        <span className="price">RM {active.price.toFixed(2)}</span>
                        <button className="add-btn" onClick={() => addToCart(p)}>
                          + Add to Cart
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {cartOpen && (
        <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <strong>Your Cart ({totalItems})</strong>
              <button className="qty-btn" onClick={() => setCartOpen(false)}>
                ✕
              </button>
            </div>
            <div className="drawer-body">
              {cart.length === 0 ? (
                <p style={{ color: "var(--muted)", textAlign: "center", marginTop: "40px" }}>Your cart is empty.</p>
              ) : (
                cart.map((item) => (
                  <div key={item.id} className="cart-item">
                    <img src={item.image} alt={item.title} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "13.5px", fontWeight: 700 }}>{item.title}</div>
                      <div style={{ fontSize: "12px", color: "var(--muted)" }}>SKU: {item.id}</div>
                      <div style={{ fontSize: "13.5px", fontWeight: 700, marginTop: "4px" }}>
                        RM {(item.price * item.quantity).toFixed(2)}
                      </div>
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
            {cart.length > 0 && (
              <div className="drawer-foot">
                <div className="sum-row">
                  <span>Subtotal</span>
                  <span>RM {subtotal.toFixed(2)}</span>
                </div>
                <div className="sum-row">
                  <span>Malaysia Shipping</span>
                  <span>{shipping === 0 ? "FREE" : `RM ${shipping.toFixed(2)}`}</span>
                </div>
                <div className="sum-total">
                  <span>Total Payable</span>
                  <span>RM {totalPayable.toFixed(2)}</span>
                </div>
                <button className="pay-btn pay-stripe" onClick={checkoutStripe} disabled={checkingOut}>
                  {checkingOut ? "Redirecting to Stripe..." : "Pay with FPX / Card (Stripe)"}
                </button>
                <button className="pay-btn pay-wa" onClick={checkoutWhatsApp}>
                  Pay via DuitNow QR / TNG (WhatsApp)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <footer>
        <div className="foot-inner">
          <div>
            <strong style={{ color: "#fff", fontSize: "15px" }}>Pavilion Venture (Malaysia)</strong>
            <p style={{ marginTop: "6px" }}>Dispatch Location: Shah Alam, Selangor, Malaysia</p>
            <p>Email: Support@pavilionventure.com • WhatsApp: +60 16-678 7883</p>
          </div>
          <div className="foot-links">
            <button onClick={() => navigateTo("return-policy")}>Return &amp; Refund Policy</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
