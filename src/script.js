// API Base URL - sesuaikan dengan path Anda
const API_BASE = 'http://localhost/tenant';

// Global state
let currentTenant = null;
let currentCart = [];

// Utility functions
function formatRupiah(amount) {
    return 'Rp ' + amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => {
        page.classList.add('hidden');
    });
    
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.classList.remove('hidden');
    }
}

async function apiCall(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}/${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        const contentType = response.headers.get('content-type') || '';

        const text = await response.text();
        console.log('Response text:', text);

        if (!contentType.includes('application/json')) {
            throw new Error(`Expected JSON but received: ${text}`);
        }

        const data = JSON.parse(text);
        
        if (!data.success) {
            throw new Error(data.message || 'API call failed');
        }
        
        return data;
    } catch (error) {
        console.error('API Error:', error);
        alert('Error: ' + error.message);
        throw error;
    }
}

// Cart functions
async function loadCart() {
    try {
        const data = await apiCall('cart.php');
        currentCart = data.data || [];
        updateCartCount();
        return currentCart;
    } catch (error) {
        currentCart = [];
        updateCartCount();
        return [];
    }
}

async function addToCart(menuItem, tenant) {
    if (!menuItem || !tenant) {
        alert('Menu item atau tenant tidak valid');
        return;
    }
    try {
        const data = await apiCall('cart.php', {
            method: 'POST',
            body: JSON.stringify({
                menu_id: menuItem.menu_id,
                tenant_id: tenant.tenant_id,
                quantity: 1
            })
        });
        
        currentCart = data.data || [];
        updateCartCount();
        
        alert(`${menuItem.name} berhasil ditambahkan ke keranjang!`);
        
    } catch (error) {
        console.error('Error adding to cart:', error);
    }
}

async function updateCartItemQuantity(menuId, tenantId, change) {
    const item = currentCart.find(item => 
        item.menu_id === menuId && item.tenant_id === tenantId
    );

    if (!item) return;

    const newQuantity = item.quantity + change;
    
    if (newQuantity <= 0) {
        await removeFromCart(menuId, tenantId);
    } else {
        try {
            const data = await apiCall('cart.php', {
                method: 'PUT',
                body: JSON.stringify({
                    menu_id: menuId,
                    tenant_id: tenantId,
                    quantity: newQuantity
                })
            });
            
            currentCart = data.data || [];
            updateCartCount();
            renderCartItems();
        } catch (error) {
            console.error('Error updating cart:', error);
        }
    }
}

async function removeFromCart(menuId, tenantId) {
    try {
        const data = await apiCall('cart.php', {
            method: 'DELETE',
            body: JSON.stringify({
                menu_id: menuId,
                tenant_id: tenantId
            })
        });
        
        currentCart = data.data || [];
        updateCartCount();
        renderCartItems();
    } catch (error) {
        console.error('Error removing from cart:', error);
    }
}

function updateCartCount() {
    const cartCount = currentCart.reduce((total, item) => total + item.quantity, 0);
    document.getElementById('cartCount').textContent = cartCount;
}

// Tenant functions
async function loadTenants() {
    try {
        const data = await apiCall('get_tenants.php');
        return data.data || [];
    } catch (error) {
        console.error('Error loading tenants:', error);
        return [];
    }
}

async function loadMenu(tenantId = null) {
    try {
        const endpoint = tenantId ? `get_menus.php?id=${tenantId}` : 'get_menus.php';
        const data = await apiCall(endpoint);
        return data.data || [];
    } catch (error) {
        console.error('Error loading menu:', error);
        return [];
    }
}

async function renderTenants(filter = 'open') {
    const tenants = await loadTenants();
    const tenantListEl = document.getElementById('tenant-list');
    
    let filteredTenants = tenants;
    if (filter === 'open') {
        filteredTenants = tenants.filter(tenant => tenant.status === 'open');
    }

    // Update tab counts
    const openCount = tenants.filter(tenant => tenant.status === 'open').length;
    const allCount = tenants.length;
    
    document.getElementById('open-count').textContent = openCount;
    document.getElementById('all-count').textContent = allCount;

    tenantListEl.innerHTML = filteredTenants.map(tenant => `
        <div class="card tenant-card" onclick="routerNavigate('tenant-detail', ${tenant.tenant_id})" role="button" tabindex="0">
            <img src="${tenant.image || ''}" alt="${tenant.name}" class="tenant-img">
            <div class="tenant-content">
                <h3 class="tenant-title">${tenant.name}</h3>
                <div class="tenant-location">
                    📍 ${tenant.floor || '-'}
                </div>
                <div class="tenant-status ${tenant.status === 'open' ? 'status-open' : 'status-closed'}">
                    ${tenant.status === 'open' ? 'Buka' : 'Tutup'}
                </div>
                <p>${tenant.description || ''}</p>
                <button class="btn-primary" onclick="routerNavigate('tenant-detail', ${tenant.tenant_id})" ${tenant.status === 'open' ? '' : 'disabled'}>
                Lihat Menu
            </button>
            </div>
        </div>
    `).join('');

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-filter') === filter);
    });
}

async function renderTenantDetail(tenantId) {
    const tenants = await loadTenants();
    const tenant = tenants.find(t => String(t.tenant_id) === String(tenantId));
    
    if (!tenant) {
        alert('Tenant tidak ditemukan');
        routerNavigate('tenants');
        return;
    }

    currentTenant = tenant;
    const menuItems = await loadMenu(tenantId);
        console.log('Menu items loaded:', menuItems);  // <-- debug


    const tenantDetailEl = document.getElementById('tenant-detail');
    tenantDetailEl.innerHTML = `
        <div class="tenant-header">
            <img src="${tenant.image || ''}" alt="${tenant.name}" class="tenant-header-img">
            <div class="tenant-info">
                <h2>${tenant.name}</h2>
                <div class="tenant-location">📍 ${tenant.floor || '-'} ${tenant.size ? `• ${tenant.size}` : ''}</div>
                <div class="tenant-status ${tenant.status === 'open' ? 'status-open' : 'status-closed'}">
                    ${tenant.status === 'open' ? 'Buka' : 'Tutup'}
                </div>
                <p class="tenant-description">${tenant.description || ''}</p>
            </div>
        </div>
    `;

    renderMenuItems(menuItems);
}

function renderMenuItems(menuItems) {
    const menuListEl = document.getElementById('menu-list');
    
    if (!menuItems || menuItems.length === 0) {
        menuListEl.innerHTML = '<p style="text-align: center; color: #64748b; grid-column: 1 / -1;">Tidak ada menu yang tersedia</p>';
        return;
    }

    if (!currentTenant) {
        menuListEl.innerHTML = '<p style="text-align: center; color: #64748b;">Tenant belum dipilih</p>';
        return;
    }

    menuListEl.innerHTML = menuItems.map(menu => `
        <div class="card menu-card">
            <img src="${menu.image || ''}" alt="${menu.name}" class="menu-img">
            <div class="menu-content">
                <span class="menu-category">${menu.category || '-'}</span>
                <h3 class="menu-title">${menu.name}</h3>
                <p class="menu-description">${menu.description || ''}</p>
                <div class="menu-price">${formatRupiah(menu.price)}</div>
                <button 
                    class="btn-primary" 
                    onclick="addToCart(${JSON.stringify(menu).replace(/"/g, '&quot;')}, ${JSON.stringify(currentTenant).replace(/"/g, '&quot;')})"
                    ${currentTenant.status === 'open' ? '' : 'disabled'}
                >
                    Tambah ke Keranjang
                </button>
            </div>
        </div>
    `).join('');
}

function applyMenuFilter() {
    const filter = document.getElementById('menuFilter').value;
    if (!currentTenant) return;
    
    loadMenu(currentTenant.tenant_id).then(menuItems => {
        const filtered = filter === 'all' 
            ? menuItems 
            : menuItems.filter(menu => menu.category === filter);
        renderMenuItems(filtered);
    });
}

// Cart sidebar functions
async function renderCartItems() {
    await loadCart();
    const cartItemsEl = document.getElementById('cartItems');
    const cartTotalEl = document.getElementById('cartTotal');
    
    if (currentCart.length === 0) {
        cartItemsEl.innerHTML = '<p style="text-align: center; color: #64748b; padding: 2rem;">Keranjang kosong</p>';
        cartTotalEl.textContent = 'Rp 0';
        return;
    }

    let total = 0;
    cartItemsEl.innerHTML = currentCart.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        return `
            <div class="cart-item">
                <img src="${item.image || ''}" alt="${item.name}" class="cart-item-img">
                <div class="cart-item-details">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-price">${formatRupiah(item.price)}</div>
                    <div class="cart-item-controls">
                        <button class="qty-btn" onclick="updateCartItemQuantity(${item.menu_id}, ${item.tenant_id}, -1)">-</button>
                        <span>${item.quantity}</span>
                        <button class="qty-btn" onclick="updateCartItemQuantity(${item.menu_id}, ${item.tenant_id}, 1)">+</button>
                        <button class="remove-btn" onclick="removeFromCart(${item.menu_id}, ${item.tenant_id})">Hapus</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    cartTotalEl.textContent = formatRupiah(total);
}

function openCartSidebar() {
    renderCartItems();
    document.getElementById('cartSidebar').classList.remove('hidden');
    document.getElementById('overlay').classList.remove('hidden');
}

function closeCartSidebar() {
    document.getElementById('cartSidebar').classList.add('hidden');
    document.getElementById('overlay').classList.add('hidden');
}

// Checkout functions
async function renderCheckout() {
    await loadCart();
    const checkoutItemsEl = document.getElementById('checkoutItems');
    const checkoutTotalEl = document.getElementById('checkoutTotal');
    
    if (currentCart.length === 0) {
        checkoutItemsEl.innerHTML = '<p style="text-align: center; color: #64748b; padding: 2rem;">Keranjang kosong</p>';
        checkoutTotalEl.textContent = 'Rp 0';
        return;
    }

    let total = 0;
    checkoutItemsEl.innerHTML = currentCart.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        
        return `
            <div class="order-item">
                <span>${item.name} (${item.tenant_name || ''}) x${item.quantity}</span>
                <span>${formatRupiah(itemTotal)}</span>
            </div>
        `;
    }).join('');

    checkoutTotalEl.textContent = formatRupiah(total);
}

// Order functions
async function loadOrders() {
    try {
        const data = await apiCall('orders.php');
        return data.data || [];
    } catch (error) {
        console.error('Error loading orders:', error);
        return [];
    }
}

async function createOrder(orderData) {
    try {
        const data = await apiCall('orders.php', {
            method: 'POST',
            body: JSON.stringify(orderData)
        });
        
        return data;
    } catch (error) {
        console.error('Error creating order:', error);
        throw error;
    }
}

async function renderOrderHistory() {
    const orders = await loadOrders();
    const orderHistoryEl = document.getElementById('order-history');
    
    if (orders.length === 0) {
        orderHistoryEl.innerHTML = '<p style="text-align: center; color: #64748b; padding: 2rem;">Belum ada pesanan</p>';
        return;
    }

    orderHistoryEl.innerHTML = orders.map(order => `
        <div class="card order-card">
            <div class="order-header">
                <span class="order-id">#${order.id}</span>
                <span class="order-status status-${order.status}">${order.status}</span>
            </div>
            <div class="order-items">
                ${order.items.map(item => `
                    <div class="order-item">
                        <span>${item.name} (${item.tenant_name || ''}) x${item.quantity}</span>
                        <span>${formatRupiah(item.price * item.quantity)}</span>
                    </div>
                `).join('')}
            </div>
            <div class="order-total">
                Total: ${formatRupiah(order.total)}
            </div>
            <div style="margin-top: 1rem; font-size: 0.875rem; color: #64748b;">
                ${new Date(order.created_at).toLocaleDateString('id-ID')}
            </div>
        </div>
    `).join('');
}

// Router
function routerNavigate(page, tenantId = null) {
    switch(page) {
        case 'home':
            showPage('page-home');
            break;
        case 'tenants':
            renderTenants();
            showPage('page-tenants');
            break;
        case 'tenant-detail':
            if (tenantId) {
                renderTenantDetail(tenantId);
                showPage('page-tenant-detail');
            }
            break;
        case 'checkout':
            renderCheckout();
            showPage('page-checkout');
            break;
        case 'orders':
            renderOrderHistory();
            showPage('page-orders');
            break;
    }
}

// Event listeners
document.addEventListener('DOMContentLoaded', function() {
    loadCart().then(() => {
        updateCartCount();
    });
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const filter = this.getAttribute('data-filter');
            renderTenants(filter);
        });
    });

    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
        checkoutForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            if (currentCart.length === 0) {
                alert('Keranjang masih kosong!');
                return;
            }

            const customerName = document.getElementById('customerName').value.trim();
            const tableNumber = document.getElementById('tableNumber').value.trim();
            const orderNotes = document.getElementById('orderNotes').value.trim();

            if (!customerName || !tableNumber) {
                alert('Nama pelanggan dan nomor meja wajib diisi!');
                return;
            }

            try {
                const orderData = {
                    customer_name: customerName,
                    table_number: tableNumber,
                    notes: orderNotes,
                    items: currentCart.map(item => ({
                        menu_id: item.menu_id,
                        tenant_id: item.tenant_id,
                        quantity: item.quantity,
                        price: item.price
                    }))
                };

                const result = await createOrder(orderData);
                
                currentCart = [];
                updateCartCount();
                
                alert(`Pesanan #${result.order_id || 'unknown'} berhasil dibuat!`);
                
                routerNavigate('home');
                
            } catch (error) {
                alert('Error creating order: ' + error.message);
            }
        });
    }
});

// Initialize
routerNavigate('home');
