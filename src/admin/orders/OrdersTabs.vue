<template>
  <!--
    Deux entrées sur les mêmes commandes : la liste de travail, et la lecture
    par opération commerciale. Des liens plutôt que des boutons — l'onglet
    survit au rafraîchissement, et la gérante peut garder la vue promo ouverte
    dans un second onglet du navigateur pendant qu'elle travaille la liste.
  -->
  <nav class="orders-tabs" role="tablist" aria-label="Vue des commandes">
    <RouterLink
      :to="{ name: 'admin.orders' }"
      class="orders-tabs__tab"
      :class="{ 'orders-tabs__tab--active': actif === 'commandes' }"
      role="tab"
      :aria-selected="actif === 'commandes'"
    >
      Commandes
    </RouterLink>

    <RouterLink
      v-if="voitLesPromos"
      :to="{ name: 'admin.orders-promo' }"
      class="orders-tabs__tab"
      :class="{ 'orders-tabs__tab--active': actif === 'promo' }"
      role="tab"
      :aria-selected="actif === 'promo'"
    >
      Commandes promo
    </RouterLink>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/features/auth/auth.store'

defineProps({
  /** 'commandes' ou 'promo' : l'onglet de l'écran qui affiche la barre. */
  actif: { type: String, required: true },
})

const auth = useAuthStore()

/*
 * Sans le droit de voir les opérations, l'onglet n'apparaît pas : son contenu
 * est refusé par le serveur, et un onglet qui mène à une erreur se lit comme
 * une panne.
 */
const voitLesPromos = computed(() => auth.can('promotions.view'))
</script>

<style scoped>
.orders-tabs {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
  border-bottom: 1px solid var(--cream-200);
  padding-bottom: var(--space-2);
}
.orders-tabs__tab {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: 8px 14px;
  border: 1.5px solid var(--cream-300);
  border-radius: var(--radius-full);
  background: #fff;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--gray-600);
  text-decoration: none;
  cursor: pointer;
  transition: all var(--transition-fast);
}
.orders-tabs__tab:hover { border-color: var(--rose-300); color: var(--rose-600); }
.orders-tabs__tab--active {
  border-color: var(--rose-500);
  background: var(--rose-50);
  color: var(--rose-600);
  font-weight: 600;
}
</style>
