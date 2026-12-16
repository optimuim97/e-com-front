<template>
  <div class="promo-stock">

    <div class="page-header">
      <div>
        <RouterLink :to="{ name: 'admin.promotions' }" class="promo-stock__retour">
          ← Opérations commerciales
        </RouterLink>
        <h1 class="page-header__title">
          Tableau de bord de l'opération<span v-if="operation"> — {{ operation.name }}</span>
        </h1>
        <p class="page-header__sub">
          Ce que la boutique vend <strong>en ligne</strong> pendant cette
          opération, ce qu'elle en a tiré, et ce que chaque extraction a
          emporté.
        </p>
      </div>
    </div>

    <!--
      Trois questions, trois onglets. Tout empiler sur une page donnait un écran
      de plusieurs mètres où la saisie des engagements — la seule chose à
      décider ici — finissait sous les chiffres qu'on ne consulte qu'après coup.
      L'onglet vit dans l'adresse : il survit au rafraîchissement, et la gérante
      peut garder les statistiques ouvertes dans un second onglet du navigateur
      pendant qu'elle travaille le stock.
    -->
    <nav class="promo-stock__onglets" role="tablist" aria-label="Vue de l'opération">
      <button
        v-for="o in ONGLETS"
        :key="o.cle"
        class="promo-stock__onglet"
        :class="{ 'promo-stock__onglet--actif': onglet === o.cle }"
        role="tab"
        :aria-selected="onglet === o.cle"
        @click="allerA(o.cle)"
      >
        {{ o.nom }}
      </button>
    </nav>

    <!-- ── Pilotage : les chiffres du jour et la saisie des engagements ── -->
    <template v-if="onglet === 'pilotage'">

    <!--
      Le bandeau de chiffres et la liste des commandes vivent dans un
      composant partagé avec l'onglet « Commandes promo » de l'écran des
      commandes : deux endroits qui doivent annoncer le même chiffre.
    -->
    <PromoOrdersPanel
      :promotion-id="route.params.id"
      :totaux="totaux"
      :extraction="extraction"
    />

    <!-- Saisie -->
    <h2 class="promo-stock__sous-titre">Stock engagé</h2>
    <div class="filters-bar">
      <button
        class="btn btn-ghost btn-sm"
        :disabled="chargement || enregistrement"
        @click="engagerToutLeStock"
      >
        Engager tout le stock
      </button>

      <span class="promo-stock__espace"></span>

      <button
        class="btn btn-primary btn-sm"
        :disabled="!modifie || enregistrement"
        @click="enregistrer"
      >
        {{ enregistrement ? 'Enregistrement…' : (modifie ? `Enregistrer (${nbModifiees})` : 'Enregistré') }}
      </button>
    </div>

    <div class="card table-scroll">
      <div v-if="chargement" class="empty-state">Chargement…</div>
      <div v-else-if="erreur" class="empty-state">{{ erreur }}</div>
      <div v-else-if="!lignes.length" class="empty-state">
        Aucun article dans cette opération. Rattachez-en depuis la fiche de
        l'opération.
      </div>

      <table v-else class="admin-table promo-stock__table">
        <thead>
          <tr>
            <th>Article</th>
            <th class="text-right" title="Stock physique relevé à la saisie de l'engagement">Au départ</th>
            <th class="text-right" title="Stock physique en boutique, maintenant">En stock</th>
            <th class="text-right promo-stock__col-saisie">Engagé en ligne</th>
            <th class="text-right" title="Commandé, pas encore livré">Réservé</th>
            <th class="text-right" title="Arrivé chez la cliente">Livré</th>
            <th class="text-right" title="Engagement moins vendu">Reste</th>
            <th class="text-right promo-stock__col-delai" title="Délai annoncé à la cliente pendant l'opération">Délai</th>
            <th class="promo-stock__col-note">Anomalie constatée</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in lignes" :key="l.product_id" :class="{ 'promo-stock__ligne--modifiee': estModifiee(l) }">
            <td>
              <div class="font-medium">{{ l.name }}</div>
              <div v-if="l.sku" class="text-muted text-sm">{{ l.sku }}</div>
            </td>

            <td class="text-right text-muted">{{ l.stock_at_start ?? '—' }}</td>

            <td class="text-right">
              <span :class="{ 'promo-stock__bas': l.low_stock }">{{ l.stock }}</span>
            </td>

            <!-- La seule colonne qui soit une décision. -->
            <td class="text-right">
              <input
                v-model="saisie[l.product_id].quantity"
                type="number"
                min="0"
                class="input input--mini"
                placeholder="—"
                @keydown.enter.prevent="enregistrer"
              />
            </td>

            <td class="text-right">{{ l.reserved || '—' }}</td>
            <td class="text-right">{{ l.delivered || '—' }}</td>

            <td class="text-right">
              <template v-if="reste(l) === null"><span class="text-muted">sans plafond</span></template>
              <strong v-else :class="{ 'promo-stock__epuise': reste(l) === 0 }">{{ reste(l) }}</strong>
            </td>

            <td class="text-right">
              <input
                v-model="saisie[l.product_id].lead_time_days"
                type="number"
                min="0"
                max="365"
                class="input input--mini"
                placeholder="—"
                title="Jours annoncés à la cliente. Vide = le délai habituel."
              />
            </td>

            <td>
              <input
                v-model="saisie[l.product_id].note"
                type="text"
                class="input input--sm"
                maxlength="255"
                placeholder="Casse, écart, retour douteux…"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="promo-stock__avis">
      Videz la case « Engagé » pour retirer le plafond de l'article — il repasse
      au régime ordinaire, avec son délai et sa note. Mettez <strong>zéro</strong>
      pour le retirer de la vente en ligne : les deux ne veulent pas dire la même
      chose. « Au départ » est un constat daté, il ne bouge plus après la
      première saisie.
    </p>

    <p v-if="messageErreur" class="promo-stock__erreur">{{ messageErreur }}</p>

    </template>

    <!--
      Les deux autres onglets sont montés à la première ouverture puis gardés
      en vie : un `v-if` seul les aurait démontés à chaque aller-retour, et
      chaque retour aurait relancé les requêtes et perdu la tranche dépliée.
    -->
    <PromoStatsPanel
      v-if="vus.has('statistiques')"
      v-show="onglet === 'statistiques'"
      :promotion-id="route.params.id"
    />

    <PromoExtractionsPanel
      v-if="vus.has('extractions')"
      v-show="onglet === 'extractions'"
      :promotion-id="route.params.id"
    />

  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import api from '@/api'
import PromoOrdersPanel from './PromoOrdersPanel.vue'
import PromoStatsPanel from './PromoStatsPanel.vue'
import PromoExtractionsPanel from './PromoExtractionsPanel.vue'
import { useAuthStore } from '@/features/auth/auth.store'

/*
 * Une seule colonne se saisit : la quantité engagée. Le vendu, le réservé et
 * le livré sont calculés par le serveur depuis les lignes de commande — garder
 * un compteur ici le ferait diverger du réel dès la première annulation, et
 * c'est l'écran qui mentirait sans que rien ne le signale.
 *
 * Le délai et la note vivent sur la même ligne que l'engagement : ils
 * décrivent la même décision, et les séparer en deux écrans aurait obligé la
 * gérante à saisir deux fois pour un seul article.
 */
const route  = useRoute()
const router = useRouter()

const auth = useAuthStore()

/*
 * L'onglet des extractions demande l'habilitation des commandes : une tranche
 * est une liste de commandes, et le serveur la refuse à qui ne les voit pas.
 * Il disparaît plutôt que de mener à un refus — un onglet qui tombe en erreur
 * se lit comme une panne.
 */
const ONGLETS = computed(() => [
  { cle: 'pilotage',      nom: 'Pilotage' },
  { cle: 'statistiques',  nom: 'Statistiques' },
  ...(auth.can('orders.view') ? [{ cle: 'extractions', nom: 'Extractions' }] : []),
])

/*
 * L'onglet est lu dans l'adresse, pas gardé en mémoire : un lien envoyé à la
 * gérante doit ouvrir l'écran sur l'onglet qu'on lui montre. Une valeur
 * inconnue retombe sur le pilotage plutôt que d'afficher une page vide.
 */
const onglet = computed(() => {
  const demande = String(route.query.onglet ?? '')

  return ONGLETS.value.some(o => o.cle === demande) ? demande : 'pilotage'
})

/*
 * Onglets déjà ouverts une fois, pour les garder montés ensuite. Alimenté par
 * l'adresse et non par le clic : le bouton « Précédent » du navigateur change
 * l'onglet sans passer par `allerA`, et l'onglet retrouvé serait resté vide.
 */
const vus = ref(new Set())
watch(onglet, (cle) => { vus.value = new Set(vus.value).add(cle) }, { immediate: true })

function allerA(cle) {
  // `replace` et non `push` : l'onglet n'est pas une étape de navigation, et
  // trois allers-retours ne doivent pas obliger à cliquer trois fois sur
  // « Précédent » pour sortir de l'écran.
  router.replace({ query: { ...route.query, onglet: cle } })
}

const operation      = ref(null)
const lignes         = ref([])
const totaux         = ref(null)
const extraction     = ref(null)
const saisie         = reactive({})
const original       = reactive({})
const chargement     = ref(false)
const enregistrement = ref(false)
const erreur         = ref('')
const messageErreur  = ref('')

/** Ce que porte une ligne, sous la forme attendue par les champs. */
function valeursDe(l) {
  return {
    quantity:       l.allocated ?? '',
    lead_time_days: l.lead_time_days ?? '',
    note:           l.note ?? '',
  }
}

function estModifiee(l) {
  const a = saisie[l.product_id]
  const b = original[l.product_id]
  if (!a || !b) return false
  return String(a.quantity ?? '')       !== String(b.quantity ?? '')
      || String(a.lead_time_days ?? '') !== String(b.lead_time_days ?? '')
      || String(a.note ?? '')           !== String(b.note ?? '')
}

const modifiees   = computed(() => lignes.value.filter(estModifiee))
const nbModifiees = computed(() => modifiees.value.length)
const modifie     = computed(() => nbModifiees.value > 0)

/**
 * Reste calculé à la volée : la saisie doit répondre sans aller-retour.
 *
 * Borné au stock comme le fait le serveur : annoncer « reste 288 » sur un
 * article dont il reste douze en réserve ferait croire à une marchandise qui
 * n'existe pas.
 */
function reste(l) {
  const brut = saisie[l.product_id]?.quantity
  if (brut === '' || brut === null || brut === undefined) return null
  return Math.max(0, Number(brut) - l.sold)
}

function appliquer(data) {
  operation.value  = data.promotion
  lignes.value     = data.rows
  totaux.value     = data.totals
  extraction.value = data.extraction

  for (const cle of Object.keys(saisie)) delete saisie[cle]
  for (const cle of Object.keys(original)) delete original[cle]

  for (const l of data.rows) {
    const valeur = valeursDe(l)
    saisie[l.product_id]   = { ...valeur }
    original[l.product_id] = { ...valeur }
  }
}

async function charger() {
  chargement.value = true
  erreur.value = ''
  try {
    const { data } = await api.get(`/admin/promotions/${route.params.id}/stock`)
    appliquer(data)
  } catch (e) {
    erreur.value = e.response?.data?.message ?? "Le tableau n'a pas pu être chargé."
  } finally {
    chargement.value = false
  }
}

/*
 * Le geste courant : « je mets tout en vitrine ». Rempli ici plutôt qu'envoyé
 * vide au serveur, pour que la gérante voie les nombres avant d'enregistrer —
 * elle en retire ensuite ce qu'elle veut garder au comptoir.
 */
function engagerToutLeStock() {
  for (const l of lignes.value) {
    saisie[l.product_id].quantity = l.stock
  }
}

async function enregistrer() {
  if (!modifie.value || enregistrement.value) return
  enregistrement.value = true
  messageErreur.value  = ''

  try {
    // Seules les lignes touchées partent : envoyer tout le tableau écraserait
    // des décisions prises entre-temps depuis un autre poste.
    const { data } = await api.post(`/admin/promotions/${route.params.id}/stock`, {
      rows: modifiees.value.map(l => {
        const s = saisie[l.product_id]
        return {
          product_id: l.product_id,
          // Case vide = on retire l'engagement. Le serveur distingue cela de
          // zéro, qui interdit la vente en ligne.
          quantity:       s.quantity === '' ? null : Number(s.quantity),
          lead_time_days: s.lead_time_days === '' ? null : Number(s.lead_time_days),
          note:           s.note || null,
        }
      }),
    })

    appliquer(data)
  } catch (e) {
    const d = e.response?.data ?? {}
    messageErreur.value = d.message
      || Object.values(d.errors ?? {}).flat()[0]
      || "L'enregistrement a échoué."
  } finally {
    enregistrement.value = false
  }
}

onMounted(() => charger())
</script>

<style scoped>
.promo-stock { display: flex; flex-direction: column; gap: var(--space-4); }

.promo-stock__retour {
  display: inline-block;
  margin-bottom: 6px;
  font-size: 0.8125rem;
  color: var(--gray-500);
  text-decoration: none;
}
.promo-stock__retour:hover { color: var(--rose-600); }

.promo-stock__onglets {
  display: flex;
  gap: var(--space-2);
  flex-wrap: wrap;
  border-bottom: 1px solid var(--cream-200, #f3ece6);
  padding-bottom: var(--space-2);
}
.promo-stock__onglet {
  padding: 8px 14px;
  border: 1.5px solid var(--cream-300, #ecdfd4);
  border-radius: var(--radius-full);
  background: #fff;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--gray-600);
  cursor: pointer;
  transition: all var(--transition-fast);
}
.promo-stock__onglet:hover { border-color: var(--rose-300, #f3cfdd); color: var(--rose-600); }
.promo-stock__onglet--actif {
  border-color: var(--rose-500);
  background: var(--rose-50);
  color: var(--rose-600);
  font-weight: 600;
}

.promo-stock__sous-titre {
  margin: var(--space-2) 0 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--gray-800);
}

.filters-bar {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  flex-wrap: wrap;
}
.promo-stock__espace { flex: 1; min-width: var(--space-2); }

.text-right { text-align: right; }

.promo-stock__col-saisie { min-width: 110px; }
.promo-stock__col-delai  { min-width: 90px; }
.promo-stock__col-note   { min-width: 200px; }

.promo-stock__table td { vertical-align: middle; }

.promo-stock__ligne--modifiee > td {
  background: var(--rose-50);
  box-shadow: inset 3px 0 0 var(--rose-500);
}

.promo-stock__bas    { color: #a3221b; font-weight: 600; }
.promo-stock__epuise { color: #a3221b; }

.promo-stock__avis {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--gray-500);
}

.promo-stock__erreur {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: #fee2e2;
  color: #b91c1c;
  font-size: 0.8125rem;
}
</style>
