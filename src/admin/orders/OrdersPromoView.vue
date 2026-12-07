<template>
  <div class="admin-page">

    <header class="page-header">
      <div>
        <span class="eyebrow">Boutique</span>
        <h1 class="page-header__title">Commandes</h1>
      </div>
      <span v-if="operation" :class="stateClass(operation)">{{ stateLabel(operation) }}</span>
    </header>

    <OrdersTabs actif="promo" />

    <!--
      Une commande de promo est une commande passée pendant l'opération, et le
      rattachement est enregistré sur elle à sa création — pas recalculé depuis
      les dates. Rien n'est retiré de l'autre onglet : elle y reste comptée
      comme n'importe quelle commande, sans quoi le total annoncé en haut de la
      liste cesserait d'être le total.
    -->
    <p class="orders-promo__aide">
      Les commandes rattachées à une opération commerciale, avec les chiffres de
      son stock. L'onglet <strong>Commandes</strong> continue de les compter
      toutes&nbsp;: rien n'y est mis de côté.
    </p>

    <div v-if="chargementOperations" class="card empty-state">Chargement&hellip;</div>

    <div v-else-if="erreur" class="card empty-state">{{ erreur }}</div>

    <div v-else-if="!operations.length" class="card empty-state">
      Aucune opération commerciale enregistrée. Créez-en une depuis
      <RouterLink :to="{ name: 'admin.promotions' }">Opérations commerciales</RouterLink>.
    </div>

    <template v-else>
      <!--
        Le choix de l'opération reste visible même quand il n'y en a qu'une :
        la question « de quelle promo parlent ces chiffres » doit se répondre
        sans cliquer.
      -->
      <div class="card orders-promo__barre">
        <label class="orders-promo__choix">
          <span>Opération</span>
          <select v-model="choisie" class="input">
            <option v-for="o in operations" :key="o.id" :value="o.id">
              {{ o.name }} — {{ stateLabel(o) }} ({{ periodLabel(o) }})
            </option>
          </select>
        </label>

        <span class="orders-promo__espace"></span>

        <RouterLink
          v-if="choisie"
          :to="{ name: 'admin.promo-stock', params: { id: choisie } }"
          class="btn btn-outline btn-sm"
        >
          Régler le stock engagé
        </RouterLink>
      </div>

      <!-- Les états de l'opération : les mêmes cartes que l'écran général. -->
      <OrdersStatCards
        v-if="etats"
        :stats="etats"
        :can-finance="canFinance"
        :selected="statuts"
        @select="filtrerStatut"
      />

      <p v-if="erreurStock" class="orders-promo__erreur">{{ erreurStock }}</p>

      <!-- Le stock de l'opération : engagé, vendu, reste, dispo à la commande. -->
      <PromoOrdersPanel
        v-if="choisie"
        :promotion-id="choisie"
        :totaux="totaux"
        :extraction="extraction"
        :avec-commandes="false"
      />

      <h2 class="orders-promo__sous-titre">Commandes de l'opération</h2>

      <div class="card filters-bar">
        <input
          v-model="recherche"
          type="text"
          class="input orders-promo__recherche"
          placeholder="N° de commande, nom, téléphone, e-mail…"
        />
        <span class="orders-promo__espace"></span>
        <button
          v-if="statuts.length || recherche"
          class="btn btn-ghost btn-sm"
          @click="effacerFiltres"
        >
          Tout afficher
        </button>
      </div>

      <!--
        La grille entière de l'écran des commandes, restreinte par la colonne
        de l'opération : mêmes colonnes, mêmes tris, mêmes filtres de colonne,
        même traitement rapide. La redessiner ici aurait donné deux tableaux à
        maintenir, et deux comportements à expliquer.
      -->
      <div class="card orders-promo__liste">
        <OrdersGrid
          v-if="choisie"
          :external-filters="filtresGrille"
          :can-finance="canFinance"
          @process="(order) => (aTraiter = order)"
        />
      </div>
    </template>

    <Teleport to="body">
      <OrderQuickActionModal
        v-if="aTraiter"
        :order="aTraiter"
        @close="aTraiter = null"
        @updated="apresTraitement"
      />
    </Teleport>

  </div>
</template>

<script setup>
/*
 * Les commandes vues par l'opération commerciale.
 *
 * Deuxième entrée sur le même jeu de données que la liste de travail, pas un
 * second jeu. Trois composants sont repris tels quels — les cartes d'état, la
 * grille des commandes, le panneau de stock — et le serveur ne fait que
 * restreindre son périmètre avec un paramètre `promotion`. Un écran qui aurait
 * recalculé « les commandes de la promo » à sa façon aurait fini par annoncer
 * un nombre que la grille ne confirme pas.
 */
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'
import OrdersTabs from './OrdersTabs.vue'
import OrdersStatCards from './OrdersStatCards.vue'
import OrdersGrid from './OrdersGrid.vue'
import OrderQuickActionModal from './OrderQuickActionModal.vue'
import PromoOrdersPanel from '@/admin/promotions/PromoOrdersPanel.vue'
import { isRunning, periodLabel, stateClass, stateLabel } from '@/admin/promotions/promotion.constants'
import { useAuthStore } from '@/features/auth/auth.store'

const auth = useAuthStore()
// Finance privée : masque les montants agrégés pour les agents sans finance.view
const canFinance = computed(() => auth.can('finance.view'))

const operations           = ref([])
const choisie              = ref(null)
const totaux               = ref(null)
const extraction           = ref(null)
const etats                = ref(null)
const statuts              = ref([])
const recherche            = ref('')
const aTraiter             = ref(null)
const chargementOperations = ref(false)
const erreur               = ref('')
const erreurStock          = ref('')

const operation = computed(() => operations.value.find(o => o.id === choisie.value) ?? null)

/** Ce que la grille reçoit : l'opération, et les filtres posés à l'écran. */
const filtresGrille = computed(() => ({
  promotion: choisie.value,
  status:    statuts.value,
  search:    recherche.value,
}))

/*
 * Les opérations terminées restent dans la liste : une promotion se relit
 * après coup — c'est même le moment où on compte ce qu'elle a fait. Celle qui
 * tourne est simplement proposée la première.
 */
async function chargerOperations() {
  chargementOperations.value = true
  erreur.value = ''
  try {
    // Le serveur pagine à trente en dur : au-delà, il faudra un filtre plutôt
    // qu'une page plus grande.
    const { data } = await api.get('/admin/promotions')
    operations.value = data.data ?? []
    choisie.value = (operations.value.find(isRunning) ?? operations.value[0])?.id ?? null
  } catch (e) {
    erreur.value = e.response?.data?.message ?? "Les opérations n'ont pas pu être chargées."
  } finally {
    chargementOperations.value = false
  }
}

/** Le stock de l'opération : engagé, vendu, reste, cadence. */
async function chargerStock(id) {
  totaux.value = null
  extraction.value = null
  erreurStock.value = ''
  if (!id) return
  try {
    const { data } = await api.get(`/admin/promotions/${id}/stock`)
    totaux.value     = data.totals
    extraction.value = data.extraction
  } catch (e) {
    erreurStock.value = e.response?.data?.message ?? "Les chiffres du stock n'ont pas pu être chargés."
  }
}

/**
 * Les états, pris à l'écran général avec le périmètre de l'opération.
 *
 * Pas le magasin `orderStats` : celui-là alimente le badge du menu et compte
 * la boutique entière. Deux périmètres, un seul calcul côté serveur.
 */
async function chargerEtats(id) {
  etats.value = null
  if (!id) return
  try {
    const { data } = await api.get('/admin/orders/stats', { params: { promotion: id } })
    etats.value = data
  } catch {
    // Les cartes disparaissent plutôt que d'afficher des zéros : un zéro se
    // lirait comme « aucune commande ».
    etats.value = null
  }
}

/** Un second clic sur la carte allumée retire le filtre. */
function filtrerStatut(statut) {
  const seul = statuts.value.length === 1 && statuts.value[0] === statut
  statuts.value = !statut || seul ? [] : [statut]
}

function effacerFiltres() {
  statuts.value = []
  recherche.value = ''
}

/** Une commande traitée change les compteurs : les cartes doivent suivre. */
function apresTraitement() {
  aTraiter.value = null
  chargerEtats(choisie.value)
  chargerStock(choisie.value)
}

watch(choisie, (id) => {
  effacerFiltres()
  chargerStock(id)
  chargerEtats(id)
})

onMounted(chargerOperations)
</script>

<style scoped>
.admin-page { display: flex; flex-direction: column; gap: var(--space-4); }

.orders-promo__aide {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--gray-500);
}

.orders-promo__barre,
.filters-bar {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  flex-wrap: wrap;
  padding: var(--space-3);
}
.orders-promo__choix {
  display: flex;
  gap: var(--space-2);
  align-items: center;
  font-size: 0.8125rem;
  color: var(--gray-600);
}
.orders-promo__choix .input { min-width: 280px; }
.orders-promo__espace { flex: 1; min-width: var(--space-2); }
.orders-promo__recherche { min-width: 280px; flex: 1 1 280px; }

.orders-promo__sous-titre {
  margin: var(--space-2) 0 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--gray-800);
}

.orders-promo__liste { padding: 0; }

.orders-promo__erreur {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: #fee2e2;
  color: #b91c1c;
  font-size: 0.8125rem;
}
</style>
