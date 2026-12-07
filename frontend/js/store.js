const API_BASE = '/api';

const state = {
  page: 1,
  limit: 8,
  category: 'All',
  search: '',
  sort: 'newest',
  cart: JSON.parse(localStorage.getItem('redora_cart') || '[]'),
  productsCache: {},
  heroSlides: [],
  heroIndex: 0,
};

const formatMoney = (val) => `${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`;

function showToast(message) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

function renderFavoriteCard(p) {
  state.productsCache[p.id] = p;
  const price = p.discount_price ?? p.price;
  return `
    <div class="fav-card" onclick="openQuickView('${p.id}')">
      <img src="${p.image_url}" alt="${p.name}" loading="lazy" />
      <div style="font-weight:600; font-size:0.9rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${p.name}</div>
      <div class="fav-card-foot">
        <span style="font-weight:700;">${formatMoney(price)}</span>
        <button class="plus-btn" onclick="event.stopPropagation(); addToCart('${p.id}')" title="Add to cart">
          <svg width="14" height="14" viewBox="0 0 15 15" fill="none"><path d="M8 2.75C8 2.47386 7.77614 2.25 7.5 2.25C7.22386 2.25 7 2.47386 7 2.75V7H2.75C2.47386 7 2.25 7.22386 2.25 7.5C2.25 7.77614 2.47386 8 2.75 8H7V12.25C7 12.5261 7.22386 12.75 7.5 12.75C7.77614 12.75 8 12.5261 8 12.25V8H12.25C12.5261 8 12.75 7.77614 12.75 7.5C12.75 7.22386 12.5261 7 12.25 7H8V2.75Z" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"/></svg>
        </button>
      </div>
    </div>
  `;
}

function renderOfferMini(p) {
  state.productsCache[p.id] = p;
  const price = p.discount_price ?? p.price;
  return `
    <div class="offer-mini" onclick="openQuickView('${p.id}')">
      <img src="${p.image_url}" alt="${p.name}" />
      <div>
        <div style="font-weight:700; font-size:0.9rem;">${p.name}</div>
        <div style="font-size:0.84rem; opacity:0.9;">${formatMoney(price)} <span style="text-decoration:line-through; opacity:0.65;">${formatMoney(p.price)}</span></div>
      </div>
    </div>
  `;
}

function renderProductCard(product) {
  state.productsCache[product.id] = product;
  const effectivePrice = product.discount_price ?? product.price;
  const hasDiscount = product.discount_price !== null && product.discount_price < product.price;
  const discountPct = hasDiscount
    ? Math.round(((product.price - product.discount_price) / product.price) * 100)
    : 0;

  return `
    <article class="product-card">
      <div class="product-img-wrap" onclick="openQuickView('${product.id}')">
        <img src="${product.image_url}" alt="${product.name}" loading="lazy" />
        <div class="badge-row">
          ${hasDiscount ? `<span class="badge badge-red">-${discountPct}%</span>` : ''}
        </div>
      </div>
      <div class="product-body">
        <div class="product-cat">${product.category}</div>
        <h3 class="product-title" onclick="openQuickView('${product.id}')">${product.name}</h3>
        <div class="product-footer">
          <div>
            <span class="price-current">${formatMoney(effectivePrice)}</span>
            ${hasDiscount ? `<span class="price-old">${formatMoney(product.price)}</span>` : ''}
          </div>
          <button class="btn-primary-solid" ${product.stock_quantity <= 0 ? 'disabled style="opacity:0.5;"' : ''} onclick="addToCart('${product.id}')">
            Add
          </button>
        </div>
      </div>
    </article>
  `;
}

async function fetchProducts(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${API_BASE}/products?${qs}`);
  if (!res.ok) throw new Error('Failed to load products');
  return res.json();
}

async function loadSections() {
  try {
    const [featured, offers, categories] = await Promise.all([
      fetchProducts({ featured: true, limit: 4 }),
      fetchProducts({ on_sale: true, limit: 4 }),
      fetch(`${API_BASE}/categories`).then((r) => r.json()),
    ]);

    document.getElementById('featured-grid').innerHTML = featured.items
      .map(renderFavoriteCard)
      .join('');

    if (featured.items.length) {
      state.heroSlides = featured.items;
      renderHeroSlide(0);
    }

    document.getElementById('offers-grid').innerHTML = offers.items
      .map(renderOfferMini)
      .join('');

    const pillsEl = document.getElementById('category-pills');
    const allPills = [{ name: 'All' }, ...categories];
    pillsEl.innerHTML = allPills
      .map(
        (cat) => `
      <button class="pill ${state.category === cat.name ? 'active' : ''}" onclick="selectCategory('${cat.name}')">
        ${cat.name}
      </button>
    `
      )
      .join('');
  } catch (err) {
    showToast('Error loading store sections');
  }
}

async function loadCatalog() {
  const grid = document.getElementById('catalog-grid');
  try {
    const data = await fetchProducts({
      page: state.page,
      limit: state.limit,
      category: state.category,
      search: state.search,
      sort: state.sort,
    });

    grid.innerHTML = data.items.length
      ? data.items.map(renderProductCard).join('')
      : '<div class="empty-state">No products match your search or filter.</div>';

    const el = document.getElementById('pagination');
    el.innerHTML =
      data.total_pages > 1
        ? Array.from({ length: data.total_pages }, (_, i) => i + 1)
            .map((i) => `<button class="pill ${i === data.page ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`)
            .join('')
        : '';
  } catch (err) {
    grid.innerHTML = '<div class="empty-state">Failed to load catalog.</div>';
  }
}

window.goToPage = (page) => {
  state.page = page;
  loadCatalog();
  document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
};

window.selectCategory = (category) => {
  state.category = category;
  state.page = 1;
  document.querySelectorAll('#category-pills .pill').forEach((btn) => {
    btn.classList.toggle('active', btn.textContent.trim() === category);
  });
  loadCatalog();
};

window.openQuickView = (id) => {
  const p = state.productsCache[id];
  if (!p) return;
  const effectivePrice = p.discount_price ?? p.price;
  document.getElementById('product-modal-content').innerHTML = `
    <img src="${p.image_url}" alt="${p.name}" />
    <div class="modal-body">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="product-cat">${p.category}</span>
        <button class="icon-btn" style="color:var(--text); border-color:var(--border);" onclick="closeQuickView()">
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"/></svg>
        </button>
      </div>
      <h2 style="font-size:1.3rem; font-weight:700;">${p.name}</h2>
      <p style="color:var(--text-muted); font-size:0.9rem;">${p.description}</p>
      <div style="font-size:1.35rem; font-weight:800;">${formatMoney(effectivePrice)}</div>
      <button class="btn-primary-solid" ${p.stock_quantity <= 0 ? 'disabled' : ''} onclick="addToCart('${p.id}'); closeQuickView();">
        Add to Cart
      </button>
    </div>
  `;
  document.getElementById('product-modal').classList.add('open');
};

window.closeQuickView = () => document.getElementById('product-modal').classList.remove('open');

window.addToCart = (id) => {
  const p = state.productsCache[id];
  if (!p || p.stock_quantity <= 0) return;
  const existing = state.cart.find((item) => item.id === id);
  if (existing) {
    if (existing.qty < p.stock_quantity) existing.qty += 1;
    else return showToast('Maximum available stock reached');
  } else {
    state.cart.push({ id: p.id, name: p.name, price: p.discount_price ?? p.price, image_url: p.image_url, qty: 1 });
  }
  saveCart();
  showToast(`Added "${p.name}" to cart`);
};

window.updateCartQty = (id, delta) => {
  const item = state.cart.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) state.cart = state.cart.filter((i) => i.id !== id);
  saveCart();
};

function saveCart() {
  localStorage.setItem('redora_cart', JSON.stringify(state.cart));
  renderCart();
}

function renderCart() {
  const count = state.cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  document.getElementById('cart-count').textContent = count;
  document.getElementById('cart-subtotal').textContent = formatMoney(subtotal);
  const itemsEl = document.getElementById('cart-items');
  itemsEl.innerHTML = state.cart.length
    ? state.cart
        .map(
          (item) => `
      <div class="cart-item">
        <img src="${item.image_url}" alt="${item.name}" />
        <div style="flex:1;">
          <div style="font-weight:600; font-size:0.88rem;">${item.name}</div>
          <div style="color:var(--text-muted); font-size:0.82rem;">${formatMoney(item.price)}</div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <button class="pill" style="padding:4px 10px;" onclick="updateCartQty('${item.id}', -1)">-</button>
          <span style="font-weight:600;">${item.qty}</span>
          <button class="pill" style="padding:4px 10px;" onclick="updateCartQty('${item.id}', 1)">+</button>
        </div>
      </div>
    `
        )
        .join('')
    : '<div class="empty-state">Your cart is empty.</div>';
}

document.getElementById('open-cart-btn').addEventListener('click', () => document.getElementById('cart-drawer').classList.add('open'));
document.getElementById('close-cart-btn').addEventListener('click', () => document.getElementById('cart-drawer').classList.remove('open'));
document.getElementById('checkout-btn').addEventListener('click', () => {
  if (!state.cart.length) return showToast('Your cart is empty');
  state.cart = [];
  saveCart();
  document.getElementById('cart-drawer').classList.remove('open');
  showToast('Order placed! Thank you for shopping with REDORA.');
});

let searchTimer;
document.getElementById('global-search').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = e.target.value;
    state.page = 1;
    loadCatalog();
  }, 280);
});

document.getElementById('sort-select').addEventListener('change', (e) => {
  state.sort = e.target.value;
  state.page = 1;
  loadCatalog();
});

document.getElementById('newsletter-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const emailInput = document.getElementById('newsletter-email');
  try {
    const res = await fetch(`${API_BASE}/newsletter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput.value }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Subscription failed');
    showToast(data.message);
    emailInput.value = '';
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('product-modal').addEventListener('click', (e) => {
  if (e.target.id === 'product-modal') closeQuickView();
});

function renderHeroSlide(idx) {
  if (!state.heroSlides.length) return;
  state.heroIndex = (idx + state.heroSlides.length) % state.heroSlides.length;
  const p = state.heroSlides[state.heroIndex];
  document.getElementById('hero-title').textContent = p.name.toUpperCase();
  document.getElementById('hero-img').src = p.image_url;
  document.getElementById('hero-price').textContent = formatMoney(p.discount_price ?? p.price);
  document.getElementById('hero-desc').textContent = p.description;
  document.getElementById('hero-add-btn').onclick = () => addToCart(p.id);
}

document.getElementById('hero-prev').addEventListener('click', () => renderHeroSlide(state.heroIndex - 1));
document.getElementById('hero-next').addEventListener('click', () => renderHeroSlide(state.heroIndex + 1));

window.addEventListener('scroll', () => {
  document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 40);
});

document.addEventListener('DOMContentLoaded', () => {
  renderCart();
  loadSections();
  loadCatalog();

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('visible');
      });
    },
    { threshold: 0.12 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
});
