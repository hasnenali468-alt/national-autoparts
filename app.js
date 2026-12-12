(() => {
  'use strict';

  const STORAGE_KEY = 'national_autoparts_cart_v1';
  const DELIVERY_FREE_THRESHOLD = 1500;
  const DELIVERY_FEE = 79;

  const state = {
    lang: 'en',
    inclGst: false,
    vehicle: 'all',
    brand: 'all',
    category: 'all',
    sort: 'popular',
    search: '',
    paymentMethod: 'upi',
    cart: loadCart()
  };

  // DOM References
  const el = {
    langToggle: document.getElementById('langToggle'),
    langLabel: document.getElementById('langLabel'),
    gstToggle: document.getElementById('gstToggle'),
    searchInput: document.getElementById('searchInput'),
    brandFilter: document.getElementById('brandFilter'),
    sortSelect: document.getElementById('sortSelect'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    matchCount: document.getElementById('matchCount'),
    productGrid: document.getElementById('productGrid'),
    emptyState: document.getElementById('emptyState'),
    categoryPills: document.getElementById('categoryPills'),

    headerCartCount: document.getElementById('headerCartCount'),
    stickyCartBar: document.getElementById('stickyCartBar'),
    stickyCount: document.getElementById('stickyCount'),
    stickySavings: document.getElementById('stickySavings'),
    stickyTotal: document.getElementById('stickyTotal'),
    stickyCheckoutBtn: document.getElementById('stickyCheckoutBtn'),

    openCartBtn: document.getElementById('openCartBtn'),
    closeCartBtn: document.getElementById('closeCartBtn'),
    cartBackdrop: document.getElementById('cartBackdrop'),
    cartDrawer: document.getElementById('cartDrawer'),
    drawerSubtitle: document.getElementById('drawerSubtitle'),
    cartItemsWrap: document.getElementById('cartItemsWrap'),
    cartFooter: document.getElementById('cartFooter'),
    cartMrpTotal: document.getElementById('cartMrpTotal'),
    cartSavings: document.getElementById('cartSavings'),
    cartSubtotal: document.getElementById('cartSubtotal'),
    cartGst: document.getElementById('cartGst'),
    cartDelivery: document.getElementById('cartDelivery'),
    cartGrandTotal: document.getElementById('cartGrandTotal'),
    proceedCheckoutBtn: document.getElementById('proceedCheckoutBtn'),

    openQuickOrderBtn: document.getElementById('openQuickOrderBtn'),
    quickOrderModal: document.getElementById('quickOrderModal'),
    closeQuickOrderBtn: document.getElementById('closeQuickOrderBtn'),
    cancelQuickOrderBtn: document.getElementById('cancelQuickOrderBtn'),
    quickOrderBody: document.getElementById('quickOrderBody'),
    quickOrderSummary: document.getElementById('quickOrderSummary'),
    addAllQuickBtn: document.getElementById('addAllQuickBtn'),

    checkoutModal: document.getElementById('checkoutModal'),
    closeCheckoutBtn: document.getElementById('closeCheckoutBtn'),
    checkoutForm: document.getElementById('checkoutForm'),
    paymentPanel: document.getElementById('paymentPanel'),
    coItemCount: document.getElementById('coItemCount'),
    coSavings: document.getElementById('coSavings'),
    coTotalPayable: document.getElementById('coTotalPayable'),
    btnPayAmount: document.getElementById('btnPayAmount'),

    invoiceModal: document.getElementById('invoiceModal'),
    invoiceSubtext: document.getElementById('invoiceSubtext'),
    invoiceBody: document.getElementById('invoiceBody'),
    printInvoiceBtn: document.getElementById('printInvoiceBtn'),
    newOrderBtn: document.getElementById('newOrderBtn'),

    toast: document.getElementById('toast')
  };

  function loadCart() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  function formatINR(amount) {
    return '₹' + Math.round(amount).toLocaleString('en-IN');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSlabDiscountRate(qty) {
    if (qty >= 10) return 0.10;
    if (qty >= 5) return 0.05;
    return 0;
  }

  function getUnitRate(part, qty = 1) {
    const disc = getSlabDiscountRate(qty);
    return Math.round(part.wholesale * (1 - disc));
  }

  function getMarginPct(part) {
    return Math.round(((part.mrp - part.wholesale) / part.mrp) * 100);
  }

  function computeCartMetrics() {
    let totalUnits = 0;
    let mrpTotal = 0;
    let taxableSubtotal = 0;
    let totalGst = 0;
    const lines = [];

    for (const [id, qty] of Object.entries(state.cart)) {
      if (!qty || qty <= 0) continue;
      const part = PARTS_CATALOG.find(p => p.id === id);
      if (!part) continue;

      const slabRate = getSlabDiscountRate(qty);
      const unitRate = getUnitRate(part, qty);
      const lineTaxable = unitRate * qty;
      const lineGst = Math.round((lineTaxable * part.gstRate) / 100);
      const lineMrp = part.mrp * qty;

      totalUnits += qty;
      mrpTotal += lineMrp;
      taxableSubtotal += lineTaxable;
      totalGst += lineGst;

      lines.push({
        part,
        qty,
        slabRate,
        unitRate,
        lineTaxable,
        lineGst,
        lineTotalWithGst: lineTaxable + lineGst
      });
    }

    const totalWithGst = taxableSubtotal + totalGst;
    const delivery = taxableSubtotal === 0 ? 0 : (taxableSubtotal >= DELIVERY_FREE_THRESHOLD ? 0 : DELIVERY_FEE);
    const grandTotal = totalWithGst + delivery;
    const savings = Math.max(0, mrpTotal - taxableSubtotal);

    return {
      lines,
      totalUnits,
      mrpTotal,
      taxableSubtotal,
      totalGst,
      delivery,
      grandTotal,
      savings
    };
  }

  // Toast helper
  let toastTimer;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2400);
  }

  // Filter & Sort Catalog
  function getFilteredParts() {
    const q = state.search.trim().toLowerCase();

    const filtered = PARTS_CATALOG.filter(part => {
      if (state.vehicle !== 'all' && part.vehicleType !== state.vehicle && part.vehicleType !== 'Universal') {
        return false;
      }
      if (state.brand !== 'all' && part.brand !== state.brand && part.brand !== 'Universal') {
        return false;
      }
      if (state.category !== 'all' && part.category !== state.category) {
        return false;
      }
      if (q) {
        const hay = `${part.name} ${part.nameHi} ${part.oem} ${part.brand} ${part.models} ${part.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.sort === 'margin') return getMarginPct(b) - getMarginPct(a);
      if (state.sort === 'price-asc') return a.wholesale - b.wholesale;
      if (state.sort === 'price-desc') return b.wholesale - a.wholesale;
      return b.popular - a.popular;
    });

    return filtered;
  }

  function renderCatalog() {
    const items = getFilteredParts();
    el.matchCount.textContent = items.length;

    if (items.length === 0) {
      el.productGrid.innerHTML = '';
      el.emptyState.classList.remove('hidden');
      return;
    }

    el.emptyState.classList.add('hidden');

    el.productGrid.innerHTML = items.map(part => {
      const inCartQty = state.cart[part.id] || 0;
      const marginPct = getMarginPct(part);
      const displayBase = state.inclGst
        ? Math.round(part.wholesale * (1 + part.gstRate / 100))
        : part.wholesale;
      const slab5Price = Math.round(displayBase * 0.95);
      const slab10Price = Math.round(displayBase * 0.90);
      const partName = state.lang === 'hi' ? part.nameHi : part.name;
      const gstTag = state.inclGst ? `Incl. ${part.gstRate}% GST` : `+${part.gstRate}% GST`;

      const actionHtml = inCartQty > 0
        ? `<div class="qty-control-inline" data-id="${part.id}">
             <button type="button" class="js-dec" aria-label="Decrease quantity">−</button>
             <span>${inCartQty} ${part.unit} in Cart</span>
             <button type="button" class="js-inc" aria-label="Increase quantity">+</button>
           </div>`
        : `<button type="button" class="btn btn-primary btn-block js-add-one" data-id="${part.id}">
             + Add to Cart
           </button>`;

      return `
        <article class="part-card">
          <div class="part-visual">
            <span class="oem-chip">${part.oem}</span>
            <span class="margin-chip">${marginPct}% Margin</span>
            <img src="${part.image}" alt="${escapeHtml(part.name)}" loading="lazy" />
            <span class="fit-chip">${part.vehicleType} • ${part.brand}</span>
          </div>
          <div class="part-body">
            <div class="part-meta-row">
              <span>HSN ${part.hsn} • ${gstTag}</span>
              <span class="stock-ok">● ${part.stock} in stock</span>
            </div>
            <h3 class="part-title">${escapeHtml(partName)}</h3>
            <p class="part-fit-models" title="${escapeHtml(part.models)}">Fits: ${escapeHtml(part.models)}</p>

            <div class="price-block">
              <div class="price-top">
                <span class="wholesale-price">${formatINR(displayBase)} <small style="font-size:11px;font-weight:600;color:var(--muted)">/${part.unit}</small></span>
                <span class="mrp-strike">MRP ${formatINR(part.mrp)}</span>
              </div>
              <div class="slab-hint">
                <span>5+ pcs: <strong>${formatINR(slab5Price)}</strong></span>
                <span>10+ pcs: <strong>${formatINR(slab10Price)}</strong></span>
              </div>
            </div>

            <div class="card-actions">
              <div class="quick-pack-row">
                <button type="button" class="pack-btn js-pack" data-id="${part.id}" data-qty="1">+1 ${part.unit}</button>
                <button type="button" class="pack-btn js-pack" data-id="${part.id}" data-qty="5">+5 (-5%)</button>
                <button type="button" class="pack-btn js-pack" data-id="${part.id}" data-qty="10">+10 (-10%)</button>
              </div>
              ${actionHtml}
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function updateCartUI() {
    const metrics = computeCartMetrics();

    el.headerCartCount.textContent = metrics.totalUnits;
    el.drawerSubtitle.textContent = `${metrics.totalUnits} items • Bulk slab discounts auto-applied`;

    if (metrics.totalUnits > 0) {
      el.stickyCartBar.classList.remove('hidden');
      el.stickyCount.textContent = metrics.totalUnits;
      el.stickySavings.textContent = formatINR(metrics.savings);
      el.stickyTotal.textContent = formatINR(metrics.grandTotal);
      el.cartFooter.classList.remove('hidden');
    } else {
      el.stickyCartBar.classList.add('hidden');
      el.cartFooter.classList.add('hidden');
    }

    if (metrics.lines.length === 0) {
      el.cartItemsWrap.innerHTML = `
        <div class="cart-empty-box">
          <div style="font-size:40px;margin-bottom:8px;">🛒</div>
          <h3 style="margin:0 0 6px;color:var(--ink);">Your Cart is Empty</h3>
          <p style="margin:0 0 14px;">Add single parts or use +5 / +10 pack buttons for instant retailer slab discounts.</p>
          <button type="button" class="btn btn-outline btn-sm" id="emptyCartBrowseBtn">Browse Autoparts</button>
        </div>
      `;
      const browseBtn = document.getElementById('emptyCartBrowseBtn');
      if (browseBtn) browseBtn.addEventListener('click', closeCartDrawer);
    } else {
      el.cartItemsWrap.innerHTML = metrics.lines.map(({ part, qty, slabRate, unitRate, lineTaxable }) => {
        const slabBadge = slabRate > 0
          ? `<span class="slab-pill">-${Math.round(slabRate * 100)}% Bulk</span>`
          : '';
        return `
          <div class="cart-item">
            <div class="cart-item-thumb"><img src="${part.image}" alt="${escapeHtml(part.name)}" /></div>
            <div class="cart-item-info">
              <h4 class="cart-item-title">${escapeHtml(part.name)}</h4>
              <div class="cart-item-meta">${part.oem} • ${formatINR(unitRate)}/${part.unit} ${slabBadge}</div>
              <div class="cart-item-controls">
                <div class="mini-stepper">
                  <button type="button" class="js-cart-dec" data-id="${part.id}">−</button>
                  <span>${qty}</span>
                  <button type="button" class="js-cart-inc" data-id="${part.id}">+</button>
                </div>
                <div class="cart-item-price">
                  <strong>${formatINR(lineTaxable)}</strong>
                  <button type="button" class="remove-btn js-cart-remove" data-id="${part.id}">Remove</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    el.cartMrpTotal.textContent = formatINR(metrics.mrpTotal);
    el.cartSavings.textContent = `-${formatINR(metrics.savings)}`;
    el.cartSubtotal.textContent = formatINR(metrics.taxableSubtotal);
    el.cartGst.textContent = formatINR(metrics.totalGst);
    el.cartDelivery.textContent = metrics.delivery === 0
      ? 'FREE (Order ≥ ₹1,500)'
      : formatINR(metrics.delivery);
    el.cartGrandTotal.textContent = formatINR(metrics.grandTotal);

    // Sync Checkout Summary too
    el.coItemCount.textContent = `${metrics.totalUnits} pcs`;
    el.coSavings.textContent = formatINR(metrics.savings);
    el.coTotalPayable.textContent = formatINR(metrics.grandTotal);
    el.btnPayAmount.textContent = formatINR(metrics.grandTotal);
  }

  function addToCart(id, delta) {
    const part = PARTS_CATALOG.find(p => p.id === id);
    if (!part) return;
    const current = state.cart[id] || 0;
    const next = Math.max(0, Math.min(part.stock, current + delta));
    if (next === 0) {
      delete state.cart[id];
    } else {
      state.cart[id] = next;
    }
    saveCart();
    renderCatalog();
    updateCartUI();

    if (delta > 0) {
      const slab = getSlabDiscountRate(next);
      const slabNote = slab > 0 ? ` (${Math.round(slab * 100)}% bulk off active!)` : '';
      showToast(`Added ${part.name} • Qty: ${next}${slabNote}`);
    }
  }

  function setCartQty(id, qty) {
    const part = PARTS_CATALOG.find(p => p.id === id);
    if (!part) return;
    const clean = Math.max(0, Math.min(part.stock, qty));
    if (clean === 0) {
      delete state.cart[id];
    } else {
      state.cart[id] = clean;
    }
    saveCart();
    renderCatalog();
    updateCartUI();
  }

  // Drawer Open / Close
  function openCartDrawer() {
    el.cartBackdrop.classList.remove('hidden');
    el.cartDrawer.classList.add('open');
    el.cartDrawer.setAttribute('aria-hidden', 'false');
  }

  function closeCartDrawer() {
    el.cartBackdrop.classList.add('hidden');
    el.cartDrawer.classList.remove('open');
    el.cartDrawer.setAttribute('aria-hidden', 'true');
  }

  // Quick Bulk Order Pad
  function openQuickOrderModal() {
    el.quickOrderBody.innerHTML = PARTS_CATALOG.map(part => {
      const existing = state.cart[part.id] || 0;
      return `
        <tr>
          <td>
            <strong>${escapeHtml(part.name)}</strong><br/>
            <span style="font-family:var(--font-mono);font-size:11px;color:var(--muted)">${part.oem}</span>
          </td>
          <td style="font-size:12px;color:var(--ink-2)">${part.brand} • ${part.vehicleType}</td>
          <td style="font-family:var(--font-mono);font-weight:700">${formatINR(part.wholesale)}</td>
          <td>
            <input
              type="number"
              min="0"
              max="${part.stock}"
              value="${existing}"
              class="quick-qty-input"
              data-id="${part.id}"
              aria-label="Quantity for ${escapeHtml(part.name)}"
            />
          </td>
        </tr>
      `;
    }).join('');
    updateQuickPadSummary();
    el.quickOrderModal.classList.remove('hidden');
  }

  function updateQuickPadSummary() {
    const inputs = el.quickOrderBody.querySelectorAll('.quick-qty-input');
    let selectedSkus = 0;
    let totalUnits = 0;
    inputs.forEach(inp => {
      const val = parseInt(inp.value, 10) || 0;
      if (val > 0) {
        selectedSkus++;
        totalUnits += val;
      }
    });
    el.quickOrderSummary.textContent = `${selectedSkus} parts • ${totalUnits} total pcs`;
  }

  function closeQuickOrderModal() {
    el.quickOrderModal.classList.add('hidden');
  }

  // Payment Method Dynamic Panel
  function renderPaymentPanel() {
    const m = state.paymentMethod;
    if (m === 'upi') {
      el.paymentPanel.innerHTML = `
        <div class="upi-box">
          <svg class="upi-qr" viewBox="0 0 64 64" fill="#0F172A" aria-label="UPI QR Code">
            <rect x="4" y="4" width="18" height="18" fill="none" stroke="#0F172A" stroke-width="3"/>
            <rect x="9" y="9" width="8" height="8"/>
            <rect x="42" y="4" width="18" height="18" fill="none" stroke="#0F172A" stroke-width="3"/>
            <rect x="47" y="9" width="8" height="8"/>
            <rect x="4" y="42" width="18" height="18" fill="none" stroke="#0F172A" stroke-width="3"/>
            <rect x="9" y="47" width="8" height="8"/>
            <rect x="27" y="6" width="5" height="5"/><rect x="27" y="15" width="5" height="10"/>
            <rect x="6" y="27" width="12" height="5"/><rect x="24" y="27" width="16" height="10" fill="#EA580C"/>
            <rect x="44" y="27" width="14" height="5"/><rect x="27" y="44" width="8" height="14"/>
            <rect x="40" y="42" width="18" height="6"/><rect x="44" y="52" width="12" height="6"/>
          </svg>
          <div style="flex:1">
            <div class="field-group">
              <label for="upiIdInput">Enter UPI ID or Scan QR on Order</label>
              <input id="upiIdInput" type="text" placeholder="e.g. sharmaauto@okicici (optional)" />
            </div>
            <div class="upi-apps">
              <span class="upi-app-chip">GPay</span>
              <span class="upi-app-chip">PhonePe</span>
              <span class="upi-app-chip">Paytm</span>
              <span class="upi-app-chip">BHIM UPI</span>
            </div>
          </div>
        </div>
      `;
    } else if (m === 'cod') {
      el.paymentPanel.innerHTML = `
        <strong>Cash / QR on Shop Delivery</strong>
        <p style="margin:4px 0 0;color:var(--ink-2)">
          Pay zero advance today. Inspect sealed OEM boxes at your shop counter and pay via cash or delivery-boy UPI QR.
        </p>
      `;
    } else if (m === 'card') {
      el.paymentPanel.innerHTML = `
        <div class="field-group" style="margin-bottom:8px">
          <label for="cardNumInput">Card Number (Visa / Mastercard / RuPay)</label>
          <input id="cardNumInput" type="text" maxlength="19" placeholder="4532 •••• •••• 8910" required />
        </div>
        <div class="form-row">
          <div class="field-group">
            <label for="cardExpInput">Expiry (MM/YY)</label>
            <input id="cardExpInput" type="text" maxlength="5" placeholder="09/29" required />
          </div>
          <div class="field-group">
            <label for="cardCvvInput">CVV</label>
            <input id="cardCvvInput" type="password" maxlength="4" placeholder="•••" required />
          </div>
        </div>
      `;
    } else if (m === 'netbanking') {
      el.paymentPanel.innerHTML = `
        <div class="field-group">
          <label for="bankSelect">Select Your Business / Personal Bank</label>
          <select id="bankSelect">
            <option value="SBI">State Bank of India (SBI)</option>
            <option value="HDFC">HDFC Bank</option>
            <option value="ICICI">ICICI Bank</option>
            <option value="Axis">Axis Bank</option>
            <option value="Kotak">Kotak Mahindra Bank</option>
            <option value="PNB">Punjab National Bank</option>
          </select>
        </div>
      `;
    } else if (m === 'khata') {
      el.paymentPanel.innerHTML = `
        <strong>14-Day Interest-Free Retailer Khata</strong>
        <p style="margin:4px 0 0;color:var(--ink-2)">
          Eligible for shops with a valid mobile number &amp; GSTIN/Shop address. Repay easily in 14 days via UPI after selling the parts!
        </p>
      `;
    }
  }

  function openCheckoutModal() {
    const metrics = computeCartMetrics();
    if (metrics.totalUnits === 0) {
      showToast('Please add at least 1 autopart to cart first.');
      return;
    }
    closeCartDrawer();
    renderPaymentPanel();
    el.checkoutModal.classList.remove('hidden');
  }

  function closeCheckoutModal() {
    el.checkoutModal.classList.add('hidden');
  }

  function getPaymentMethodLabel(method) {
    const map = {
      upi: 'UPI Instant Pay',
      cod: 'Cash on Delivery (Pay at Shop)',
      card: 'Credit / Debit / RuPay Card',
      netbanking: 'Net Banking (IMPS/NEFT)',
      khata: '14-Day Retailer Khata Credit'
    };
    return map[method] || method;
  }

  function handleCheckoutSubmit(e) {
    e.preventDefault();
    const metrics = computeCartMetrics();
    if (metrics.totalUnits === 0) return;

    const shopName = document.getElementById('shopName').value.trim();
    const ownerPhone = document.getElementById('ownerPhone').value.trim();
    const gstin = document.getElementById('gstinInput').value.trim().toUpperCase();
    const pincode = document.getElementById('pincodeInput').value.trim();
    const shopAddress = document.getElementById('shopAddress').value.trim();

    const orderId = 'NA-' + Math.floor(100000 + Math.random() * 900000);
    const nowStr = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    const payLabel = getPaymentMethodLabel(state.paymentMethod);
    const payStatus = state.paymentMethod === 'cod'
      ? 'Pay on Delivery'
      : state.paymentMethod === 'khata'
        ? 'Due in 14 Days (Khata)'
        : 'Paid Successfully';

    el.invoiceSubtext.textContent = `Order #${orderId} • ${nowStr} • ${payStatus}`;

    const rowsHtml = metrics.lines.map(({ part, qty, unitRate, lineTaxable, lineGst }) => `
      <tr>
        <td>
          <strong>${escapeHtml(part.name)}</strong><br/>
          <small style="color:var(--muted)">${part.oem} • HSN ${part.hsn}</small>
        </td>
        <td>${qty} ${part.unit}</td>
        <td>${formatINR(unitRate)}</td>
        <td>${formatINR(lineGst)} (${part.gstRate}%)</td>
        <td><strong>${formatINR(lineTaxable + lineGst)}</strong></td>
      </tr>
    `).join('');

    el.invoiceBody.innerHTML = `
      <div class="invoice-meta-grid">
        <div>
          <strong style="font-size:11px;color:var(--muted);text-transform:uppercase">Billed To (Retailer)</strong>
          <div style="font-weight:800;font-size:14.5px;margin-top:2px">${escapeHtml(shopName)}</div>
          <div>${escapeHtml(shopAddress)} — ${escapeHtml(pincode)}</div>
          <div>Phone: +91 ${escapeHtml(ownerPhone)}</div>
          ${gstin ? `<div>GSTIN: <code>${escapeHtml(gstin)}</code></div>` : ''}
        </div>
        <div>
          <strong style="font-size:11px;color:var(--muted);text-transform:uppercase">Dispatch &amp; Payment</strong>
          <div style="margin-top:2px"><strong>Method:</strong> ${escapeHtml(payLabel)}</div>
          <div><strong>Status:</strong> ${escapeHtml(payStatus)}</div>
          <div><strong>Estimated Delivery:</strong> Next Business Day</div>
          <div><strong>Retailer Margin Saved:</strong> <span class="text-green">${formatINR(metrics.savings)}</span></div>
        </div>
      </div>

      <table class="invoice-table">
        <thead>
          <tr>
            <th>Part &amp; HSN</th>
            <th>Qty</th>
            <th>Rate</th>
            <th>GST</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div style="max-width:300px;margin-left:auto;display:flex;flex-direction:column;gap:5px">
        <div class="bd-row"><span>Taxable Wholesale Value</span><span>${formatINR(metrics.taxableSubtotal)}</span></div>
        <div class="bd-row"><span>Total GST (CGST+SGST)</span><span>${formatINR(metrics.totalGst)}</span></div>
        <div class="bd-row"><span>Delivery Fee</span><span>${metrics.delivery === 0 ? 'FREE' : formatINR(metrics.delivery)}</span></div>
        <div class="bd-divider"></div>
        <div class="bd-row total-row"><strong>Invoice Total</strong><strong>${formatINR(metrics.grandTotal)}</strong></div>
      </div>
    `;

    // Clear cart after confirmed order
    state.cart = {};
    saveCart();
    renderCatalog();
    updateCartUI();

    closeCheckoutModal();
    el.invoiceModal.classList.remove('hidden');
  }

  function applyLanguage() {
    const dict = I18N[state.lang] || I18N.en;
    document.querySelectorAll('[data-i18n]').forEach(node => {
      const key = node.getAttribute('data-i18n');
      if (dict[key]) {
        node.textContent = dict[key];
      }
    });
    el.langLabel.textContent = state.lang === 'en' ? 'Hinglish Mode' : 'English Mode';
    renderCatalog();
  }

  function resetAllFilters() {
    state.vehicle = 'all';
    state.brand = 'all';
    state.category = 'all';
    state.search = '';
    state.sort = 'popular';
    el.searchInput.value = '';
    el.brandFilter.value = 'all';
    el.sortSelect.value = 'popular';

    document.querySelectorAll('.v-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.vehicle === 'all');
    });
    document.querySelectorAll('.cat-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.category === 'all');
    });

    renderCatalog();
  }

  function bindEvents() {
    // Language & GST toggles
    el.langToggle.addEventListener('click', () => {
      state.lang = state.lang === 'en' ? 'hi' : 'en';
      applyLanguage();
    });

    el.gstToggle.addEventListener('change', e => {
      state.inclGst = e.target.checked;
      renderCatalog();
    });

    // Search & keyboard shortcut "/"
    el.searchInput.addEventListener('input', e => {
      state.search = e.target.value;
      renderCatalog();
    });

    document.addEventListener('keydown', e => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        el.searchInput.focus();
      } else if (e.key === 'Escape') {
        closeCartDrawer();
        closeQuickOrderModal();
        closeCheckoutModal();
      }
    });

    // Vehicle Tabs
    document.querySelectorAll('.v-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.v-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        state.vehicle = tab.dataset.vehicle;
        renderCatalog();
      });
    });

    // Brand & Sort
    el.brandFilter.addEventListener('change', e => {
      state.brand = e.target.value;
      renderCatalog();
    });

    el.sortSelect.addEventListener('change', e => {
      state.sort = e.target.value;
      renderCatalog();
    });

    // Category Pills
    el.categoryPills.addEventListener('click', e => {
      const pill = e.target.closest('.cat-pill');
      if (!pill) return;
      el.categoryPills.querySelectorAll('.cat-pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      state.category = pill.dataset.category;
      renderCatalog();
    });

    el.resetFiltersBtn.addEventListener('click', resetAllFilters);
    el.emptyResetBtn.addEventListener('click', resetAllFilters);

    // Product Grid Actions (Event Delegation)
    el.productGrid.addEventListener('click', e => {
      const packBtn = e.target.closest('.js-pack');
      if (packBtn) {
        addToCart(packBtn.dataset.id, parseInt(packBtn.dataset.qty, 10));
        return;
      }
      const addOneBtn = e.target.closest('.js-add-one');
      if (addOneBtn) {
        addToCart(addOneBtn.dataset.id, 1);
        return;
      }
      const incBtn = e.target.closest('.js-inc');
      if (incBtn) {
        const id = incBtn.closest('.qty-control-inline').dataset.id;
        addToCart(id, 1);
        return;
      }
      const decBtn = e.target.closest('.js-dec');
      if (decBtn) {
        const id = decBtn.closest('.qty-control-inline').dataset.id;
        addToCart(id, -1);
      }
    });

    // Cart Drawer Events
    el.openCartBtn.addEventListener('click', openCartDrawer);
    el.stickyCheckoutBtn.addEventListener('click', openCartDrawer);
    el.closeCartBtn.addEventListener('click', closeCartDrawer);
    el.cartBackdrop.addEventListener('click', closeCartDrawer);

    el.cartItemsWrap.addEventListener('click', e => {
      const inc = e.target.closest('.js-cart-inc');
      if (inc) return addToCart(inc.dataset.id, 1);
      const dec = e.target.closest('.js-cart-dec');
      if (dec) return addToCart(dec.dataset.id, -1);
      const rem = e.target.closest('.js-cart-remove');
      if (rem) return setCartQty(rem.dataset.id, 0);
    });

    el.proceedCheckoutBtn.addEventListener('click', openCheckoutModal);

    // Quick Bulk Order Pad
    el.openQuickOrderBtn.addEventListener('click', openQuickOrderModal);
    el.closeQuickOrderBtn.addEventListener('click', closeQuickOrderModal);
    el.cancelQuickOrderBtn.addEventListener('click', closeQuickOrderModal);
    el.quickOrderBody.addEventListener('input', updateQuickPadSummary);

    el.addAllQuickBtn.addEventListener('click', () => {
      const inputs = el.quickOrderBody.querySelectorAll('.quick-qty-input');
      let updatedCount = 0;
      inputs.forEach(inp => {
        const id = inp.dataset.id;
        const val = parseInt(inp.value, 10) || 0;
        if (val > 0) {
          state.cart[id] = val;
          updatedCount++;
        } else {
          delete state.cart[id];
        }
      });
      saveCart();
      renderCatalog();
      updateCartUI();
      closeQuickOrderModal();
      if (updatedCount > 0) {
        showToast(`Updated cart with ${updatedCount} parts from Quick Bulk Pad!`);
        openCartDrawer();
      }
    });

    // Checkout Payment Method Selection
    document.querySelectorAll('.pay-option').forEach(opt => {
      opt.addEventListener('click', () => {
        document.querySelectorAll('.pay-option').forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        const radio = opt.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
        state.paymentMethod = opt.dataset.method;
        renderPaymentPanel();
      });
    });

    el.closeCheckoutBtn.addEventListener('click', closeCheckoutModal);
    el.checkoutForm.addEventListener('submit', handleCheckoutSubmit);

    // Invoice Actions
    el.printInvoiceBtn.addEventListener('click', () => window.print());
    el.newOrderBtn.addEventListener('click', () => {
      el.invoiceModal.classList.add('hidden');
      el.checkoutForm.reset();
    });
  }

  // Initialize
  bindEvents();
  renderCatalog();
  updateCartUI();
})();
