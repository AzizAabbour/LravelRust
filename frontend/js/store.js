const API_BASE = '/api';

const state = {
  page: 1,
  limit: 8,
  category: 'All',
  search: '',
  sort: 'newest',
  cart: JSON.parse(localStorage.getItem('redora_cart') || '[]'),
  productsCache: {},
};

const formatMoney = (val) => `$${Number(val).toFixed(2)}`;

function showToast(message) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

function stockBadge(qty) {
  if (qty <= 0) return '<span class="stock-pill stock-out">Out of Stock</span>';
  if (qty <= 10) return `<span class="stock-pill stock-low">Low Stock (${qty} left)</span>`;
  return `<span class="stock-pill stock-in">In Stock (${qty})</span>`;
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
          ${product.is_best_seller ? `<span class="badge badge-dark">Best Seller</span>` : ''}
        </div>
      </div>
      <div class="product-body">
        <div class="product-cat">${product.category}</div>
        <h3 class="product-title" onclick="openQuickView('${product.id}')">${product.name}</h3>
        <p class="product-desc">${product.description}</p>
        ${stockBadge(product.stock_quantity)}
        <div class="product-footer">
          <div class="price-wrap">
            <span class="price-current">${formatMoney(effectivePrice)}</span>
            ${hasDiscount ? `<span class="price-old">${formatMoney(product.price)}</span>` : ''}
          </div>
          <button
            class="btn btn-primary btn-sm"
            ${product.stock_quantity <= 0 ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}
            onclick="addToCart('${product.id}')"
          >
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
    const [featured, bestSellers, offers, categories] = await Promise.all([
      fetchProducts({ featured: true, limit: 4 }),
      fetchProducts({ best_seller: true, limit: 4 }),
      fetchProducts({ on_sale: true, limit: 4 }),
      fetch(`${API_BASE}/categories`).then((r) => r.json()),
    ]);

    document.getElementById('featured-grid').innerHTML = featured.items.length
      ? featured.items.map(renderProductCard).join('')
      : '<div class="empty-state">No featured products yet.</div>';

    document.getElementById('bestsellers-grid').innerHTML = bestSellers.items.length
      ? bestSellers.items.map(renderProductCard).join('')
      : '<div class="empty-state">No best sellers yet.</div>';

    document.getElementById('offers-grid').innerHTML = offers.items.length
      ? offers.items.map(renderProductCard).join('')
      : '<div class="empty-state">No special offers right now.</div>';

    const pillsEl = document.getElementById('category-pills');
    const allPills = [{ name: 'All', count: featured.total }, ...categories];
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
  grid.innerHTML = '<div class="empty-state">Loading products...</div>';

  try {
    const data = await fetchProducts({
      page: state.page,
      limit: state.limit,
      category: state.category,
      search: state.search,
      sort: state.sort,
    });

    document.getElementById('hero-total-products').textContent = `${data.total}+`;

    if (!data.items.length) {
      grid.innerHTML = '<div class="empty-state">No products match your search or filter.</div>';
    } else {
      grid.innerHTML = data.items.map(renderProductCard).join('');
    }

    renderPagination(data.page, data.total_pages);
  } catch (err) {
    grid.innerHTML = '<div class="empty-state">Failed to load catalog. Please try again.</div>';
  }
}

function renderPagination(current, totalPages) {
  const el = document.getElementById('pagination');
  if (totalPages <= 1) {
    el.innerHTML = '';
    return;
  }
  let html = '';
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="pill ${i === current ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
  }
  el.innerHTML = html;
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
  const hasDiscount = p.discount_price !== null && p.discount_price < p.price;

  document.getElementById('product-modal-content').innerHTML = `
    <img src="${p.image_url}" alt="${p.name}" />
    <div class="modal-body">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <span class="product-cat">${p.category}</span>
        <button class="icon-btn" onclick="closeQuickView()"><i data-lucide="x"></i></button>
      </div>
      <h2 style="font-size:1.35rem; font-weight:800;">${p.name}</h2>
      <p style="color:var(--text-muted); font-size:0.92rem;">${p.description}</p>
      ${stockBadge(p.stock_quantity)}
      <div class="price-wrap" style="margin: 8px 0;">
        <span class="price-current" style="font-size:1.4rem;">${formatMoney(effectivePrice)}</span>
        ${hasDiscount ? `<span class="price-old">${formatMoney(p.price)}</span>` : ''}
      </div>
      <button
        class="btn btn-primary"
        ${p.stock_quantity <= 0 ? 'disabled' : ''}
        onclick="addToCart('${p.id}'); closeQuickView();"
      >
        Add to Cart
      </button>
    </div>
  `;
  document.getElementById('product-modal').classList.add('open');
  lucide.createIcons();
};

window.closeQuickView = () => {
  document.getElementById('product-modal').classList.remove('open');
};

window.addToCart = (id) => {
  const p = state.productsCache[id];
  if (!p || p.stock_quantity <= 0) return;

  const existing = state.cart.find((item) => item.id === id);
  if (existing) {
    if (existing.qty < p.stock_quantity) {
      existing.qty += 1;
    } else {
      showToast('Maximum available stock reached');
      return;
    }
  } else {
    state.cart.push({
      id: p.id,
      name: p.name,
      price: p.discount_price ?? p.price,
      image_url: p.image_url,
      qty: 1,
    });
  }
  saveCart();
  showToast(`Added "${p.name}" to cart`);
};

window.updateCartQty = (id, delta) => {
  const item = state.cart.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    state.cart = state.cart.filter((i) => i.id !== id);
  }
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
  if (!state.cart.length) {
    itemsEl.innerHTML = '<div class="empty-state">Your cart is empty.</div>';
    return;
  }

  itemsEl.innerHTML = state.cart
    .map(
      (item) => `
    <div class="cart-item">
      <img src="${item.image_url}" alt="${item.name}" />
      <div style="flex:1;">
        <div style="font-weight:600; font-size:0.9rem;">${item.name}</div>
        <div style="color:var(--text-muted); font-size:0.84rem;">${formatMoney(item.price)}</div>
      </div>
      <div style="display:flex; align-items:center; gap:6px;">
        <button class="pill" style="padding:4px 10px;" onclick="updateCartQty('${item.id}', -1)">-</button>
        <span style="font-weight:600; min-width:20px; text-align:center;">${item.qty}</span>
        <button class="pill" style="padding:4px 10px;" onclick="updateCartQty('${item.id}', 1)">+</button>
      </div>
    </div>
  `
    )
    .join('');
}

document.getElementById('open-cart-btn').addEventListener('click', () => {
  document.getElementById('cart-drawer').classList.add('open');
});

document.getElementById('close-cart-btn').addEventListener('click', () => {
  document.getElementById('cart-drawer').classList.remove('open');
});

document.getElementById('checkout-btn').addEventListener('click', () => {
  if (!state.cart.length) {
    showToast('Your cart is empty');
    return;
  }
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

document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  renderCart();
  loadSections();
  loadCatalog();
});
