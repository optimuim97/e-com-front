<template>
  <div class="admin-page">
    <header class="page-header">
      <div>
        <span class="eyebrow">Promotions</span>
        <h1 class="page-header__title">Opérations commerciales</h1>
      </div>
      <button @click="openModal()" class="btn btn-primary">Nouvelle promotion</button>
    </header>

    <p class="page-lead">
      Une promotion s'applique d'office, sans code à saisir : la cliente voit le
      prix barré dès le catalogue. Pour un code à saisir au panier, utilisez les
      <RouterLink :to="{ name: 'admin.coupons' }">coupons</RouterLink>.
    </p>

    <!-- Filtres -->
    <div class="card filters">
      <input v-model="filters.search" type="search" class="input"
             placeholder="Rechercher par nom…" @input="debouncedFetch" />
      <select v-model="filters.type" class="input" @change="fetchPromotions">
        <option value="">Tous les types</option>
        <option v-for="t in TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
      </select>
      <label class="filters__toggle">
        <input type="checkbox" v-model="filters.activeOnly" @change="fetchPromotions" />
        En cours seulement
      </label>
    </div>

    <div v-if="loading" class="loader-wrap"><div class="loader"></div></div>

    <div v-else-if="!promotions.length" class="card empty-state">
      <div class="empty-state__icon">🌸</div>
      <p>Aucune promotion. Créez-en une pour lancer une opération.</p>
    </div>

    <div v-else class="card">
      <div class="table-scroll">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Type</th>
              <th>Portée</th>
              <th>Remise</th>
              <th>Période</th>
              <th>État</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="promo in promotions" :key="promo.id">
              <td>
                <strong>{{ promo.name }}</strong>
                <span v-if="promo.priority > 0" class="prio" title="Priorité : passe devant les autres">
                  priorité {{ promo.priority }}
                </span>
              </td>
              <td><span class="badge-type">{{ typeLabel(promo.type) }}</span></td>
              <td>
                <template v-if="promo.scope === 'global'">Tout le catalogue</template>
                <template v-else>{{ promo.products_count }} article(s)</template>
              </td>
              <td>
                {{ discountLabel(promo) }}
                <small v-if="promo.max_discount_amount" class="cap">
                  plafond {{ fmt(promo.max_discount_amount) }}
                </small>
              </td>
              <td class="period">
                {{ periodLabel(promo) }}
                <!-- Une cadence au compteur met l'envoi de 21 h en sommeil : il
                     faut pouvoir le voir sans ouvrir chaque opération. -->
                <small v-if="promo.export_every_orders" class="cap">
                  extraction / {{ promo.export_every_orders }} cdes
                </small>
              </td>
              <td><span :class="stateClass(promo)">{{ stateLabel(promo) }}</span></td>
              <td class="admin-table__action">
                <!-- Le stock engagé est une décision à part de la remise : il se
                     tient sur son propre écran, et c'est là qu'on suit ce qui
                     est parti. -->
                <RouterLink
                  class="btn btn-xs btn-outline"
                  :to="{ name: 'admin.promo-stock', params: { id: promo.id } }"
                >
                  Stock
                </RouterLink>
                <button class="btn btn-xs btn-outline" @click="openModal(promo)">Modifier</button>
                <!-- Une opération se rejoue : mêmes articles, mêmes remises,
                     période nouvelle. Les ressaisir à la main, c'est refaire
                     cinquante lignes et en oublier une. -->
                <button
                  class="btn btn-xs btn-outline"
                  title="Reprendre les articles et les remises dans une nouvelle opération"
                  @click="openModal(promo, { duplicate: true })"
                >
                  Dupliquer
                </button>
                <button class="btn btn-xs btn-danger" @click="remove(promo)">Supprimer</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <PromotionFormModal
      v-if="modalOpen"
      :promotion="editing"
      :duplicate="duplicating"
      @close="modalOpen = false"
      @saved="onSaved"
    />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { usePersistedFilters } from '@/admin/utils/persistedFilters'
import { RouterLink } from 'vue-router'
import api from '@/api'
import PromotionFormModal from './PromotionFormModal.vue'
import { periodLabel, stateClass, stateLabel, TYPES, typeLabel } from './promotion.constants'

const promotions = ref([])
const loading    = ref(true)
const modalOpen  = ref(false)
const editing    = ref(null)
// Copie ou modification : le formulaire part de la même opération, mais
// n'enregistre pas au même endroit.
const duplicating = ref(false)

// Conservés d'une visite à l'autre, comme sur les autres listes.
const filters = usePersistedFilters('promotions', { search: '', type: '', activeOnly: false })

async function fetchPromotions() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/promotions', {
      params: {
        search:      filters.search || undefined,
        type:        filters.type || undefined,
        active_only: filters.activeOnly || undefined,
      },
    })
    promotions.value = data.data ?? data
  } finally {
    loading.value = false
  }
}

// La recherche se déclenche à la frappe : sans délai, chaque lettre
// enverrait une requête.
let searchTimer
function debouncedFetch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(fetchPromotions, 350)
}

function openModal(promo = null, { duplicate = false } = {}) {
  editing.value = promo
  duplicating.value = duplicate
  modalOpen.value = true
}

function onSaved() {
  modalOpen.value = false
  fetchPromotions()
}

async function remove(promo) {
  if (!confirm(`Supprimer la promotion « ${promo.name} » ?`)) return
  await api.delete(`/admin/promotions/${promo.id}`)
  fetchPromotions()
}

function fmt(value) {
  return new Intl.NumberFormat('fr-FR').format(Math.round(Number(value) || 0)) + ' F'
}

function discountLabel(promo) {
  return promo.discount_type === 'percent'
    ? `−${Number(promo.value)} %`
    : `−${fmt(promo.value)}`
}

onMounted(fetchPromotions)
</script>

<style scoped>
.page-lead { color: var(--gray-500); font-size: 0.875rem; margin-bottom: var(--space-4); }
.filters {
  display: flex; gap: var(--space-3); align-items: center;
  flex-wrap: wrap; padding: var(--space-3); margin-bottom: var(--space-4);
}
.filters .input { max-width: 260px; }
.filters__toggle { display: flex; align-items: center; gap: 6px; font-size: 0.875rem; }
.badge-type {
  font-size: 0.75rem; padding: 2px 8px; border-radius: 999px;
  background: var(--gray-100); color: var(--gray-700);
}
.prio {
  display: inline-block; margin-left: 8px; font-size: 0.6875rem;
  color: var(--rose-600); background: var(--rose-50);
  padding: 1px 6px; border-radius: 999px;
}
.cap { display: block; font-size: 0.6875rem; color: var(--gray-400); }
.period { white-space: nowrap; font-size: 0.8125rem; }
.badge-muted { background: var(--gray-100); color: var(--gray-500); }
</style>
