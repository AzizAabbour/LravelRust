const API_BASE = '/api';

const adminState = {
  token: sessionStorage.getItem('redora_admin_token') || '',
  products: [],
  deleteId: null,
};

const formatMoney = (v) =>
  `${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`;

function showToast(msg) {
  const container = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  container.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

function checkAuth() {
  if (adminState.token) {
    document.getElementById('login-gate').style.display = 'none';
    document.getElementById('admin-app').style.display = 'grid';
    loadDashboard();
  } else {
    document.getElementById('login-gate').style.display = 'grid';
    document.getElementById('admin-app').style.display = 'none';
  }
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('login-username').value;
  const password = document.getElementById('login-password').value;

  try {
    const res = await fetch(`${API_BASE}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Login failed');
    adminState.token = data.token;
    sessionStorage.setItem('redora_admin_token', data.token);
    showToast('Signed in to REDORA Admin');
    checkAuth();
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  sessionStorage.removeItem('redora_admin_token');
  adminState.token = '';
  checkAuth();
});

async function loadDashboard() {
  await Promise.all([loadStats(), loadAdminProducts()]);
}

async function loadStats() {
  try {
    const stats = await fetch(`${API_BASE}/stats`).then((r) => r.json());
    document.getElementById('stat-total-products').textContent = stats.total_products;
    document.getElementById('stat-total-categories').textContent = stats.total_categories;
    document.getElementById('stat-inventory-value').textContent = formatMoney(stats.total_inventory_value);
    document.getElementById('stat-low-stock').textContent =
      stats.low_stock_count + stats.out_of_stock_count;

    const maxCount = Math.max(...stats.category_breakdown.map((c) => c.count), 1);
    document.getElementById('category-chart').innerHTML = stats.category_breakdown
      .map(
        (c) => `
      <div class="bar-row">
        <span style="width:120px; font-weight:600;">${c.name}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width:${(c.count / maxCount) * 100}%"></div>
        </div>
        <span style="width:30px; text-align:right; color:var(--text-muted);">${c.count}</span>
      </div>
    `
      )
      .join('');

    const lowEl = document.getElementById('low-stock-list');
    lowEl.innerHTML = stats.low_stock_products.length
      ? stats.low_stock_products
          .map(
            (p) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:8px; border-bottom:1px solid var(--border);">
          <span>${p.name}</span>
          <span class="badge ${p.stock_quantity === 0 ? 'badge-out' : 'badge-low'}">
            ${p.stock_quantity} left
          </span>
        </div>
      `
          )
          .join('')
      : '<span style="color:var(--text-muted);">All products are well stocked.</span>';

    const recentEl = document.getElementById('recent-products-list');
    recentEl.innerHTML = stats.recent_products.length
      ? stats.recent_products
          .map(
            (p) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:8px; border-bottom:1px solid var(--border);">
          <span style="font-weight:500;">${p.name}</span>
          <span style="font-weight:700; color:var(--red);">${formatMoney(p.discount_price ?? p.price)}</span>
        </div>
      `
          )
          .join('')
      : '<span style="color:var(--text-muted);">No recent products.</span>';

    const catSelect = document.getElementById('admin-category-filter');
    const currentVal = catSelect.value;
    catSelect.innerHTML =
      '<option value="All">All Categories</option>' +
      stats.category_breakdown
        .map((c) => `<option value="${c.name}">${c.name} (${c.count})</option>`)
        .join('');
    catSelect.value = currentVal || 'All';
  } catch (err) {
    showToast('Failed to load dashboard stats');
  }
}

async function loadAdminProducts() {
  const search = document.getElementById('admin-search').value;
  const category = document.getElementById('admin-category-filter').value;
  const qs = new URLSearchParams({ limit: 100, search, category }).toString();

  try {
    const data = await fetch(`${API_BASE}/products?${qs}`).then((r) => r.json());
    adminState.products = data.items;
    renderTable(data.items);
  } catch (err) {
    showToast('Failed to load products');
  }
}

function renderTable(items) {
  const tbody = document.getElementById('admin-table-body');
  if (!items.length) {
    tbody.innerHTML =
      '<tr><td colspan="7" style="text-align:center; padding:32px; color:var(--text-muted);">No products found.</td></tr>';
    return;
  }

  tbody.innerHTML = items
    .map((p) => {
      const statusBadge =
        p.stock_quantity === 0
          ? '<span class="badge badge-out">Out of Stock</span>'
          : p.stock_quantity <= 10
          ? '<span class="badge badge-low">Low Stock</span>'
          : '<span class="badge badge-ok">In Stock</span>';

      return `
      <tr>
        <td>
          <div class="prod-cell">
            <img src="${p.image_url}" alt="${p.name}" />
            <div>
              <div style="font-weight:700;">${p.name}</div>
              <div style="font-size:0.78rem; color:var(--text-muted);">ID: ${p.id.slice(0, 8)}...</div>
            </div>
          </div>
        </td>
        <td>${p.category}</td>
        <td style="font-weight:600;">${formatMoney(p.price)}</td>
        <td>${p.discount_price !== null ? formatMoney(p.discount_price) : '—'}</td>
        <td style="font-weight:700;">${p.stock_quantity}</td>
        <td>${statusBadge}</td>
        <td>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-outline" style="padding:6px 12px;" onclick="openEditModal('${p.id}')">Edit</button>
            <button class="btn btn-danger" style="padding:6px 12px;" onclick="openDeleteModal('${p.id}', '${p.name.replace(/'/g, "\\'")}')">Delete</button>
          </div>
        </td>
      </tr>
    `;
    })
    .join('');
}

document.getElementById('add-product-btn').addEventListener('click', () => {
  document.getElementById('form-modal-title').textContent = 'Add New Product';
  document.getElementById('product-form').reset();
  document.getElementById('prod-id').value = '';
  document.getElementById('product-form-modal').classList.add('open');
});

window.openEditModal = (id) => {
  const p = adminState.products.find((item) => item.id === id);
  if (!p) return;
  document.getElementById('form-modal-title').textContent = 'Edit Product';
  document.getElementById('prod-id').value = p.id;
  document.getElementById('prod-name').value = p.name;
  document.getElementById('prod-desc').value = p.description;
  document.getElementById('prod-price').value = p.price;
  document.getElementById('prod-discount').value = p.discount_price ?? '';
  document.getElementById('prod-category').value = p.category;
  document.getElementById('prod-stock').value = p.stock_quantity;
  document.getElementById('prod-image').value = p.image_url;
  document.getElementById('prod-featured').checked = p.is_featured;
  document.getElementById('prod-bestseller').checked = p.is_best_seller;
  document.getElementById('product-form-modal').classList.add('open');
};

window.closeFormModal = () => {
  document.getElementById('product-form-modal').classList.remove('open');
};

document.getElementById('product-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('prod-id').value;
  const discountVal = document.getElementById('prod-discount').value;

  const payload = {
    name: document.getElementById('prod-name').value,
    description: document.getElementById('prod-desc').value,
    price: parseFloat(document.getElementById('prod-price').value),
    discount_price: discountVal ? parseFloat(discountVal) : null,
    category: document.getElementById('prod-category').value,
    stock_quantity: parseInt(document.getElementById('prod-stock').value, 10),
    image_url: document.getElementById('prod-image').value,
    is_featured: document.getElementById('prod-featured').checked,
    is_best_seller: document.getElementById('prod-bestseller').checked,
  };

  const url = id ? `${API_BASE}/products/${id}` : `${API_BASE}/products`;
  const method = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminState.token}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 401) {
      sessionStorage.removeItem('redora_admin_token');
      adminState.token = '';
      checkAuth();
      throw new Error('Session expired. Please sign in again.');
    }

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || 'Failed to save product');
    }

    closeFormModal();
    showToast(id ? 'Product updated successfully' : 'Product created successfully');
    loadDashboard();
  } catch (err) {
    showToast(err.message);
  }
});

window.openDeleteModal = (id, name) => {
  adminState.deleteId = id;
  document.getElementById('delete-prod-name').textContent = name;
  document.getElementById('delete-modal').classList.add('open');
};

window.closeDeleteModal = () => {
  adminState.deleteId = null;
  document.getElementById('delete-modal').classList.remove('open');
};

document.getElementById('confirm-delete-btn').addEventListener('click', async () => {
  if (!adminState.deleteId) return;
  try {
    const res = await fetch(`${API_BASE}/products/${adminState.deleteId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminState.token}` },
    });
    if (!res.ok) throw new Error('Failed to delete product');
    closeDeleteModal();
    showToast('Product deleted');
    loadDashboard();
  } catch (err) {
    showToast(err.message);
  }
});

let searchTimer;
document.getElementById('admin-search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadAdminProducts, 250);
});

document.getElementById('admin-category-filter').addEventListener('change', loadAdminProducts);

document.addEventListener('DOMContentLoaded', () => {
  lucide.createIcons();
  checkAuth();
});
