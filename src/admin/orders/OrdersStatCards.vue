<template>
  <!--
    Les cartes d'état des commandes. Cliquables : chacune pose le filtre de son
    statut sur le tableau, et un second clic le retire.
  -->
  <div class="orders-stats">
    <button
      class="stat-card stat-card--all"
      :class="{ 'stat-card--active': !selected.length }"
      @click="$emit('select', '')"
    >
      <span class="stat-card__label">Total</span>
      <span class="stat-card__value">{{ stats.total ?? 0 }}</span>
      <span class="stat-card__hint">
        {{ stats.today ?? 0 }} aujourd'hui · {{ stats.this_week ?? 0 }} cette semaine
      </span>
    </button>

    <button
      class="stat-card stat-card--pending"
      :class="{ 'stat-card--active': seulementCe('pending') }"
      :title="canFinance ? `${fmtMoney(stats.pending_revenue)} en attente de validation` : ''"
      @click="$emit('select', 'pending')"
    >
      <span class="stat-card__label">En attente</span>
      <span class="stat-card__value">{{ stats.pending ?? 0 }}</span>
      <span v-if="canFinance" class="stat-card__hint">{{ fmtMoney(stats.pending_revenue) }}</span>
      <span v-else class="stat-card__hint">À valider</span>
    </button>

    <button
      class="stat-card stat-card--processing"
      :class="{ 'stat-card--active': seulementCe('processing') }"
      @click="$emit('select', 'processing')"
    >
      <span class="stat-card__label">En traitement</span>
      <span class="stat-card__value">{{ stats.processing ?? 0 }}</span>
      <span class="stat-card__hint">À préparer</span>
    </button>

    <button
      class="stat-card stat-card--shipped"
      :class="{ 'stat-card--active': seulementCe('shipped') }"
      @click="$emit('select', 'shipped')"
    >
      <span class="stat-card__label">Expédiées</span>
      <span class="stat-card__value">{{ stats.shipped ?? 0 }}</span>
      <span class="stat-card__hint">En cours de livraison</span>
    </button>

    <button
      class="stat-card stat-card--delivered"
      :class="{ 'stat-card--active': seulementCe('delivered') }"
      @click="$emit('select', 'delivered')"
    >
      <span class="stat-card__label">Livrées</span>
      <span class="stat-card__value">{{ stats.delivered ?? 0 }}</span>
      <span class="stat-card__hint">Terminées</span>
    </button>

    <!--
      Les annulées ne sont pas une carte : elles n'attendent rien de personne.
      Le filtre reste accessible dans les statuts rapides.
    -->
    <div v-if="canFinance" class="stat-card stat-card--revenue">
      <span class="stat-card__label">Chiffre d'affaires</span>
      <span class="stat-card__value">{{ fmtMoneyCompact(stats.revenue) }}</span>
      <span class="stat-card__hint">Panier moyen {{ fmtMoney(stats.avg_basket) }}</span>
    </div>
  </div>
</template>

<script setup>
/*
 * Extrait de l'écran des commandes pour que l'onglet de l'opération affiche
 * exactement les mêmes cartes, et qu'une retouche les change des deux côtés.
 * Le lot de chiffres arrive en propriété, dans la forme que rend
 * `/admin/orders/stats` — y compris restreint à une opération par le paramètre
 * `promotion`, qui ne change que le périmètre, jamais le calcul.
 */
import { fmtMoney, fmtMoneyCompact } from '@/admin/utils/money'

const props = defineProps({
  stats:      { type: Object, required: true },
  canFinance: { type: Boolean, default: false },
  /** Statuts filtrés en ce moment : une carte ne s'allume que seule. */
  selected:   { type: Array, default: () => [] },
})

defineEmits(['select'])

const seulementCe = (statut) => props.selected.length === 1 && props.selected[0] === statut
</script>

<style scoped>
.orders-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: var(--space-2);
  margin-bottom: var(--space-3);
}
.stat-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 10px 14px;
  background: #fff;
  border: 1px solid var(--cream-200);
  border-radius: var(--radius-md);
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
  position: relative;
}
.stat-card:hover {
  border-color: var(--rose-300);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(168, 50, 80, 0.08);
}
.stat-card--active {
  border-color: var(--rose-500);
  background: var(--rose-50);
  box-shadow: inset 3px 0 0 var(--rose-500);
}
.stat-card__label {
  font-size: 0.625rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gray-500);
  font-weight: 600;
}
.stat-card__value {
  font-family: var(--font-display);
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--gray-800);
  line-height: 1;
  margin-top: 2px;
}
.stat-card__hint {
  font-size: 0.6875rem;
  color: var(--gray-400);
  margin-top: 4px;
}

/* Accents par statut */
.stat-card--pending .stat-card__value    { color: var(--gold-600, #b45309); }
.stat-card--processing .stat-card__value { color: #2563eb; }
.stat-card--shipped .stat-card__value    { color: #7c3aed; }
.stat-card--delivered .stat-card__value  { color: #15803d; }
.stat-card--revenue {
  background: linear-gradient(135deg, var(--rose-500), #f06292);
  border-color: transparent;
  color: #fff;
  cursor: default;
}
.stat-card--revenue:hover {
  transform: none;
  box-shadow: none;
}
.stat-card--revenue .stat-card__label,
.stat-card--revenue .stat-card__hint  { color: rgba(255,255,255,0.85); }
.stat-card--revenue .stat-card__value { color: #fff; }
</style>
