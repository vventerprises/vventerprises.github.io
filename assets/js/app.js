/* V V Enterprises storefront: language, cart and WhatsApp checkout. */
(function () {
  'use strict';
  var D = window.VV_DATA;
  if (!D) return;
  var root = document.documentElement;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var imgBase = (document.querySelector('script[src$="assets/js/app.js"]').getAttribute('src') || '').replace('assets/js/app.js', '') + 'assets/img/';

  /* ---------- language ---------- */
  function lang() { return root.classList.contains('lang-te') ? 'te' : 'en'; }
  function T(key) { var v = D.text[key]; return v ? v[lang() === 'te' ? 1 : 0] : key; }
  function setLang(l) {
    root.classList.toggle('lang-te', l === 'te');
    root.lang = l === 'te' ? 'te' : 'en';
    try { localStorage.setItem('vv_lang', l); } catch (e) {}
    renderCart();
    $$('.f.invalid').forEach(validateField);
  }
  $('#langBtn').addEventListener('click', function () { setLang(lang() === 'te' ? 'en' : 'te'); });

  /* ---------- helpers ---------- */
  function money(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function packLabel(kg) {
    for (var i = 0; i < D.packSizes.length; i++) if (D.packSizes[i].kg === kg) return D.packSizes[i].label;
    return kg >= 1 ? kg + ' kg' : Math.round(kg * 1000) + ' g';
  }
  function clampQty(n) { n = parseInt(n, 10); return isNaN(n) || n < 1 ? 1 : Math.min(n, 99); }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ---------- mobile nav ---------- */
  var nav = $('#nav'), menuBtn = $('#menuBtn');
  menuBtn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });

  /* ---------- product cards ---------- */
  function cardState(card) {
    return { id: card.getAttribute('data-id'), kg: parseFloat($('.pack', card).value), qty: clampQty($('.qty', card).value) };
  }
  function updateLine(card) {
    var s = cardState(card), p = D.products[s.id];
    var el = $('.lt-val', card); if (el && p) el.textContent = money(p.price * s.kg * s.qty);
  }
  $$('.card[data-id]').forEach(function (card) {
    if (!$('.buy', card)) return;
    updateLine(card);
    $('.pack', card).addEventListener('change', function () { updateLine(card); });
    var q = $('.qty', card);
    q.addEventListener('input', function () { updateLine(card); });
    q.addEventListener('blur', function () { q.value = clampQty(q.value); updateLine(card); });
    $$('.step', card).forEach(function (b) {
      b.addEventListener('click', function () { q.value = clampQty(clampQty(q.value) + parseInt(b.getAttribute('data-step'), 10)); updateLine(card); });
    });
    $('.add', card).addEventListener('click', function () { var s = cardState(card); addToCart(s.id, s.kg, s.qty); });
    var now = $('.buy-now', card);
    if (now) now.addEventListener('click', function () { var s = cardState(card); addToCart(s.id, s.kg, s.qty, true); openDrawer(); });
  });

  /* ---------- cart ---------- */
  var cart = store.get('vv_cart', []).filter(function (l) { return D.products[l.id] && D.products[l.id].available !== false && D.packSizes.some(function (s) { return s.kg === l.kg; }); });
  function save() { store.set('vv_cart', cart); }
  function addToCart(id, kg, qty, quiet) {
    var line = cart.filter(function (l) { return l.id === id && l.kg === kg; })[0];
    if (line) line.qty = Math.min(99, line.qty + qty); else cart.push({ id: id, kg: kg, qty: qty });
    save(); renderCart();
    var btn = $('#cartBtn'); btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
    if (!quiet) toast(T('added') + ' · ' + D.products[id][lang()] + ' · ' + packLabel(kg) + ' × ' + qty);
  }
  function total() { return cart.reduce(function (s, l) { return s + D.products[l.id].price * l.kg * l.qty; }, 0); }
  function belowMin() { return cart.reduce(function (s, l) { return s + l.kg * l.qty; }, 0) < (D.minOrderKg || 0); }
  function count() { return cart.reduce(function (s, l) { return s + l.qty; }, 0); }

  function renderCart() {
    var n = count(), list = $('#cartList'), drawer = $('#drawer');
    var c = $('#cartCount'); c.textContent = n; c.setAttribute('data-n', n);
    $('#cartBtn').setAttribute('aria-label', T('cart') + ' (' + n + ')');
    $('#cartTotal').textContent = money(total());
    $('#cartBarTotal').textContent = money(total()) + ' (' + n + ')';
    $('#cartBar').hidden = n === 0;
    document.body.classList.toggle('has-cart', n > 0);
    $('#cartEmpty').hidden = n > 0;
    $('#minNote').hidden = n === 0 || !belowMin();
    $('#minError').hidden = true;
    drawer.classList.toggle('is-empty', n === 0);
    if (n === 0 && drawer.classList.contains('is-form')) showStep('cart');
    list.innerHTML = '';
    cart.forEach(function (l, i) {
      var p = D.products[l.id];
      var li = document.createElement('li'); li.className = 'ci';
      var img = document.createElement('img');
      img.src = p.image ? imgBase + 'products/' + p.image : imgBase + 'jar-placeholder.svg';
      img.alt = ''; img.width = 64; img.height = 80;
      var mid = document.createElement('div');
      var name = document.createElement('p'); name.className = 'ci-name'; name.textContent = p[lang()];
      var meta = document.createElement('p'); meta.className = 'ci-meta';
      meta.textContent = packLabel(l.kg) + ' · ' + money(p.price) + ' / ' + T('per_kg');
      var st = document.createElement('div'); st.className = 'stepper';
      st.innerHTML = '<button type="button" aria-label="Decrease">−</button><input type="number" inputmode="numeric" min="1" max="99" aria-label="Quantity"><button type="button" aria-label="Increase">+</button>';
      var inp = $('input', st); inp.value = l.qty;
      var bs = $$('button', st);
      bs[0].addEventListener('click', function () { setQty(i, l.qty - 1); });
      bs[1].addEventListener('click', function () { setQty(i, l.qty + 1); });
      inp.addEventListener('change', function () { setQty(i, clampQty(inp.value)); });
      mid.appendChild(name); mid.appendChild(meta); mid.appendChild(st);
      var right = document.createElement('div'); right.className = 'ci-right';
      var pr = document.createElement('span'); pr.className = 'ci-price'; pr.textContent = money(p.price * l.kg * l.qty);
      var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'ci-remove'; rm.textContent = T('remove');
      rm.addEventListener('click', function () { cart.splice(i, 1); save(); renderCart(); });
      right.appendChild(pr); right.appendChild(rm);
      li.appendChild(img); li.appendChild(mid); li.appendChild(right);
      list.appendChild(li);
    });
  }
  function setQty(i, q) {
    if (q < 1) cart.splice(i, 1); else cart[i].qty = Math.min(99, q);
    save(); renderCart();
  }

  /* ---------- drawer ---------- */
  var drawer = $('#drawer'), backdrop = $('#backdrop'), lastFocus;
  function openDrawer() {
    lastFocus = document.activeElement;
    showStep('cart');
    drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false');
    backdrop.hidden = false; document.body.classList.add('no-scroll');
    setTimeout(function () { $('#closeDrawer').focus(); }, 50);
  }
  function closeDrawer() {
    drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true');
    backdrop.hidden = true; document.body.classList.remove('no-scroll');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function showStep(s) {
    drawer.classList.toggle('is-form', s === 'form');
    $('.drawer-body', drawer).scrollTop = 0;
  }
  $('#cartBtn').addEventListener('click', openDrawer);
  $('#cartBarBtn').addEventListener('click', openDrawer);
  $('#closeDrawer').addEventListener('click', closeDrawer);
  $('#keepShopping').addEventListener('click', closeDrawer);
  backdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer(); });
  function showMinError() {
    var er = $('#minError');
    $('#minNote').hidden = true; er.hidden = false;
    er.classList.remove('shake'); void er.offsetWidth; er.classList.add('shake');
    er.focus();
  }
  $('#toCheckout').addEventListener('click', function () {
    if (!cart.length) return;
    if (belowMin()) { showMinError(); return; }
    showStep('form');
    var first = $('#checkoutForm [name=name]'); setTimeout(function () { first.focus(); }, 50);
  });
  $('#backToCart').addEventListener('click', function () { showStep('cart'); $('#waLink').hidden = true; });

  /* ---------- checkout ---------- */
  var form = $('#checkoutForm');
  var saved = store.get('vv_customer', null);
  if (saved) Object.keys(saved).forEach(function (k) { if (form.elements[k] && saved[k]) form.elements[k].value = saved[k]; });
  var townField = $('#townField');
  function syncTown() { var other = form.elements.city.value === '__other'; townField.hidden = !other; form.elements.town.required = other; }
  form.elements.city.addEventListener('change', syncTown); syncTown();

  function validateField(f) {
    var el = $('input, select, textarea', f); if (!el) return true;
    var v = (el.value || '').trim(), msg = '';
    if (el.required && !v) msg = T('f_required');
    else if (el.name === 'phone' && v && !/^(\+?91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''))) msg = T('f_phone_invalid');
    else if (el.name === 'pincode' && v && !/^[1-9]\d{5}$/.test(v)) msg = T('f_pin_invalid');
    var err = $('.err', f);
    if (msg) { if (!err) { err = document.createElement('span'); err.className = 'err'; f.appendChild(err); } err.textContent = msg; f.classList.add('invalid'); el.setAttribute('aria-invalid', 'true'); }
    else { if (err) err.remove(); f.classList.remove('invalid'); el.removeAttribute('aria-invalid'); }
    return !msg;
  }
  $$('.f', form).forEach(function (f) {
    var el = $('input, select, textarea', f);
    el.addEventListener('blur', function () { if (el.value) validateField(f); });
    el.addEventListener('input', function () { if (f.classList.contains('invalid')) validateField(f); });
  });

  function buildMessage(c) {
    var lines = ['Hello ' + D.businessName + ', I would like to place an order:', ''];
    cart.forEach(function (l, i) {
      var p = D.products[l.id];
      lines.push((i + 1) + '. ' + p.en + ' - ' + packLabel(l.kg) + ' x ' + l.qty + ' = ' + money(p.price * l.kg * l.qty));
    });
    lines.push('', '*Total: ' + money(total()) + '* (delivery included)', '');
    lines.push('*Delivery details*');
    lines.push('Name: ' + c.name);
    lines.push('Phone: ' + c.phone);
    lines.push('Address: ' + c.address);
    lines.push('City/Town: ' + (c.city === '__other' ? c.town + ' (other town)' : c.city));
    lines.push('Pincode: ' + c.pincode);
    if (c.notes) lines.push('Notes: ' + c.notes);
    lines.push('', 'Please confirm my order and share the payment details.');
    return lines.join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!cart.length) { showStep('cart'); return; }
    if (belowMin()) { showStep('cart'); showMinError(); return; }
    var ok = true, firstBad = null;
    $$('.f', form).forEach(function (f) { if (f.hidden) return; if (!validateField(f)) { ok = false; firstBad = firstBad || $('input, select, textarea', f); } });
    if (!ok) { firstBad.focus(); return; }
    var c = {};
    ['name', 'phone', 'address', 'city', 'town', 'pincode', 'notes'].forEach(function (k) { c[k] = (form.elements[k].value || '').trim(); });
    store.set('vv_customer', c);
    var num = (D.whatsappNumber || '').replace(/\D/g, '');
    var url = 'https://wa.me/' + num + '?text=' + encodeURIComponent(buildMessage(c));
    var link = $('#waLink');
    link.href = url; link.hidden = false;
    var w = null;
    try { w = window.open(url, '_blank'); } catch (err) {}
    if (w) { try { w.opener = null; } catch (err) {} }
    toast(T('order_sent'));
  });

  renderCart();
})();
