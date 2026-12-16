<template>
  <div class="px">

    <div v-if="loading" class="empty-state">Chargement des extractions&hellip;</div>
    <div v-else-if="error" class="empty-state">{{ error }}</div>

    <template v-else>

      <!-- Ce que l'onglet dit avant qu'on ouvre quoi que ce soit. -->
      <div class="px__resume">
        <div class="stat stat--accent">
          <span class="stat__label">Tranches extraites</span>
          <strong class="stat__value">{{ meta.batches }}</strong>
          <span class="stat__hint">
            <template v-if="meta.every_orders">toutes les {{ meta.every_orders }} commandes</template>
            <template v-else>au passage de 21 h</template>
          </span>
        </div>
        <div class="stat">
          <span class="stat__label">Commandes extraites</span>
          <strong class="stat__value">{{ nombre(totalExtrait) }}</strong>
          <span class="stat__hint">toutes tranches confondues</span>
        </div>
        <div class="stat">
          <span class="stat__label">Pas encore extraites</span>
          <strong class="stat__value" :class="{ 'px__alerte': meta.not_exported > 0 }">
            {{ nombre(meta.not_exported) }}
          </strong>
          <span class="stat__hint">attendent le prochain passage</span>
        </div>
      </div>

      <div v-if="!tranches.length" class="empty-state">
        Aucune extraction depuis l'ouverture de l'opération. Les commandes
        reçues partiront au prochain passage.
      </div>

      <!--
        Une tranche ouverte à la fois. Les déplier toutes ferait de l'onglet un
        mur de plusieurs centaines de lignes, alors que la question posée porte
        sur une tranche précise — « qu'est-ce qui est parti dans la première ».
      -->
      <ul v-else class="px__liste">
        <li
          v-for="t in tranches"
          :key="t.key"
          class="card px__tranche"
          :class="{ 'px__tranche--ouverte': ouverte === t.key }"
        >
          <button class="px__tete" :aria-expanded="ouverte === t.key" @click="basculer(t)">
            <span class="px__rang">{{ rangCourt(t.rank) }}</span>

            <span class="px__tete-principal">
              <strong class="px__tete-titre">
                {{ nombre(t.orders_count) }} commande(s)
                <span v-if="t.promo_orders_count !== t.orders_count" class="text-muted">
                  dont {{ nombre(t.promo_orders_count) }} de l'opération
                </span>
              </strong>
              <span class="px__tete-meta">
                {{ dateLongue(t.at) }}
                <template v-if="t.tier"> · palier {{ nombre(t.tier) }}</template>
                · {{ nombre(t.counter_at) }} reçues à cet instant
              </span>
            </span>

            <span class="px__tete-chiffres">
              <span class="px__puce" :title="`${t.units} article(s) dans la tranche`">
                {{ nombre(t.units) }} art.
              </span>
              <span v-if="t.amount !== null" class="px__puce">{{ montant(t.amount) }}</span>
              <span
                v-for="d in t.destinations"
                :key="d.key"
                class="px__puce px__puce--zone"
              >{{ zone(d.key) }} {{ d.orders }}</span>
            </span>

            <span class="px__chevron" aria-hidden="true">{{ ouverte === t.key ? '▾' : '▸' }}</span>
          </button>

          <div v-if="ouverte === t.key" class="px__corps">

            <!--
              Les tournées de la tranche : le lien qui manquait entre
              l'extraction du soir et la sortie du lendemain.
            -->
            <section class="px__section">
              <h4 class="px__sous-titre">
                {{ t.rounds.length > 1 ? 'Les tournées faites' : 'La tournée faite' }} dans cette tranche
              </h4>

              <div v-if="!t.rounds.length" class="px__vide">
                Aucune tournée ouverte sur cette tranche. L'extraction a marqué
                les commandes ; la sortie n'a pas encore été préparée.
              </div>

              <table v-else class="admin-table">
                <thead>
                  <tr>
                    <th>Tournée</th>
                    <th>État</th>
                    <th>Livreur</th>
                    <th class="text-right">Commandes</th>
                    <th class="text-right">Livrées</th>
                    <th class="text-right">Échecs</th>
                    <th v-if="montantsVisibles" class="text-right" title="Figé au départ">Attendu</th>
                    <th v-if="montantsVisibles" class="text-right">Encaissé</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="r in t.rounds" :key="r.id">
                    <td>
                      <RouterLink :to="{ name: 'admin.rounds' }" class="px__lien">{{ r.code }}</RouterLink>
                      <div v-if="r.label" class="text-muted text-sm">{{ r.label }}</div>
                    </td>
                    <td><span class="px__etat" :class="`px__etat--${r.status}`">{{ etatTournee(r.status) }}</span></td>
                    <td>{{ r.courier || '—' }}</td>
                    <td class="text-right">{{ r.orders }}</td>
                    <td class="text-right">{{ r.delivered || '—' }}</td>
                    <td class="text-right">
                      <strong v-if="r.failed" class="px__alerte">{{ r.failed }}</strong>
                      <span v-else class="text-muted">—</span>
                    </td>
                    <td v-if="montantsVisibles" class="text-right">{{ montant(r.expected) }}</td>
                    <td v-if="montantsVisibles" class="text-right">{{ montant(r.collected) }}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            <!-- Les commandes de la tranche. -->
            <section class="px__section">
              <div class="px__section-tete">
                <h4 class="px__sous-titre">
                  Les commandes de la tranche
                  <span v-if="commandesMeta" class="text-muted">({{ commandesMeta.total }})</span>
                </h4>
                <div v-if="commandesMeta && commandesMeta.last_page > 1" class="px__pages">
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

              <div v-if="chargementCommandes" class="px__vide">Chargement&hellip;</div>
              <div v-else-if="erreurCommandes" class="px__vide">{{ erreurCommandes }}</div>
              <div v-else-if="commandesInterdites" class="px__vide">
                La liste des commandes demande l'habilitation « commandes ».
              </div>

              <table v-else class="admin-table">
                <thead>
                  <tr>
                    <th>Commande</th>
                    <th>Cliente</th>
                    <th>Destination</th>
                    <th>État</th>
                    <th class="text-right">Articles</th>
                    <th>Tournée</th>
                    <th v-if="montantsVisibles" class="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="c in commandes" :key="c.id">
                    <td>
                      <RouterLink :to="{ name: 'admin.order', params: { id: c.id } }" class="px__lien">
                        {{ c.number }}
                      </RouterLink>
                      <!--
                        Une extraction sort tout ce qui attend, opération ou pas.
                        La marque évite de compter pour l'opération une commande
                        qui n'a fait que voyager dans le même lot.
                      -->
                      <span v-if="c.promo" class="px__marque" title="Rattachée à l'opération">promo</span>
                    </td>
                    <td>
                      {{ c.customer }}
                      <div v-if="c.city" class="text-muted text-sm">{{ c.city }}</div>
                    </td>
                    <td>{{ zone(c.destination) }}</td>
                    <td>{{ c.status_label || c.status }}</td>
                    <td class="text-right">{{ c.units }}</td>
                    <td>
                      <template v-if="c.rounds.length">
                        <span v-for="r in c.rounds" :key="r.code" class="px__puce px__puce--petite" :title="etatLigne(r)">
                          {{ r.code }}
                        </span>
                      </template>
                      <span v-else class="text-muted">—</span>
                    </td>
                    <td v-if="montantsVisibles" class="text-right">{{ montant(c.total) }}</td>
                  </tr>
                  <tr v-if="!commandes.length">
                    <td colspan="7" class="text-muted">Aucune commande dans cette tranche.</td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>
        </li>
      </ul>

      <p class="px__note">
        Une tranche est reconstituée depuis les commandes elles-mêmes : une
        extraction marque tout son lot du même instant. Le palier affiché est lu
        sur le compteur de commandes à cet instant-là — il n'est pas déduit du
        rang, pour qu'une extraction lancée à la main reste lisible.
      </p>

    </template>
  </div>
</template>

<script setup>
/*
 * The extraction batches of one operation, and what each carried away.
 *
 * One batch open at a time, and its orders fetched only then: a three-hundred
 * order batch is three hundred rows, and the question being asked is about one
 * batch — "what went out in the first one" — not about all of them at once.
 */
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import api from '@/api'

const props = defineProps({
  promotionId: { type: [Number, String], required: true },
})

const tranches = ref([])
const meta     = ref({ batches: 0, not_exported: 0, every_orders: null, amounts_hidden: true })
const loading  = ref(false)
const error    = ref('')

const ouverte             = ref(null)
const commandes           = ref([])
const commandesMeta       = ref(null)
const page                = ref(1)
const chargementCommandes = ref(false)
const erreurCommandes     = ref('')
const commandesInterdites = ref(false)

/*
 * Money is hidden the same way on both lists. The batch list carries the flag
 * even before an order list has been fetched, so the round columns do not
 * appear and then vanish.
 */
const montantsVisibles = computed(() => meta.value.amounts_hidden === false)

const totalExtrait = computed(() => tranches.value.reduce((somme, t) => somme + t.orders_count, 0))

const ZONES = {
  abidjan: 'Abidjan',
  interior: 'Intérieur',
  international: 'International',
  unknown: 'Non renseignée',
}
const zone = (cle) => ZONES[cle] ?? (cle || '—')

const ETATS_TOURNEE = {
  draft: 'En préparation',
  dispatched: 'Partie',
  closed: 'Pointée',
}
const etatTournee = (cle) => ETATS_TOURNEE[cle] ?? cle

const ETATS_LIGNE = {
  pending: 'à livrer',
  delivered: 'livrée',
  failed: 'échec',
  postponed: 'reportée',
}
const etatLigne = (r) => {
  const etat = ETATS_LIGNE[r.status] ?? r.status
  return r.reason ? `${etat} — ${r.reason}` : etat
}

/** « 1re tranche », « 2e tranche »… */
const rangCourt = (rang) => (rang === 1 ? '1re' : `${rang}e`)

const nombre = (valeur) => new Intl.NumberFormat('fr-FR').format(Number(valeur ?? 0))

const montant = (valeur) => valeur === null || valeur === undefined
  ? '—'
  : new Intl.NumberFormat('fr-FR').format(Math.round(Number(valeur))) + ' F'

const dateLongue = (iso) => new Date(iso).toLocaleString('fr-FR', {
  weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
})

async function charger() {
  if (!props.promotionId) return
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get(`/admin/promotions/${props.promotionId}/extractions`)
    tranches.value = data.data
    meta.value     = data.meta
    // The first batch opens on its own: it is the one being looked for, and a
    // list that opens closed asks for a click to say nothing new.
    if (tranches.value.length) {
      basculer(tranches.value[0])
    }
  } catch (e) {
    // Une tranche est une liste de commandes : sans l'habilitation des
    // commandes, le serveur refuse, et une phrase vaut mieux que son message.
    error.value = e.response?.status === 403
      ? "Cet onglet demande l'habilitation « commandes » : une tranche est une liste de commandes."
      : (e.response?.data?.message ?? "Les extractions n'ont pas pu être chargées.")
  } finally {
    loading.value = false
  }
}

function basculer(tranche) {
  if (ouverte.value === tranche.key) {
    ouverte.value = null

    return
  }
  ouverte.value = tranche.key
  page.value = 1
  chargerCommandes()
}

async function chargerCommandes() {
  if (!ouverte.value || commandesInterdites.value) return
  chargementCommandes.value = true
  erreurCommandes.value = ''
  try {
    const { data } = await api.get(`/admin/promotions/${props.promotionId}/extractions/orders`, {
      params: { key: ouverte.value, page: page.value, per_page: 25 },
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

watch(() => props.promotionId, (id) => {
  if (!id) return
  ouverte.value = null
  commandes.value = []
  commandesMeta.value = null
  charger()
}, { immediate: true })

defineExpose({ recharger: charger })
</script>

<style scoped>
.px { display: flex; flex-direction: column; gap: var(--space-4); }

.px__resume {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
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
.stat__value { display: block; margin: 2px 0; font-size: 1.375rem; line-height: 1.2; }
.stat--accent .stat__value { color: var(--rose-600); }
.stat__hint { display: block; font-size: 0.6875rem; color: var(--gray-400); }

.px__liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
.px__tranche { overflow: hidden; }
.px__tranche--ouverte { border-color: var(--rose-300, #f3cfdd); }

.px__tete {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-3);
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  font: inherit;
}
.px__tete:hover { background: var(--cream-50, #fdfaf7); }

.px__rang {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  height: 36px;
  padding: 0 8px;
  border-radius: var(--radius-full);
  background: var(--rose-50);
  color: var(--rose-600);
  font-size: 0.8125rem;
  font-weight: 700;
}
.px__tete-principal { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.px__tete-titre { font-size: 0.9375rem; font-weight: 600; color: var(--gray-800); }
.px__tete-meta { font-size: 0.75rem; color: var(--gray-500); }
.px__tete-chiffres { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
.px__chevron { color: var(--gray-400); font-size: 0.75rem; }

.px__puce {
  display: inline-block;
  padding: 2px 8px;
  border-radius: var(--radius-full);
  background: var(--cream-100, #faf6f2);
  font-size: 0.6875rem;
  color: var(--gray-600);
  white-space: nowrap;
}
.px__puce--zone { background: #fff; border: 1px solid var(--cream-300, #ecdfd4); }
.px__puce--petite { font-size: 0.625rem; }

.px__marque {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: var(--radius-full);
  background: var(--rose-50);
  color: var(--rose-600);
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.px__corps {
  border-top: 1px solid var(--cream-200, #f3ece6);
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  overflow-x: auto;
}
.px__section { display: flex; flex-direction: column; gap: var(--space-2); }
.px__section-tete {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
}
.px__sous-titre {
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--gray-500);
}
.px__vide { font-size: 0.8125rem; color: var(--gray-500); }
.px__pages { display: flex; align-items: center; gap: 8px; font-size: 0.8125rem; }

.px__etat {
  display: inline-block;
  padding: 2px 8px;
  border-radius: var(--radius-full);
  font-size: 0.6875rem;
  font-weight: 600;
  background: var(--cream-100, #faf6f2);
  color: var(--gray-600);
}
.px__etat--dispatched { background: #fff6e5; color: #9a6b00; }
.px__etat--closed { background: #e9f6ec; color: #1f7a3a; }

.px__lien { color: var(--rose-600); text-decoration: none; font-weight: 500; }
.px__lien:hover { text-decoration: underline; }

.px__alerte { color: var(--rose-600); }
.px__note { margin: 0; font-size: 0.75rem; line-height: 1.6; color: var(--gray-400); }

.card { background: #fff; border: 1px solid var(--gray-200); border-radius: var(--radius-md); }
.text-right { text-align: right; }
.text-muted { color: var(--gray-500); }
.text-sm { font-size: 0.75rem; }
</style>
