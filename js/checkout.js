// ===== OK MART - COMPLETE CHECKOUT PAGE =====

(function() {
  'use strict';

  // ========== DOM Elements ==========
  const loadingState = document.getElementById('loadingState');
  const checkoutContent = document.getElementById('checkoutContent');
  const addressDisplayDiv = document.getElementById('addressDisplay');
  const orderItemsList = document.getElementById('orderItemsList');
  const summarySubtotal = document.getElementById('summarySubtotal');
  const summaryDelivery = document.getElementById('summaryDelivery');
  const summaryTotal = document.getElementById('summaryTotal');
  const summaryReferralRow = document.getElementById('summaryReferralRow');
  const summaryReferralLabel = document.getElementById('summaryReferralLabel');
  const summaryReferral = document.getElementById('summaryReferral');
  const summaryWalletRow = document.getElementById('summaryWalletRow');
  const summaryWallet = document.getElementById('summaryWallet');
  const walletApplyRow = document.getElementById('walletApplyRow');
  const walletApplyCheck = document.getElementById('walletApplyCheck');
  const walletApplyLabel = document.getElementById('walletApplyLabel');
  const placeOrderBtn = document.getElementById('placeOrderBtn');
  const successModal = document.getElementById('successModal');
  const trackOrderBtn = document.getElementById('trackOrderBtn');
  const continueShoppingBtn = document.getElementById('continueShoppingBtn');
  const deliverySlotContainer = document.getElementById('deliverySlotContainer');
  const deliverySlot = document.getElementById('deliverySlot');
  const progressFill = document.getElementById('progressFill');
  const progressLabel = document.getElementById('progressLabel');

  // ========== State ==========
  let cart = [];
  let allProducts = [];
  let userAddress = null;
  let currentDeliveryType = 'quick';
  let currentPaymentMethod = 'cod';
  let orderTotal = 0; // live bill total, for the dynamic UPI QR
  let deliveryCharge = window.BASE_DELIVERY_CHARGE || 39;
  let walletBalance = 0;
  let walletUse = false;
  let walletCapped = 0;
  let subtotal = 0;
  // ✅ common.js का centralized threshold use करें
  const FREE_DELIVERY_THRESHOLD = window.FREE_DELIVERY_THRESHOLD || 199;
  const ADMIN_WHATSAPP = '919982239821';

  // ========== Load Data ==========
  async function loadData() {
    try {
      loadingState.style.display = 'block';
      
      // Load products
      if (window.fetchProducts) {
        allProducts = await fetchProducts();
      }
      
      // Load cart
      loadCart();
      
      // Load user address from localStorage
      loadUserAddress();
      
      // Render address section
      renderAddressSection();
      
      // Wallet balance (logged-in users only; best-effort, never blocks)
      try {
        const wUser = JSON.parse(localStorage.getItem('okmart_user') || 'null');
        if (wUser && wUser.uid && window.okmartWallet) {
          walletBalance = await window.okmartWallet.getBalance();
          if (walletBalance > 0 && walletApplyRow) walletApplyRow.style.display = 'flex';
          if (walletApplyCheck) walletApplyCheck.addEventListener('change', function () {
            walletUse = walletApplyCheck.checked;
            renderOrderSummary();
          });
        }
      } catch (e) {}
      // Render order summary
      renderOrderSummary();
      
      loadingState.style.display = 'none';
      checkoutContent.style.display = 'grid';
      applyDeliveryZone();
      
    } catch (error) {
      console.error('Error loading data:', error);
      loadingState.innerHTML = '<div class="spinner"></div><p>Error loading checkout. Please refresh.</p>';
    }
  }

  // ========== Load Cart ==========
  function loadCart() {
    const savedCart = localStorage.getItem('okmart_cart');
    if (savedCart) {
      try {
        cart = JSON.parse(savedCart);
      } catch(e) { 
        cart = []; 
      }
    }
    
    if (cart.length === 0) {
      window.location.href = '/cart.html';
    }
  }

  // ========== Load User Address ==========
  function loadUserAddress() {
    const savedAddress = localStorage.getItem('okmart_user_address');
    if (savedAddress) {
      try {
        userAddress = JSON.parse(savedAddress);
      } catch(e) {
        userAddress = null;
      }
    }
  }

  // ========== Render Address Section ==========
  function renderAddressSection() {
    if (!addressDisplayDiv) return;
    
    if (userAddress && userAddress.name && userAddress.phone && userAddress.address) {
      addressDisplayDiv.innerHTML = `
        <div class="address-card">
          <div class="address-name">${escapeHtml(userAddress.name)}</div>
          <div class="address-phone">📞 ${escapeHtml(userAddress.phone)}</div>
          <div class="address-text">📍 ${escapeHtml(userAddress.address)} ${userAddress.city ? ', ' + escapeHtml(userAddress.city) : ''} ${userAddress.pincode ? '- ' + escapeHtml(userAddress.pincode) : ''}</div>
          <button class="edit-address-btn" id="editAddressBtn">Edit Address</button>
        </div>
      `;
      
      const editBtn = document.getElementById('editAddressBtn');
      if (editBtn) {
        editBtn.addEventListener('click', () => {
          renderInlineAddressForm(userAddress);
        });
      }
    } else {
      renderInlineAddressForm(null);
    }  }

  // ========== Inline Address Form (no profile redirect) ==========
  // Used when no address is saved yet, and by Edit Address. Saves to the
  // same localStorage keys checkout reads, then re-renders + re-checks zone.
  function renderInlineAddressForm(prefill) {
    if (!addressDisplayDiv) return;
    const p = prefill || {};
    addressDisplayDiv.innerHTML = `
        <div class="address-card">
          <h3>Delivery Address</h3>
          <p>Order karne se pehle apna proper address daalein.</p>
          <input id="coName" class="form-input" placeholder="Full name" value="${escapeHtml(p.name || '')}">
          <input id="coPhone" class="form-input" placeholder="10-digit mobile number" inputmode="numeric" maxlength="10" value="${escapeHtml(p.phone || '')}">
          <textarea id="coAddress" class="form-input" placeholder="House / Flat / Street / Area" rows="2">${escapeHtml(p.address || '')}</textarea>
          <input id="coLandmark" class="form-input" placeholder="Landmark (optional)" value="${escapeHtml(p.landmark || '')}">
          <input id="coCity" class="form-input" placeholder="City" value="${escapeHtml(p.city || '')}">
          <input id="coPincode" class="form-input" placeholder="6-digit pincode" inputmode="numeric" maxlength="6" value="${escapeHtml(p.pincode || '')}">
          <div id="coAddressError" style="display:none;color:#dc2626;font-size:.85rem;margin-top:8px;"></div>
          <button class="add-address-btn" id="coSaveAddressBtn" style="margin-top:10px;">Save Address</button>
        </div>
      `;
    const saveBtn = document.getElementById('coSaveAddressBtn');
    if (saveBtn) saveBtn.addEventListener('click', saveInlineAddress);
  }
  function saveInlineAddress() {
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    const name = val('coName');
    const phone = val('coPhone');
    const address = val('coAddress');
    const landmark = val('coLandmark');
    const city = val('coCity');
    const pincode = val('coPincode');
    const errEl = document.getElementById('coAddressError');
    const fail = (msg) => {
      if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
      else showToast(msg, 'error');
    };
    if (!name) return fail('Please enter your full name');
    if (!/^[6-9]\d{9}$/.test(phone)) return fail('Please enter a valid 10-digit mobile number');
    if (!address) return fail('Please enter House / Flat / Street / Area');
    if (!city) return fail('Please enter City');
    if (!/^\d{6}$/.test(pincode)) return fail('Please enter a valid 6-digit pincode');
    const addr = { name, phone, address, landmark, city, pincode };
    try {
      localStorage.setItem('okmart_user_address', JSON.stringify(addr));
      const list = JSON.parse(localStorage.getItem('okmart_user_addresses') || '[]');
      if (!list.some(a => a.address === address && a.pincode === pincode)) {
        list.push({ id: Date.now().toString(), ...addr, isDefault: list.length === 0 });
        localStorage.setItem('okmart_user_addresses', JSON.stringify(list));
      }
    } catch (e) {}
    userAddress = addr;
    renderAddressSection();
    renderOrderSummary();
    applyDeliveryZone();
    showToast('Address saved!', 'success');
  }

  // ========== Render Order Summary ==========
  function renderOrderSummary() {
    subtotal = 0;
    const items = cart.map(item => {
      const product = allProducts.find(p => p.id === item.id) || item;
      const quantity = item.quantity || 1;
      const itemTotal = product.price * quantity;
      subtotal += itemTotal;
      
      return `
        <div class="order-item">
          <img src="${product.image}" class="order-item-image" onerror="this.src='https://via.placeholder.com/50'">
          <div class="order-item-details">
            <div class="order-item-name">${escapeHtml(product.name)}</div>
            <div class="order-item-price">₹${product.price} × ${quantity}</div>
          </div>
          <div class="order-item-quantity">₹${itemTotal}</div>
        </div>
      `;
    }).join('');
    
    orderItemsList.innerHTML = items || '<div style="text-align:center;padding:20px;color:#6b7280;">No items</div>';
    
    // Calculate delivery charge dynamically
    const settings = typeof window.getStoreSettings === 'function' ? window.getStoreSettings() : {};
    const deliveryCalc = typeof window.calculateDelivery === 'function'
      ? window.calculateDelivery(subtotal)
      : { deliveryCharge: subtotal >= (window.FREE_DELIVERY_THRESHOLD || 199) ? 0 : 39, threshold: 199, remainingForFree: Math.max(0, 199 - subtotal), percentForFree: Math.min(100, (subtotal / 199) * 100) };
      
    let delivery = deliveryCalc.deliveryCharge;
    if (currentDeliveryType === 'scheduled' && delivery > 0) {
      delivery = Math.round(delivery * 0.75); // Scheduled discount
    }
    deliveryCharge = delivery;
    
    const handlingFee = settings.handlingFee || settings.packagingFee || 0;
    const convenienceFee = settings.convenienceFee || 0;
    const refDisc = (typeof window.okmartReferralDiscount === 'function') ? window.okmartReferralDiscount() : { amount: 0, type: null, code: null, docId: null };
    const refCapped = Math.min(refDisc.amount || 0, subtotal + deliveryCharge + handlingFee + convenienceFee);
    // GST (2026-11-13): same formula as cart (common.js calculateOrderTotals)
    // — GST on the amount after referral discount; 0 today (gstRate is 0).
    const gstRate = Number(settings.gstRate || 0);
    const taxAmount = gstRate > 0 ? Math.round(((subtotal - refCapped) * gstRate) / 100) : 0;
    const walletBase = subtotal + deliveryCharge + handlingFee + convenienceFee - refCapped + taxAmount;
    walletCapped = (walletUse && walletBalance > 0) ? Math.min(walletBalance, walletBase) : 0;
    const total = walletBase - walletCapped;
    orderTotal = total;
    
    summarySubtotal.textContent = `₹${subtotal}`;
    summaryDelivery.textContent = deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`;
    const summaryHandlingRow = document.getElementById('summaryHandlingRow');
    const summaryHandling = document.getElementById('summaryHandling');
    if (summaryHandlingRow) summaryHandlingRow.style.display = handlingFee > 0 ? 'flex' : 'none';
    if (summaryHandling) summaryHandling.textContent = `₹${handlingFee}`;
    const summaryConvenienceRow = document.getElementById('summaryConvenienceRow');
    const summaryConvenience = document.getElementById('summaryConvenience');
    if (summaryConvenienceRow) summaryConvenienceRow.style.display = convenienceFee > 0 ? 'flex' : 'none';
    if (summaryConvenience) summaryConvenience.textContent = `₹${convenienceFee}`;
    summaryTotal.textContent = `₹${total}`;
    
    // Dynamic delivery-option labels (2026-11-13): show the actual charge
    // per option — FREE at/above the threshold, else base / 0.75x base.
    const quickPriceEl = document.getElementById('quickPrice');
    const schedPriceEl = document.getElementById('scheduledPrice');
    if (quickPriceEl) quickPriceEl.textContent = deliveryCalc.deliveryCharge === 0 ? 'FREE' : '₹' + deliveryCalc.deliveryCharge;
    if (schedPriceEl) schedPriceEl.textContent = deliveryCalc.deliveryCharge === 0 ? 'FREE' : '₹' + Math.round(deliveryCalc.deliveryCharge * 0.75);
    const summaryGstRow = document.getElementById('summaryGstRow');
    const summaryGst = document.getElementById('summaryGst');
    const summaryGstLabel = document.getElementById('summaryGstLabel');
    if (summaryGstRow) summaryGstRow.style.display = taxAmount > 0 ? 'flex' : 'none';
    if (summaryGst) summaryGst.textContent = '₹' + taxAmount;
    if (summaryGstLabel) summaryGstLabel.textContent = 'GST' + (gstRate > 0 ? ' (' + gstRate + '%)' : '');
    if (summaryReferralRow) {
      if (refCapped > 0) {
        summaryReferralRow.style.display = 'flex';
        summaryReferralLabel.textContent = refDisc.type === 'reward' ? 'Referral reward' : 'Referral discount';
        summaryReferral.textContent = '−₹' + refCapped;
      } else {
        summaryReferralRow.style.display = 'none';
      }
    }
    if (summaryWalletRow) {
      if (walletCapped > 0) {
        summaryWalletRow.style.display = 'flex';
        summaryWallet.textContent = ' \u2212\u20B9' + walletCapped;
      } else {
        summaryWalletRow.style.display = 'none';
      }
    }
    if (walletApplyLabel) {
      walletApplyLabel.textContent = walletBalance > 0
        ? ('Wallet balance: \u20B9' + walletBalance + (walletCapped > 0 ? (' \u2014 \u20B9' + walletCapped + ' use hoga') : ' \u2014 checkout par use karo'))
        : 'Wallet balance use karo';
    }
    
    // Update free delivery progress
    const threshold = deliveryCalc.threshold || window.FREE_DELIVERY_THRESHOLD || 199;
    const remaining = Math.max(0, threshold - subtotal);
    const percent = Math.min(100, (subtotal / threshold) * 100);
    progressFill.style.width = `${percent}%`;
    if (remaining <= 0) {
      progressLabel.innerHTML = '🎉 Free delivery unlocked! 🎉';
    } else {
      progressLabel.innerHTML = `Add ₹${remaining} more for FREE delivery 🎁`;
    }
    updateUpiQr();
  }

  // ========== Update Delivery Charge ==========
  function updateDeliveryCharge() {
    const selected = document.querySelector('input[name="deliveryType"]:checked');
    if (selected) {
      currentDeliveryType = selected.value;
    }
    renderOrderSummary();
  }

  // ========== Toggle Delivery Slot ==========
  function toggleDeliverySlot() {
    const selected = document.querySelector('input[name="deliveryType"]:checked');
    if (selected && selected.value === 'scheduled') {
      deliverySlotContainer.style.display = 'block';
    } else {
      deliverySlotContainer.style.display = 'none';
    }
    updateDeliveryCharge();
  }

  // ========== Delivery zone: quick areas vs 1-5 day standard areas ==========
  // Pincode doc deliveryType 'scheduled' means standard delivery (1-5 days):
  // Quick option is disabled, Scheduled becomes the only choice, and the
  // order record + WhatsApp message carry 'Delivery in 1-5 days'.
  let zoneIsStandard = false;
  async function applyDeliveryZone() {
    const note = document.getElementById('zoneDeliveryNote');
    const quickRadio = document.querySelector('input[name="deliveryType"][value="quick"]');
    const schedRadio = document.querySelector('input[name="deliveryType"][value="scheduled"]');
    const schedSmall = document.getElementById('scheduledSmall');
    if (!userAddress || !userAddress.pincode || !window.DeliverySystem) return;
    try {
      const info = await window.DeliverySystem.checkServiceability(userAddress.pincode);
      if (!info.serviceable) return; // blocked/unknown: gate + fail-open handle it
      if (info.deliveryType === 'scheduled') {
        zoneIsStandard = true;
        if (quickRadio) { quickRadio.disabled = true; quickRadio.closest('label').style.opacity = '0.5'; }
        if (schedRadio) schedRadio.checked = true;
        if (schedSmall) schedSmall.textContent = 'Delivery in 1-5 days';
        if (deliverySlotContainer) deliverySlotContainer.style.display = 'none';
        if (note) note.style.display = 'block';
        currentDeliveryType = 'scheduled';
        renderOrderSummary();
      }
    } catch (e) { /* fail open: leave options as-is */ }
  }

  // ========== Update Payment Method ==========
  function updatePaymentMethod() {
    const selected = document.querySelector('input[name="paymentMethod"]:checked');
    if (selected) {
      currentPaymentMethod = selected.value;
    }
    updateUpiQr();
  }

  // ========== Dynamic UPI QR (Online Payment) ==========
  // UPI ID verified 2026-11-27 from the QR Devdhar sent:
  // upi://pay?pa=8530986425@upi&pn=RAJPUT%20JULIBEN%20RAKSHSINGH
  // NO static QR on OKmart - the QR always carries the live bill total,
  // so scanning it opens the UPI app with the exact amount pre-filled.
  const OKMART_UPI_ID = '8530986425@upi';
  function buildUpiPayLink(amount) {
    const am = Math.round(Number(amount) || 0);
    // pa carries the VPA with a RAW '@' (no encodeURIComponent): '%40'
    // works in FamPay but BHIM UPI shows '8530986425%40upi' literally
    // and cannot pay. NPCI spec uses pa=<vpa> with '@' unencoded.
    let q = 'pa=' + OKMART_UPI_ID + '&pn=' + encodeURIComponent('OKmart') + '&cu=INR';
    // NPCI spec: am MUST be two-decimal ('20.00', not '20'). BHIM and Jar
    // reject the whole intent as 'Invalid UPI ID' on a bare integer
    // (verified 2026-12-03 on the Khata QR - same bug here).
    if (am > 0) q += '&am=' + am.toFixed(2);
    q += '&tn=' + encodeURIComponent('OKmart order');
    return 'upi://pay?' + q;
  }
  function updateUpiQr() {
    const box = document.getElementById('upiQrBox');
    if (!box) return;
    const show = currentPaymentMethod === 'online' && orderTotal > 0;
    box.style.display = show ? 'block' : 'none';
    if (!show) return;
    const amtEl = document.getElementById('upiQrAmount');
    if (amtEl) amtEl.textContent = '\u20B9' + orderTotal + ' \u2014 scan karke payment karein';
    const payBtn = document.getElementById('upiPayBtn');
    if (payBtn) payBtn.href = buildUpiPayLink(orderTotal);
    const qrEl = document.getElementById('upiQrCode');
    if (qrEl && typeof QRCode !== 'undefined') {
      qrEl.innerHTML = '';
      new QRCode(qrEl, { text: buildUpiPayLink(orderTotal), width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M });
      // qrcodejs paints the canvas synchronously but its <img> copy is
      // made ASYNC (data-URI support test first) - on some phones that
      // step never finishes, so the QR stayed blank. Copy the canvas
      // into the <img> ourselves, right now; if the copy fails, leave
      // the canvas visible so the QR is never blank.
      const c = qrEl.querySelector('canvas');
      const qimg = qrEl.querySelector('img');
      try {
        if (c && qimg) { qimg.src = c.toDataURL('image/png'); qimg.style.display = 'block'; c.style.display = 'none'; }
      } catch (e) { if (c) c.style.display = ''; if (qimg) qimg.style.display = 'none'; }
    }
  }

  // ========== Generate Order ID ==========
  function generateOrderId() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
    let result = 'ORD-';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  // ========== FORMAT WHATSAPP MESSAGE ==========
  function formatWhatsAppMessage(orderData, orderId) {
    const itemsList = orderData.items.map(item => {
      const product = allProducts.find(p => p.id === item.id) || item;
      return `  • ${product.name} x${item.quantity} - ₹${(product.price * item.quantity).toFixed(2)}`;
    }).join('\n');
    
    const paymentMethodText = orderData.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment';
    const deliveryTimeText = orderData.deliveryType === 'quick' ? '⚡ Quick (10-15 mins)' : orderData.deliverySlot || 'Scheduled';
    
    return `🛒 *OK Mart Order*

📋 *Order ID:* #${orderId}

👤 *Name:* ${orderData.name}
📱 *Phone:* ${orderData.phone}
🏠 *Address:* ${orderData.address}
📮 *Pincode:* ${orderData.pincode || 'N/A'}
🕐 *Delivery Time:* ${deliveryTimeText}

📋 *Order Items:*
${itemsList}

💰 *Subtotal:* ₹${orderData.subtotal}
🚚 *Delivery:* ₹${orderData.deliveryCharge}
${orderData.gstAmount ? '🧾 *GST:* ₹' + orderData.gstAmount + '\n' : ''}💵 *Total:* ₹${orderData.total}
💳 *Payment:* ${paymentMethodText}

✅ Please confirm this order.

📦 Track: ${window.location.origin}/track-order.html?id=${orderId}`;
  }

  // ========== SEND WHATSAPP NOTIFICATION TO ADMIN ==========
  async function sendWhatsAppNotification(orderData, orderId) {
    try {
      const message = formatWhatsAppMessage(orderData, orderId);
      const encodedMessage = encodeURIComponent(message);
      const whatsappUrl = `https://wa.me/${ADMIN_WHATSAPP}?text=${encodedMessage}`;
      
      // Open WhatsApp in new tab
      window.open(whatsappUrl, '_blank');
      console.log('📱 WhatsApp notification sent to admin');
      return true;
    } catch (error) {
      console.error('WhatsApp error:', error);
      return false;
    }
  }

  // ========== SAVE ORDER TO FIREBASE ==========
  async function saveOrderToFirebase(orderData) {
    try {
      const orderToSave = {
        ...orderData,
        orderDate: firebase.firestore.FieldValue.serverTimestamp(),
        status: 'received',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      
      const docRef = await db.collection('orders').add(orderToSave);
      return docRef.id;
    } catch (error) {
      console.error('Error saving order:', error);
      throw error;
    }
  }

  // ========== PLACE ORDER ==========
  async function placeOrder() {
    // Validate address
    if (!userAddress || !userAddress.name || !userAddress.phone || !userAddress.address) {
      showToast('Please add your delivery address first', 'error');
      renderInlineAddressForm(null);
      if (addressDisplayDiv) addressDisplayDiv.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    
    // Validate cart
    if (cart.length === 0) {
      showToast('Your cart is empty', 'error');
      window.location.href = '/cart.html';
      return;
    }

    // Site-wide service-area gate: the admin's `pincodes` list (managed
    // from admin/delivery.html) applies here too. An order to a pincode
    // the admin has not enabled (or has disabled) is stopped before it
    // reaches WhatsApp. 'unknown' (Firestore unreachable, or no pincode
    // on the address) never blocks an order by itself.
    if (userAddress.pincode && window.OKMart && window.OKMart.getServiceablePincodeState) {
      const serviceState = await window.OKMart.getServiceablePincodeState(userAddress.pincode);
      if (serviceState === 'blocked') {
        const msg = 'Is pincode (' + userAddress.pincode + ') par delivery available nahi hai. Kripya serviceable address chunein ya location badlein.';
        if (window.OKModal && window.OKModal.alert) { await window.OKModal.alert(msg); }
        else { showToast(msg, 'error'); }
        return;
      }
    }
    
    const settings = typeof window.getStoreSettings === 'function' ? window.getStoreSettings() : {};
    
    // Store open check
    if (settings.isStoreOpen === false) {
      showToast(settings.storeClosedNotice || 'Store is currently closed. We cannot process orders at this time.', 'error');
      return;
    }
    
    // Min order check
    const minOrder = Number(settings.minOrderAmount || 0);
    if (minOrder > 0 && subtotal < minOrder) {
      showToast(`Minimum order amount is ₹${minOrder}. Please add ₹${minOrder - subtotal} more items.`, 'error');
      return;
    }
    
    const deliveryCalc = typeof window.calculateDelivery === 'function'
      ? window.calculateDelivery(subtotal)
      : { deliveryCharge: subtotal >= (window.FREE_DELIVERY_THRESHOLD || 199) ? 0 : 39 };
      
    let delivery = deliveryCalc.deliveryCharge;
    if (currentDeliveryType === 'scheduled' && delivery > 0) {
      delivery = Math.round(delivery * 0.75);
    }
    deliveryCharge = delivery;
    
    const handlingFee = settings.handlingFee || settings.packagingFee || 0;
    const convenienceFee = settings.convenienceFee || 0;
    const refDisc = (typeof window.okmartReferralDiscount === 'function') ? window.okmartReferralDiscount() : { amount: 0, type: null, code: null, docId: null };
    const refCapped = Math.min(refDisc.amount || 0, subtotal + deliveryCharge + handlingFee + convenienceFee);
    // GST — same formula as cart (see renderOrderSummary above)
    const gstRate = Number(settings.gstRate || 0);
    const taxAmount = gstRate > 0 ? Math.round(((subtotal - refCapped) * gstRate) / 100) : 0;
    const walletBase = subtotal + deliveryCharge + handlingFee + convenienceFee - refCapped + taxAmount;
    walletCapped = (walletUse && walletBalance > 0) ? Math.min(walletBalance, walletBase) : 0;
    const total = walletBase - walletCapped;
    
    // Get delivery slot
    let deliverySlotValue = null;
    if (currentDeliveryType === 'scheduled') {
      deliverySlotValue = zoneIsStandard ? 'Delivery in 1-5 days' : deliverySlot.value;
    }
    
    // Prepare order data
    const orderId = generateOrderId();
    
    const orderData = {
      orderId: orderId,
      name: userAddress.name,
      phone: userAddress.phone,
      email: userAddress.email || null,
      address: userAddress.address,
      city: userAddress.city || null,
      pincode: userAddress.pincode || null,
      landmark: userAddress.landmark || null,
      deliveryType: currentDeliveryType,
      deliverySlot: deliverySlotValue,
      paymentMethod: currentPaymentMethod,
      items: cart.map(item => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity || 1,
        image: item.image
      })),
      subtotal: subtotal,
      deliveryCharge: deliveryCharge,
      gstAmount: taxAmount,
      gstRate: gstRate,
      total: total,
      referralDiscount: refCapped,
      referralCode: refDisc.code || null,
      referralType: refDisc.type || null,
      walletDiscount: walletCapped,
      status: 'received'
    };
    
    placeOrderBtn.disabled = true;
    placeOrderBtn.textContent = 'Placing Order...';
    
    try {
      // Save to Firebase
      const docId = await saveOrderToFirebase(orderData);

      // Also keep a local copy so Order History works even when logged out
      try {
        const prev = JSON.parse(localStorage.getItem('okmart_orders') || '[]');
        prev.unshift({ ...orderData, id: docId, date: new Date().toISOString() });
        localStorage.setItem('okmart_orders', JSON.stringify(prev.slice(0, 50)));
      } catch (e) { console.warn('Local order history save failed:', e.message); }
      
      // Send WhatsApp notification to admin
      await sendWhatsAppNotification(orderData, docId);
      
      // Clear cart
      localStorage.removeItem('okmart_cart');
      localStorage.removeItem('okmart_applied_coupon');
      if (typeof window.okmartReferralFinalize === 'function') window.okmartReferralFinalize(refDisc, orderId, userAddress.phone);
      if (walletCapped > 0 && window.okmartWallet && typeof window.okmartWallet.debit === 'function') {
        try { await window.okmartWallet.debit(walletCapped, orderId); } catch (e) {}
      }
      
      // Show success modal
      trackOrderBtn.onclick = () => {
        window.location.href = `/track-order.html?id=${docId}`;
      };
      
      continueShoppingBtn.onclick = () => {
        window.location.href = '/';
      };
      
      successModal.classList.add('active');
      showToast('Order placed successfully!', 'success');
      
    } catch (error) {
      console.error('Error placing order:', error);
      showToast('Error placing order. Please try again.', 'error');
    } finally {
      placeOrderBtn.disabled = false;
      placeOrderBtn.textContent = 'Place Order →';
    }
  }

  // ========== Helper Functions ==========
  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
      if (m === '&') return '&amp;';
      if (m === '<') return '&lt;';
      if (m === '>') return '&gt;';
      return m;
    });
  }

  function showToast(message, type) {
    const toast = document.getElementById('toastMessage');
    if (!toast) return;
    
    toast.textContent = message;
    toast.className = `toast-message ${type}`;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  // ========== Event Listeners ==========
  function initEventListeners() {
    // Delivery options
    document.querySelectorAll('input[name="deliveryType"]').forEach(radio => {
      radio.addEventListener('change', () => {
        toggleDeliverySlot();
      });
    });
    
    // Payment method
    document.querySelectorAll('input[name="paymentMethod"]').forEach(radio => {
      radio.addEventListener('change', updatePaymentMethod);
    });
    
    // Place order button
    placeOrderBtn?.addEventListener('click', placeOrder);
    
    // Close modal on outside click
    successModal?.addEventListener('click', (e) => {
      if (e.target === successModal) {
        successModal.classList.remove('active');
        window.location.href = '/';
      }
    });
  }

  // ========== Initialize ==========
  function init() {
    initEventListeners();
    loadData();
    if (typeof window.onStoreSettingsChange === 'function') {
      window.onStoreSettingsChange(() => {
        renderOrderSummary();
      });
    }
    console.log('✅ Checkout page initialized with dynamic settings');
  }
  
  init();
})();
