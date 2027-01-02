const TENANT_ID = 'tenant_demo_de';
const TAX_RATE = 19;
const STATUS_LABELS = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Completed',
  invoiced: 'Invoiced',
  cancelled: 'Cancelled',
};

const state = {
  orders: [],
  stats: null,
  billing: null,
  editingId: null,
  items: [],
};

const els = {
  tenantLabel: document.getElementById('tenant-label'),
  planBadge: document.getElementById('plan-badge'),
  kpiOpen: document.getElementById('kpi-open'),
  kpiCompleted: document.getElementById('kpi-completed'),
  kpiInvoiced: document.getElementById('kpi-invoiced'),
  kpiValue: document.getElementById('kpi-value'),
  statusStrip: document.getElementById('status-strip'),
  searchInput: document.getElementById('search-input'),
  statusFilter: document.getElementById('status-filter'),
  ordersBody: document.getElementById('orders-body'),
  ordersCards: document.getElementById('orders-cards'),
  drawer: document.getElementById('order-drawer'),
  backdrop: document.getElementById('drawer-backdrop'),
  form: document.getElementById('order-form'),
  itemsList: document.getElementById('items-list'),
  formError: document.getElementById('form-error'),
  invoiceSheet: document.getElementById('invoice-sheet'),
  invoicePage: document.getElementById('invoice-page'),
  toast: document.getElementById('toast'),
};

function money(value) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(Number(value) || 0);
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function previewTotals(items) {
  const normalized = items.map((item) => ({
    ...item,
    total: roundMoney(Number(item.quantity) * Number(item.unitPrice)),
  }));
  const subtotal = roundMoney(normalized.reduce((sum, item) => sum + item.total, 0));
  const taxAmount = roundMoney((subtotal * TAX_RATE) / 100);
  const grandTotal = roundMoney(subtotal + taxAmount);
  return { items: normalized, subtotal, taxAmount, grandTotal };
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Tenant-Id': TENANT_ID,
      ...(options.headers || {}),
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.details) ? ` ${data.details.join('; ')}` : '';
    throw new Error((data.error || 'Request failed') + detail);
  }
  return data;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => els.toast.classList.add('hidden'), 2400);
}

function vehicleLabel(order) {
  const name = [order.vehicleMake, order.vehicleModel].filter(Boolean).join(' ') || 'Vehicle';
  return name;
}

function renderStats() {
  const stats = state.stats;
  if (!stats) return;
  const open = (stats.byStatus.pending || 0) + (stats.byStatus.in_progress || 0);
  els.kpiOpen.textContent = String(open);
  els.kpiCompleted.textContent = String(stats.byStatus.completed || 0);
  els.kpiInvoiced.textContent = String(stats.byStatus.invoiced || 0);
  els.kpiValue.textContent = money(stats.totalValue);
  els.planBadge.textContent = `Plan · ${stats.planKey || '—'} · ${stats.subscriptionStatus || ''}`;
  els.tenantLabel.textContent = stats.tenantId;

  const current = els.statusFilter.value;
  els.statusStrip.innerHTML = Object.entries(STATUS_LABELS)
    .map(([status, label]) => {
      const count = stats.byStatus[status] || 0;
      const active = current === status ? 'active' : '';
      return `<button class="status-pill ${active}" data-status="${status}" type="button">${label} · ${count}</button>`;
    })
    .join('');
}

function statusSelect(order) {
  return `
    <select class="quick-status" data-id="${order.id}" aria-label="Change status for ${escapeHtml(order.orderNumber)}">
      ${Object.entries(STATUS_LABELS)
        .map(
          ([status, label]) =>
            `<option value="${status}" ${status === order.status ? 'selected' : ''}>${label}</option>`
        )
        .join('')}
    </select>
  `;
}

function orderActions(order) {
  return `
    <div class="row-actions">
      <button class="btn ghost" data-action="edit" data-id="${order.id}" type="button">Edit</button>
      <button class="btn ghost" data-action="print" data-id="${order.id}" type="button">Print</button>
      <button class="btn danger" data-action="delete" data-id="${order.id}" type="button">Delete</button>
    </div>
  `;
}

function renderOrders() {
  if (!state.orders.length) {
    els.ordersBody.innerHTML = `<tr><td colspan="6" class="empty">No work orders match this filter.</td></tr>`;
    els.ordersCards.innerHTML = `<p class="empty">No work orders match this filter.</p>`;
    return;
  }

  els.ordersBody.innerHTML = state.orders
    .map((order) => {
      const plate = order.licensePlate || '—';
      const vin = order.vehicleVin || '—';
      return `
        <tr>
          <td>
            <strong>${escapeHtml(order.orderNumber)}</strong>
            <div class="vehicle-meta">${escapeHtml(order.clientPhone || '')}</div>
          </td>
          <td>${escapeHtml(order.clientName)}</td>
          <td>
            ${escapeHtml(vehicleLabel(order))}
            <div class="vehicle-meta">${escapeHtml(plate)} · ${escapeHtml(vin)}</div>
          </td>
          <td>
            <span class="badge ${order.status}">${STATUS_LABELS[order.status] || order.status}</span>
            <div>${statusSelect(order)}</div>
          </td>
          <td class="num">${money(order.grandTotal)}</td>
          <td>${orderActions(order)}</td>
        </tr>
      `;
    })
    .join('');

  els.ordersCards.innerHTML = state.orders
    .map((order) => {
      const plate = order.licensePlate || '—';
      const vin = order.vehicleVin || '—';
      return `
        <article class="order-card">
          <div class="order-card-top">
            <strong>${escapeHtml(order.orderNumber)}</strong>
            <span class="badge ${order.status}">${STATUS_LABELS[order.status] || order.status}</span>
          </div>
          <div>${escapeHtml(order.clientName)}</div>
          <div class="vehicle-meta">${escapeHtml(vehicleLabel(order))} · ${escapeHtml(plate)}</div>
          <div class="vehicle-meta">${escapeHtml(vin)}</div>
          <div class="order-card-meta">
            ${statusSelect(order)}
            <strong>${money(order.grandTotal)}</strong>
          </div>
          <div class="order-card-foot">${orderActions(order)}</div>
        </article>
      `;
    })
    .join('');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function currentFilters() {
  const params = new URLSearchParams();
  const q = els.searchInput.value.trim();
  const status = els.statusFilter.value;
  if (q) params.set('q', q);
  if (status) params.set('status', status);
  const query = params.toString();
  return query ? `/api/orders?${query}` : '/api/orders';
}

async function refresh() {
  const [stats, billing, list] = await Promise.all([
    api('/api/stats'),
    api('/api/billing'),
    api(currentFilters()),
  ]);
  state.stats = stats;
  state.billing = billing;
  state.orders = list.orders;
  renderStats();
  renderOrders();
}

function openDrawer(order = null) {
  state.editingId = order?.id || null;
  document.getElementById('drawer-kicker').textContent = order ? order.orderNumber : 'New work order';
  document.getElementById('drawer-title').textContent = order ? 'Edit order' : 'Create order';
  document.getElementById('field-orderNumber').value = order?.orderNumber || '';
  document.getElementById('field-status').value = order?.status || 'pending';
  document.getElementById('field-clientName').value = order?.clientName || '';
  document.getElementById('field-clientPhone').value = order?.clientPhone || '';
  document.getElementById('field-vehicleMake').value = order?.vehicleMake || '';
  document.getElementById('field-vehicleModel').value = order?.vehicleModel || '';
  document.getElementById('field-licensePlate').value = order?.licensePlate || '';
  document.getElementById('field-vehicleVin').value = order?.vehicleVin || '';
  state.items = order?.items?.length
    ? order.items.map((item) => ({ ...item }))
    : [{ type: 'labor', description: '', quantity: 1, unitPrice: 0 }];
  els.formError.classList.add('hidden');
  renderItems();
  els.drawer.classList.remove('hidden');
  els.backdrop.classList.remove('hidden');
  els.drawer.setAttribute('aria-hidden', 'false');
}

function closeDrawer() {
  els.drawer.classList.add('hidden');
  els.backdrop.classList.add('hidden');
  els.drawer.setAttribute('aria-hidden', 'true');
}

function renderItems() {
  els.itemsList.innerHTML = state.items
    .map(
      (item, index) => `
      <div class="item-row" data-index="${index}">
        <label class="field-type">Type
          <select data-field="type">
            <option value="labor" ${item.type === 'labor' ? 'selected' : ''}>Labor</option>
            <option value="part" ${item.type === 'part' ? 'selected' : ''}>Part</option>
          </select>
        </label>
        <label class="field-desc">Description
          <input data-field="description" value="${escapeHtml(item.description)}" />
        </label>
        <label class="field-qty">Qty
          <input data-field="quantity" type="number" min="0.01" step="0.01" value="${item.quantity}" />
        </label>
        <label class="field-price">Unit EUR
          <input data-field="unitPrice" type="number" min="0" step="0.01" value="${item.unitPrice}" />
        </label>
        <label class="field-total">Total
          <input value="${money(roundMoney(Number(item.quantity) * Number(item.unitPrice)))}" disabled />
        </label>
        <button class="icon-btn remove-item" data-remove="${index}" type="button" aria-label="Remove item">×</button>
      </div>
    `
    )
    .join('');
  updatePreview();
}

function updatePreview() {
  const totals = previewTotals(state.items);
  document.getElementById('preview-subtotal').textContent = money(totals.subtotal);
  document.getElementById('preview-tax').textContent = money(totals.taxAmount);
  document.getElementById('preview-grand').textContent = money(totals.grandTotal);
}

function collectForm() {
  return {
    orderNumber: document.getElementById('field-orderNumber').value.trim() || undefined,
    status: document.getElementById('field-status').value,
    clientName: document.getElementById('field-clientName').value.trim(),
    clientPhone: document.getElementById('field-clientPhone').value.trim(),
    vehicleMake: document.getElementById('field-vehicleMake').value.trim(),
    vehicleModel: document.getElementById('field-vehicleModel').value.trim(),
    licensePlate: document.getElementById('field-licensePlate').value.trim(),
    vehicleVin: document.getElementById('field-vehicleVin').value.trim(),
    items: state.items.map((item) => ({
      type: item.type,
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    })),
  };
}

function showInvoice(order) {
  const rows = order.items
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.type)}</td>
        <td>${escapeHtml(item.description)}</td>
        <td class="num">${item.quantity}</td>
        <td class="num">${money(item.unitPrice)}</td>
        <td class="num">${money(item.total)}</td>
      </tr>`
    )
    .join('');

  els.invoicePage.innerHTML = `
    <p class="muted">Kombainas · ${escapeHtml(order.tenantId)}</p>
    <h2>Work order ${escapeHtml(order.orderNumber)}</h2>
    <p>Status: ${STATUS_LABELS[order.status] || order.status}</p>
    <div class="invoice-meta">
      <div>
        <strong>Client</strong>
        <div>${escapeHtml(order.clientName)}</div>
        <div>${escapeHtml(order.clientPhone || '')}</div>
      </div>
      <div>
        <strong>Vehicle</strong>
        <div>${escapeHtml(vehicleLabel(order))}</div>
        <div>${escapeHtml(order.licensePlate || '—')} · ${escapeHtml(order.vehicleVin || '—')}</div>
      </div>
    </div>
    <table>
      <thead>
        <tr><th>Type</th><th>Description</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="invoice-meta">
      <div></div>
      <div>
        <div>Subtotal: ${money(order.subtotal)}</div>
        <div>MwSt. ${order.taxRate}%: ${money(order.taxAmount)}</div>
        <strong>Grand total: ${money(order.grandTotal)}</strong>
      </div>
    </div>
  `;
  els.invoiceSheet.classList.remove('hidden');
  els.invoiceSheet.setAttribute('aria-hidden', 'false');
}

function hideInvoice() {
  els.invoiceSheet.classList.add('hidden');
  els.invoiceSheet.setAttribute('aria-hidden', 'true');
}

document.getElementById('new-order-btn').addEventListener('click', () => openDrawer());
document.getElementById('close-drawer').addEventListener('click', closeDrawer);
document.getElementById('cancel-drawer').addEventListener('click', closeDrawer);
els.backdrop.addEventListener('click', closeDrawer);
document.getElementById('add-labor').addEventListener('click', () => {
  state.items.push({ type: 'labor', description: '', quantity: 1, unitPrice: 0 });
  renderItems();
});
document.getElementById('add-part').addEventListener('click', () => {
  state.items.push({ type: 'part', description: '', quantity: 1, unitPrice: 0 });
  renderItems();
});

function syncItemRow(event) {
  const row = event.target.closest('.item-row');
  if (!row) return;
  const index = Number(row.dataset.index);
  const field = event.target.dataset.field;
  if (!field) return;
  state.items[index][field] = event.target.value;
  const totalInput = row.querySelector('.field-total input');
  if (totalInput) {
    const item = state.items[index];
    totalInput.value = money(roundMoney(Number(item.quantity) * Number(item.unitPrice)));
  }
  updatePreview();
}

els.itemsList.addEventListener('input', syncItemRow);
els.itemsList.addEventListener('change', syncItemRow);

els.itemsList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-remove]');
  if (!button) return;
  const index = Number(button.dataset.remove);
  state.items.splice(index, 1);
  if (!state.items.length) {
    state.items.push({ type: 'labor', description: '', quantity: 1, unitPrice: 0 });
  }
  renderItems();
});

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.formError.classList.add('hidden');
  try {
    const payload = collectForm();
    if (state.editingId) {
      await api(`/api/orders/${state.editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Work order updated');
    } else {
      await api('/api/orders', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Work order created');
    }
    closeDrawer();
    await refresh();
  } catch (error) {
    els.formError.textContent = error.message;
    els.formError.classList.remove('hidden');
  }
});

document.getElementById('print-order-btn').addEventListener('click', () => {
  const payload = collectForm();
  const totals = previewTotals(payload.items);
  showInvoice({
    tenantId: TENANT_ID,
    orderNumber: payload.orderNumber || 'DRAFT',
    ...payload,
    ...totals,
    taxRate: TAX_RATE,
  });
});

async function handleOrderAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const order = state.orders.find((item) => item.id === button.dataset.id);
  if (!order) return;
  if (button.dataset.action === 'edit') openDrawer(order);
  if (button.dataset.action === 'print') showInvoice(order);
  if (button.dataset.action === 'delete') {
    if (!confirm(`Delete ${order.orderNumber}?`)) return;
    await api(`/api/orders/${order.id}`, { method: 'DELETE' });
    showToast('Work order deleted');
    await refresh();
  }
}

async function handleStatusChange(event) {
  const select = event.target.closest('.quick-status');
  if (!select) return;
  try {
    await api(`/api/orders/${select.dataset.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: select.value }),
    });
    showToast('Status updated');
    await refresh();
  } catch (error) {
    showToast(error.message);
    await refresh();
  }
}

els.ordersBody.addEventListener('click', handleOrderAction);
els.ordersCards.addEventListener('click', handleOrderAction);
els.ordersBody.addEventListener('change', handleStatusChange);
els.ordersCards.addEventListener('change', handleStatusChange);

els.statusStrip.addEventListener('click', async (event) => {
  const pill = event.target.closest('[data-status]');
  if (!pill) return;
  els.statusFilter.value = els.statusFilter.value === pill.dataset.status ? '' : pill.dataset.status;
  await refresh();
});

let searchTimer;
els.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => refresh().catch((error) => showToast(error.message)), 200);
});
els.statusFilter.addEventListener('change', () => refresh().catch((error) => showToast(error.message)));

document.getElementById('close-invoice').addEventListener('click', hideInvoice);
document.getElementById('print-invoice').addEventListener('click', () => window.print());

refresh().catch((error) => {
  els.ordersBody.innerHTML = `<tr><td colspan="6" class="empty">${escapeHtml(error.message)}</td></tr>`;
  els.ordersCards.innerHTML = `<p class="empty">${escapeHtml(error.message)}</p>`;
});
