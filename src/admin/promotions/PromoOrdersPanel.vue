<template>
  <div class="promo-panneau">

    <!-- Vue d'ensemble : les chiffres de l'opération, d'un coup d'œil. -->
    <div v-if="totaux" class="promo-panneau__stats">
      <div class="stat">
        <span class="stat__label">Engagé</span>
        <strong class="stat__value">{{ totaux.allocated }}</strong>
        <span class="stat__hint">{{ totaux.engaged_rows }} / {{ totaux.products }} article(s)</span>
      </div>
      <div class="stat">
        <span class="stat__label">Vendu</span>
        <strong class="stat__value">{{ totaux.sold }}</strong>
        <span class="stat__hint">réservé + livré</span>
      </div>
      <div class="stat">
        <span class="stat__label">Réservé</span>
        <strong class="stat__value">{{ totaux.reserved }}</strong>
        <span class="stat__hint">commandé, pas encore livré</span>
      </div>
      <div class="stat">
        <span class="stat__label">Livré</span>
        <strong class="stat__value">{{ totaux.delivered }}</strong>
        <span class="stat__hint">arrivé chez la cliente</span>
      </div>
      <div class="stat stat--accent">
        <span class="stat__label">Reste à vendre</span>
        <strong class="stat__value">{{ totaux.remaining }}</strong>
        <span class="stat__hint">sur les articles engagés</span>
      </div>
      <div class="stat">
        <span class="stat__label">Stock total</span>
        <strong class="stat__value">{{ totaux.stock }}</strong>
        <span class="stat__hint">
          <template v-if="totaux.stock_at_start">
            {{ totaux.stock_at_start }} au départ
          </template>
          <template v-else>en réserve, comptoir compris</template>
        </span>
      </div>
      <!--
        Ce que la boutique peut réellement vendre en ligne maintenant : le plus
        petit de l'engagement restant et du stock. Affiché à côté du stock
        total parce que l'écart entre les deux est justement la question — un
        engagement de 300 sur douze pots en réserve vend douze.
      -->
      <div class="stat">
        <span class="stat__label">Dispo à la commande</span>
        <strong class="stat__value">{{ totaux.sellable }}</strong>
        <span class="stat__hint">engagement borné au stock</span>
      </div>
      <!--
        Les commandes que l'opération porte — pas le compteur qui déclenche les
        extractions, qui compte tout ce qui attend d'être expédié. Les deux
        sont égaux tant qu'une seule opération tourne ; la carte cadence
        ci-dessous affiche l'autre, sous son propre libellé.
      -->
      <div class="stat">
        <span class="stat__label">Commandes</span>
        <strong class="stat__value">{{ extraction?.promo_orders_count ?? '—' }}</strong>
        <span class="stat__hint">rattachées à l'opération</span>
      </div>
    </div>

    <!-- Cadence d'extraction : où en est le compteur de commandes. -->
    <div v-if="extraction" class="card promo-panneau__cadence">
      <div>
        <template v-if="extraction.every_orders">
          <strong>Extraction toutes les {{ extraction.every_orders }} commandes.</strong>
          {{ extraction.orders_count }} commande(s) reçues depuis l'ouverture,
          toutes opérations confondues —
          <template v-if="extraction.remaining_before_next === 0">
            le palier de {{ extraction.next_tier }} vient d'être atteint.
          </template>
          <template v-else>
            encore {{ extraction.remaining_before_next }} avant le palier de
            {{ extraction.next_tier }}.
          </template>
          <span v-if="extraction.last_tier" class="text-muted">
            Dernier palier extrait : {{ extraction.last_tier }}.
          </span>
        </template>
        <template v-else>
          <strong>Aucune extraction au compteur.</strong>
          {{ extraction.orders_count }} commande(s) reçues depuis l'ouverture. L'envoi
          automatique de 21 h garde la main — réglez un nombre de commandes dans
          l'opération pour qu'il laisse la place au compteur.
        </template>
      </div>

      <button class="btn btn-outline btn-sm" :disabled="envoi" @click="envoyerTableau">
        {{ envoi ? 'Envoi…' : 'Recevoir le tableau par courriel' }}
      </button>
    </div>

    <p v-if="messageEnvoi" class="promo-panneau__avis">{{ messageEnvoi }}</p>

    <!--
      Les commandes de la période de l'opération. Le même ensemble que le
      compteur ci-dessus — toutes les commandes reçues, annulées exclues — et
      non les seules qui portent un article de l'opération : c'est ce que
      l'extraction sortira. La colonne « dont promo » dit, commande par
      commande, ce qui vient de l'opération.
    -->
    <section v-if="avecCommandes && !commandesInterdites" class="promo-panneau__commandes">
      <div class="promo-panneau__commandes-tete">
        <h2 class="promo-panneau__sous-titre">
          Commandes de l'opération
          <span v-if="commandesMeta" class="text-muted">({{ commandesMeta.total }})</span>
        </h2>
        <div v-if="commandesMeta && commandesMeta.last_page > 1" class="promo-panneau__pages">
          <button class="btn btn-xs btn-outline" :disabled="page <= 1 || chargementCommandes" @click="allerPage(page - 1)">
            &larr;
          </button>
          <span class="text-muted">page {{ commandesMeta.current_page }} / {{ commandesMeta.last_page }}</span>
          <button
            class="btn btn-xs btn-outline"
            :disabled="page >= commandesMeta.last_page || chargementCommandes"
            @click="allerPage(page + 1)"
          >
            &rarr;
          </button>
        </div>
      </div>

      <div class="card table-scroll">
        <div v-if="chargementCommandes" class="empty-state">Chargement&hellip;</div>
        <div v-else-if="erreurCommandes" class="empty-state">{{ erreurCommandes }}</div>
        <div v-else-if="!commandes.length" class="empty-state">
          Aucune commande depuis l'ouverture de l'opération.
        </div>

        <table v-else class="admin-table">
          <thead>
            <tr>
              <th>Commande</th>
              <th>Reçue le</th>
              <th>Cliente</th>
              <th>État</th>
              <th class="text-right" title="Articles de l'opération pris par cette commande">Dont promo</th>
              <th class="text-right" title="Tous articles confondus">Articles</th>
              <th v-if="montantsVisibles" class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in commandes" :key="c.id">
              <td>
                <RouterLink :to="{ name: 'admin.order', params: { id: c.id } }" class="promo-panneau__lien">
                  {{ c.number }}
                </RouterLink>
              </td>
              <td class="text-muted">{{ dateCourte(c.created_at) }}</td>
              <td>{{ c.customer }}</td>
              <td>{{ c.status_label || c.status }}</td>
              <td class="text-right">
                <strong v-if="c.promo_quantity" :title="detailPromo(c)">{{ c.promo_quantity }}</strong>
                <span v-else class="text-muted" title="Commande de la période, sans article de l'opération">&mdash;</span>
              </td>
              <td class="text-right text-muted">{{ c.items_quantity }}</td>
              <td v-if="montantsVisibles" class="text-right">{{ montant(c.total) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

  </div>
</template>

<script setup>
/*
 * Le bandeau de chiffres et la liste des commandes d'une opération.
 *
 * Partagé par l'écran « Tableau de bord de l'opération » et par l'onglet
 * « Commandes promo » de l'écran des commandes : deux endroits qui répondent à
 * la même question, et qui doivent y répondre le même chiffre. Dupliquer le
 * bandeau aurait suffi à les faire diverger à la première retouche — ce
 * chantier a déjà connu ça entre l'affichage d'une fiche et la validation de
 * la commande.
 *
 * Les totaux arrivent en propriété : ils viennent de l'appel `/stock` que le
 * parent fait déjà (l'écran de l'opération en tire aussi son tableau de
 * saisie). La liste des commandes, elle, est chargée ici — c'est elle qui se
 * pagine.
 */
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'

const props = defineProps({
  promotionId: { type: [Number, String], required: true },
  totaux:      { type: Object, default: null },
  extraction:  { type: Object, default: null },
  /*
   * La liste légère des commandes. Coupée sur l'onglet « Commandes promo »,
   * qui affiche la grille complète juste en dessous : deux listes du même
   * ensemble sur un écran, c'est une de trop, et la gérante se demanderait
   * laquelle dit vrai.
   */
  avecCommandes: { type: Boolean, default: true },
})

const totaux     = computed(() => props.totaux)
const extraction = computed(() => props.extraction)

const envoi        = ref(false)
const messageEnvoi = ref('')

/*
 * Les commandes de l'opération, paginées : une opération de trois jours peut
 * en porter des milliers, et l'écran n'a pas à les charger pour afficher les
 * vingt-cinq dernières.
 */
const commandes           = ref([])
const commandesMeta       = ref(null)
const page                = ref(1)
const chargementCommandes = ref(false)
const erreurCommandes     = ref('')
// Un agent sans `orders.view` ne voit pas la liste : le bloc disparaît au lieu
// d'afficher une erreur sur un écran qui lui est par ailleurs autorisé.
const commandesInterdites = ref(false)

const montantsVisibles = computed(() => commandesMeta.value?.amounts_hidden === false)

const dateCourte = (iso) => iso
  ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
  : '-'

const montant = (valeur) => valeur === null || valeur === undefined
  ? '-'
  : new Intl.NumberFormat('fr-FR').format(Math.round(Number(valeur))) + ' F'

/** Détail au survol : quel article de l'opération, en quelle quantité. */
const detailPromo = (c) => (c.promo_items ?? [])
  .map(i => i.name + ' x ' + i.quantity)
  .join(', ')

async function chargerCommandes() {
  if (!props.avecCommandes || commandesInterdites.value || !props.promotionId) return
  chargementCommandes.value = true
  erreurCommandes.value = ''
  try {
    const { data } = await api.get(`/admin/promotions/${props.promotionId}/orders`, {
      params: { page: page.value, per_page: 25 },
    })
    commandes.value     = data.data
    commandesMeta.value = data.meta
  } catch (e) {
    if (e.response?.status === 403) {
      commandesInterdites.value = true
      return
    }
    erreurCommandes.value = e.response?.data?.message ?? "Les commandes n'ont pas pu être chargées."
  } finally {
    chargementCommandes.value = false
  }
}

function allerPage(n) {
  page.value = n
  chargerCommandes()
}

/*
 * Le tableau part aux adresses réglées en administration, pas à celle qui
 * clique : c'est un envoi vers des tiers, et le serveur le refuse à qui n'a pas
 * le droit de modifier les opérations.
 */
async function envoyerTableau() {
  envoi.value = true
  messageEnvoi.value = ''
  try {
    const { data } = await api.post(`/admin/promotions/${props.promotionId}/stock/mail`)
    messageEnvoi.value = data.message ?? 'Tableau envoyé.'
  } catch (e) {
    messageEnvoi.value = e.response?.data?.message ?? "L'envoi a échoué."
  } finally {
    envoi.value = false
  }
}

/*
 * Changer d'opération repart de la première page : garder la page courante
 * afficherait « page 4 / 1 » sur une opération qui n'en a qu'une.
 */
watch(() => props.promotionId, (id) => {
  if (!id) return
  page.value = 1
  commandes.value = []
  commandesMeta.value = null
  chargerCommandes()
}, { immediate: true })

defineExpose({ rechargerCommandes: chargerCommandes })
</script>

<style scoped>
.promo-panneau { display: flex; flex-direction: column; gap: var(--space-4); }

/* Vue d'ensemble */
.promo-panneau__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: var(--space-3);
}
.stat {
  padding: var(--space-3);
  background: #fff;
  border: 1px solid var(--gray-200);
  border-radius: var(--radius-md);
}
.stat--accent { border-color: var(--rose-300, #f3cfdd); background: var(--rose-50); }
.stat__label {
  display: block;
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--gray-500);
}
.stat__value {
  display: block;
  margin: 2px 0;
  font-size: 1.375rem;
  line-height: 1.2;
}
.stat--accent .stat__value { color: var(--rose-600); }
.stat__hint { display: block; font-size: 0.6875rem; color: var(--gray-400); }

/* Cadence */
.promo-panneau__cadence {
  display: flex;
  gap: var(--space-3);
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  padding: var(--space-3);
  font-size: 0.8125rem;
  line-height: 1.6;
}

.promo-panneau__sous-titre {
  margin: var(--space-2) 0 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--gray-800);
}

.promo-panneau__commandes {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.promo-panneau__commandes-tete {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}
.promo-panneau__pages {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8125rem;
}
.promo-panneau__lien {
  color: var(--rose-600);
  text-decoration: none;
  font-weight: 500;
}
.promo-panneau__lien:hover { text-decoration: underline; }

.promo-panneau__avis {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--gray-600);
}

.table-scroll { overflow-x: auto; }
.text-right { text-align: right; }
.text-muted { color: var(--gray-500); }
</style>
