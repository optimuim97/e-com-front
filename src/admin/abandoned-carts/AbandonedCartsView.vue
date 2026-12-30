<template>
  <div class="abandoned-carts">

    <!-- Header -->
    <div class="page-header">
      <div>
        <h1 class="page-title">Paniers abandonnés</h1>
        <p class="page-subtitle">
          Relances automatiques à J+1 et J+3. Un panier disparaît de cette liste
          dès que la cliente commande, ou au bout de 7 jours.
        </p>
      </div>
    </div>

    <!-- Stats cards -->
    <div class="stats-grid" v-if="stats">
      <div class="stat-card">
        <div class="stat-card__icon stat-card__icon--rose">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 001.99 1.61h9.72a2 2 0 001.99-1.61L23 6H6"/></svg>
        </div>
        <div class="stat-card__body">
          <p class="stat-card__value">{{ stats.total_abandoned }}</p>
          <p class="stat-card__label">Paniers abandonnés</p>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon stat-card__icon--amber">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        </div>
        <div class="stat-card__body">
          <p class="stat-card__value">{{ stats.pending_j1 }}</p>
          <p class="stat-card__label">En attente J+1</p>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon stat-card__icon--blue">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
        </div>
        <div class="stat-card__body">
          <p class="stat-card__value">{{ stats.reminder_1_sent }}</p>
          <p class="stat-card__label">Relances J+1 envoyées</p>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon stat-card__icon--purple">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>
        </div>
        <div class="stat-card__body">
          <p class="stat-card__value">{{ stats.reminder_3_sent }}</p>
          <p class="stat-card__label">Relances J+3 envoyées</p>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-card__icon stat-card__icon--green">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
        </div>
        <div class="stat-card__body">
          <p class="stat-card__value">{{ stats.recovered }}</p>
          <p class="stat-card__label">Paniers récupérés</p>
        </div>
      </div>

      <!-- Cumul réservé : le serveur ne l'envoie qu'avec `finance.view`. -->
      <div v-if="stats.revenue_at_risk !== null" class="stat-card stat-card--wide">
        <div class="stat-card__icon stat-card__icon--green">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/></svg>
        </div>
        <div class="stat-card__body">
          <p class="stat-card__value">{{ formatPrice(stats.revenue_at_risk) }}</p>
          <p class="stat-card__label">Chiffre d'affaires à risque</p>
        </div>
      </div>
    </div>

    <!-- Filter -->
    <div class="filters-bar">
      <select v-model="filter" class="input input--sm" @change="load(1)">
        <option value="">Tous</option>
        <option value="no_reminder">Sans relance</option>
        <option value="j1_sent">J+1 envoyé</option>
        <option value="j3_sent">J+3 envoyé</option>
        <option value="recovered">Récupérés (commandé depuis)</option>
      </select>

      <p v-if="filter === 'recovered'" class="filters-bar__note">
        Ces clientes ont commandé après avoir laissé leur panier. Aucune relance
        ne leur est envoyée.
      </p>
    </div>

    <!-- Table -->
    <div class="table-card">
      <div v-if="loading" class="table-empty">Chargement…</div>
      <div v-else-if="carts.length === 0" class="table-empty">Aucun panier abandonné pour ce filtre.</div>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Email</th>
            <th>Articles</th>
            <!-- Retirée plutôt que remplie de tirets : une colonne vide
                 n'apprend rien et prend la place d'une qui dirait quelque
                 chose. -->
            <th v-if="montantsVisibles">Valeur</th>
            <th>Abandonné le</th>
            <th>J+1</th>
            <th>J+3</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="cart in carts" :key="cart.id" class="data-table__row">
            <td class="font-medium">{{ cart.user_name }}</td>
            <td class="text-muted">{{ cart.user_email }}</td>
            <td>
              <span class="badge badge-items">{{ cart.items_count }} article{{ cart.items_count > 1 ? 's' : '' }}</span>
            </td>
            <td v-if="montantsVisibles" class="font-semibold text-rose">{{ formatPrice(cart.subtotal) }}</td>
            <td class="text-muted text-sm">{{ cart.abandoned_at }}</td>
            <td>
              <span v-if="cart.reminder_1_sent_at" class="badge badge--success" :title="cart.reminder_1_sent_at">
                ✓ {{ cart.reminder_1_sent_at }}
              </span>
              <span v-else class="badge badge--warning">En attente</span>
            </td>
            <td>
              <span v-if="cart.reminder_3_sent_at" class="badge badge--success" :title="cart.reminder_3_sent_at">
                ✓ {{ cart.reminder_3_sent_at }}
              </span>
              <span v-else-if="cart.reminder_1_sent_at" class="badge badge--warning">Planifié</span>
              <span v-else class="text-muted text-sm">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <AdminPagination
      :current-page="page"
      :last-page="meta?.last_page"
      :total="meta?.total"
      :show-per-page="false"
      item-singular="panier abandonné"
      item-plural="paniers abandonnés"
      @update:page="load"
    />

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '@/api'
import AdminPagination from '@/admin/components/AdminPagination.vue'

const carts   = ref([])
const stats   = ref(null)
const meta    = ref(null)
const loading = ref(false)
const page    = ref(1)
const filter  = ref('')

// Dicté par le serveur, et non deviné ici : lui seul connaît les permissions,
// et un écran qui décide de son côté finit par montrer une colonne vide.
const montantsVisibles = computed(() => meta.value?.can_see_amounts === true)

async function loadStats() {
  try {
    const { data } = await api.get('/admin/abandoned-carts/stats')
    stats.value = data
  } catch { /* ignore */ }
}

async function load(p = 1) {
  page.value  = p
  loading.value = true
  try {
    const params = { page: p }
    if (filter.value) params.status = filter.value
    const { data } = await api.get('/admin/abandoned-carts', { params })
    carts.value = data.data
    meta.value  = data.meta
  } finally {
    loading.value = false
  }
}

/*
 * Un montant absent s'écrit « — », jamais « 0 F ».
 *
 * Le serveur renvoie `null` quand la permission finance.view manque ; le
 * remplacer par zéro faisait lire « il n'y a rien à récupérer » là où il
 * fallait lire « ce n'est pas votre affaire ».
 */
function formatPrice(val) {
  if (val === null || val === undefined) return '—'

  return new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'XOF', maximumFractionDigits: 0
  }).format(val)
}

onMounted(() => { loadStats(); load(1) })
</script>

<style scoped>
.abandoned-carts {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.page-header { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: var(--space-4); }
.page-title  { font-family: var(--font-display); font-size: 1.75rem; font-weight: 700; color: var(--gray-800); }
.page-subtitle { color: var(--gray-400); font-size: 0.875rem; margin-top: 2px; }

/* Stats */
/* Les colonnes se déduisent de la place disponible : la carte du cumul
   n'apparaît qu'avec finance.view, et une grille figée à quatre laissait
   selon les cas un trou ou une carte orpheline sur sa ligne. */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: var(--space-4);
}

.stat-card {
  background: var(--color-surface);
  border: 1px solid var(--cream-200);
  border-radius: var(--radius-xl);
  padding: var(--space-5);
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

/* Le cumul tient la ligne entière : c'est le chiffre qu'on vient chercher,
   et le mettre à la taille des autres le noierait parmi eux. */
.stat-card--wide {
  grid-column: 1 / -1;
}

.stat-card__icon {
  width: 48px; height: 48px;
  border-radius: var(--radius-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  flex-shrink: 0;
}

.stat-card__icon--rose   { background: #fce8f0; }
.stat-card__icon--amber  { background: #fef3c7; }
.stat-card__icon--blue   { background: #dbeafe; }
.stat-card__icon--purple { background: #ede9fe; }
.stat-card__icon--green  { background: #dcfce7; }

.stat-card__value { font-size: 1.75rem; font-weight: 800; color: var(--gray-800); line-height: 1.1; }
.stat-card__label { font-size: 0.8125rem; color: var(--gray-400); margin-top: 2px; }

/* Filters */
.filters-bar { display: flex; gap: var(--space-3); align-items: center; flex-wrap: wrap; }
.filters-bar .input { max-width: 240px; }
.filters-bar__note {
  font-size: 0.8125rem;
  color: var(--gray-500);
  margin: 0;
}

/* Table */
.table-card {
  background: var(--color-surface);
  border: 1px solid var(--cream-200);
  border-radius: var(--radius-xl);
  overflow: hidden;
}

.table-empty {
  padding: var(--space-10);
  text-align: center;
  color: var(--gray-400);
}

.data-table { width: 100%; border-collapse: collapse; }

.data-table th {
  padding: var(--space-3) var(--space-4);
  text-align: left;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--gray-400);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  background: var(--cream-50);
  border-bottom: 1px solid var(--cream-200);
}

.data-table__row {
  border-bottom: 1px solid var(--cream-100);
  transition: background var(--transition-fast);
}
.data-table__row:hover { background: var(--rose-50); }
.data-table__row:last-child { border-bottom: none; }

.data-table td {
  padding: var(--space-3) var(--space-4);
  font-size: 0.875rem;
  color: var(--gray-700);
  vertical-align: middle;
}

.font-medium  { font-weight: 500; }
.font-semibold{ font-weight: 600; }
.text-rose    { color: var(--rose-600); }
.text-muted   { color: var(--gray-400); }
.text-sm      { font-size: 0.8125rem; }

.badge { display: inline-block; padding: 2px 8px; border-radius: var(--radius-full); font-size: 0.75rem; font-weight: 500; }
.badge-items  { background: var(--cream-100); color: var(--gray-600); }
.badge--success { background: #dcfce7; color: #15803d; }
.badge--warning { background: #fef3c7; color: #92400e; }

/* Pagination */
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
}
.pagination__info { font-size: 0.875rem; color: var(--gray-500); }

/* Le tableau garde sept colonnes : sur un écran étroit il se fait pousser
   plutôt que se tasser, les dates étant illisibles coupées en deux. */
.table-card { overflow-x: auto; }
.data-table { min-width: 720px; }

@media (max-width: 540px) {
  .stats-grid { grid-template-columns: 1fr; }
  .stat-card__value { font-size: 1.5rem; }
}
</style>
