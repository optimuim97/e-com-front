<template>
  <div class="ps">

    <div v-if="loading" class="empty-state">Chargement des chiffres&hellip;</div>
    <div v-else-if="error" class="empty-state">{{ error }}</div>

    <template v-else-if="report">

      <!--
        Ce que la gérante regarde en premier, et rien d'autre sur la première
        ligne. Le reste de l'écran répond à « pourquoi », celle-ci répond à
        « combien ».
      -->
      <div class="ps__kpis">
        <div class="stat stat--accent">
          <span class="stat__label">Commandes</span>
          <strong class="stat__value">{{ nombre(report.sales.orders) }}</strong>
          <span class="stat__hint">rattachées à l'opération</span>
        </div>
        <div class="stat">
          <span class="stat__label">Articles commandés</span>
          <strong class="stat__value">{{ nombre(report.sales.units) }}</strong>
          <span class="stat__hint">{{ report.sales.units_per_order }} par commande</span>
        </div>
        <div v-if="avecMontants" class="stat">
          <span class="stat__label">Chiffre d'affaires</span>
          <strong class="stat__value">{{ montant(report.sales.revenue) }}</strong>
          <span class="stat__hint">commandes annulées exclues</span>
        </div>
        <div v-if="avecMontants" class="stat">
          <span class="stat__label">Panier moyen</span>
          <strong class="stat__value">{{ montant(report.sales.average_order_value) }}</strong>
          <span class="stat__hint">frais de livraison compris</span>
        </div>
        <div v-if="avecMontants" class="stat">
          <span class="stat__label">Remise accordée</span>
          <strong class="stat__value">{{ montant(report.sales.discount) }}</strong>
          <span class="stat__hint">
            <template v-if="report.sales.discount_rate !== null">
              {{ report.sales.discount_rate }} % du prix d'origine
            </template>
            <template v-else>ce que l'opération a coûté</template>
          </span>
        </div>
        <div class="stat">
          <span class="stat__label">Écoulement</span>
          <strong class="stat__value">
            <template v-if="report.sell_through.rate !== null">{{ report.sell_through.rate }} %</template>
            <template v-else>&mdash;</template>
          </strong>
          <span class="stat__hint">de l'engagement vendu</span>
        </div>
      </div>

      <!-- Écoulement : l'engagement, et s'il tiendra jusqu'au bout. -->
      <section class="ps__bloc">
        <h3 class="ps__titre">Où en est l'engagement</h3>

        <div class="card ps__jauge-carte">
          <div class="ps__jauge" :title="`${nombre(ecoulement.sold)} vendus sur ${nombre(ecoulement.allocated)} engagés`">
            <div class="ps__jauge-barre" :style="{ width: partVendue + '%' }"></div>
          </div>
          <div class="ps__jauge-legende">
            <span><strong>{{ nombre(ecoulement.sold) }}</strong> vendus</span>
            <span><strong>{{ nombre(ecoulement.remaining) }}</strong> restants</span>
            <span class="text-muted">sur {{ nombre(ecoulement.allocated) }} engagés</span>
          </div>

          <div class="ps__faits">
            <div class="ps__fait">
              <span class="ps__fait-label">Rythme</span>
              <strong>{{ ecoulement.units_per_day }} / jour</strong>
            </div>
            <div class="ps__fait">
              <span class="ps__fait-label">Rupture au rythme actuel</span>
              <strong v-if="ecoulement.sellout_eta">{{ dateCourte(ecoulement.sellout_eta) }}</strong>
              <strong v-else class="text-muted">&mdash;</strong>
            </div>
            <div class="ps__fait">
              <span class="ps__fait-label">Fin de l'opération</span>
              <strong v-if="ecoulement.days_left !== null">dans {{ ecoulement.days_left }} j</strong>
              <strong v-else class="text-muted">sans date</strong>
            </div>
            <div class="ps__fait">
              <span class="ps__fait-label">Articles épuisés</span>
              <strong :class="{ 'ps__alerte': ecoulement.sold_out_rows > 0 }">
                {{ ecoulement.sold_out_rows }} / {{ ecoulement.engaged_rows }}
              </strong>
            </div>
          </div>

          <!--
            Le seul endroit de l'écran qui demande une décision : l'opération
            va manquer avant sa date de fin. Affiché comme une phrase et non
            comme un chiffre de plus, parce que c'est une consigne.
          -->
          <p v-if="rupturePrevue" class="ps__consigne">
            Au rythme actuel, l'engagement sera épuisé
            <strong>avant la fin de l'opération</strong> — rallongez les quantités
            engagées depuis l'onglet « Pilotage » si le stock le permet.
          </p>
        </div>
      </section>

      <!-- Le plus vendu et le moins vendu, côte à côte. -->
      <section class="ps__bloc">
        <h3 class="ps__titre">Les articles de l'opération</h3>
        <p class="ps__chapo">
          Les quantités sont celles du tableau de stock — recalculées depuis les
          lignes de commande, chaque article compté depuis sa propre saisie.
        </p>

        <div class="ps__duo">
          <div class="card table-scroll">
            <h4 class="ps__sous-titre">Les plus vendus</h4>
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Article</th>
                  <th class="text-right">Vendu</th>
                  <th class="text-right" title="Vendu sur engagé">Écoulé</th>
                  <th v-if="avecMontants" class="text-right">CA</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in report.top_products" :key="a.product_id">
                  <td>
                    <div class="font-medium">{{ a.name }}</div>
                    <div v-if="a.sku" class="text-muted text-sm">{{ a.sku }}</div>
                  </td>
                  <td class="text-right"><strong>{{ nombre(a.units) }}</strong></td>
                  <td class="text-right">{{ taux(a.sell_through) }}</td>
                  <td v-if="avecMontants" class="text-right">{{ montant(a.revenue) }}</td>
                </tr>
                <tr v-if="!report.top_products.length">
                  <td colspan="4" class="text-muted">Aucun article dans cette opération.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="card table-scroll">
            <h4 class="ps__sous-titre">Les moins vendus</h4>
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Article</th>
                  <th class="text-right">Vendu</th>
                  <th class="text-right" title="Quantité engagée dans l'opération">Engagé</th>
                  <th class="text-right">En stock</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in report.slow_products" :key="a.product_id">
                  <td>
                    <div class="font-medium">{{ a.name }}</div>
                    <div v-if="a.sku" class="text-muted text-sm">{{ a.sku }}</div>
                  </td>
                  <td class="text-right">
                    <strong v-if="a.units">{{ nombre(a.units) }}</strong>
                    <span v-else class="ps__alerte" title="Engagé dans l'opération, jamais vendu">0</span>
                  </td>
                  <td class="text-right text-muted">{{ a.allocated ?? '—' }}</td>
                  <td class="text-right text-muted">{{ nombre(a.stock) }}</td>
                </tr>
                <tr v-if="!report.slow_products.length">
                  <td colspan="4" class="text-muted">Aucun article dans cette opération.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- Le rythme : les jours, puis les heures. -->
      <section class="ps__bloc">
        <h3 class="ps__titre">Le rythme</h3>

        <div class="ps__duo">
          <div class="card">
            <h4 class="ps__sous-titre">Jour par jour</h4>
            <div v-if="report.by_day.length" class="ps__barres">
              <div v-for="j in report.by_day" :key="j.date" class="ps__barre-col" :title="titreJour(j)">
                <div class="ps__barre-piste">
                  <div class="ps__barre" :style="{ height: hauteur(j.orders, maxJour) }"></div>
                </div>
                <span class="ps__barre-val">{{ j.orders }}</span>
                <span class="ps__barre-legende">{{ jourCourt(j.date) }}</span>
              </div>
            </div>
            <p v-else class="text-muted">Aucune commande pour l'instant.</p>
          </div>

          <div class="card">
            <h4 class="ps__sous-titre">Heures de pointe</h4>
            <div class="ps__heures">
              <div
                v-for="h in report.by_hour"
                :key="h.hour"
                class="ps__heure"
                :title="`${h.hour} h — ${h.orders} commande(s)`"
              >
                <div class="ps__barre-piste ps__barre-piste--fine">
                  <div class="ps__barre" :style="{ height: hauteur(h.orders, maxHeure) }"></div>
                </div>
                <span v-if="h.hour % 6 === 0" class="ps__barre-legende">{{ h.hour }}h</span>
              </div>
            </div>
            <p class="ps__note">
              <template v-if="heurePointe !== null">
                Le plus gros des commandes arrive vers <strong>{{ heurePointe }} h</strong>.
              </template>
              <template v-else>Pas encore assez de commandes pour dégager une pointe.</template>
            </p>
          </div>
        </div>
      </section>

      <!-- Livraison et clientèle. -->
      <section class="ps__bloc">
        <h3 class="ps__titre">Livraison et clientèle</h3>

        <div class="ps__duo">
          <div class="card">
            <h4 class="ps__sous-titre">Où sont les commandes</h4>
            <div class="ps__faits">
              <div class="ps__fait">
                <span class="ps__fait-label">Livrées</span>
                <strong>{{ nombre(report.fulfilment.delivered) }}</strong>
                <span class="text-muted text-sm">{{ taux(report.fulfilment.delivery_rate) }}</span>
              </div>
              <div class="ps__fait">
                <span class="ps__fait-label">En route ou en attente</span>
                <strong>{{ nombre(report.fulfilment.awaiting) }}</strong>
              </div>
              <div class="ps__fait">
                <span class="ps__fait-label">Annulées ou remboursées</span>
                <strong>{{ nombre(report.fulfilment.cancelled + report.fulfilment.refunded) }}</strong>
                <span class="text-muted text-sm">{{ taux(report.fulfilment.cancel_rate) }}</span>
              </div>
              <div class="ps__fait">
                <span class="ps__fait-label">Pas encore extraites</span>
                <strong :class="{ 'ps__alerte': report.fulfilment.not_exported > 0 }">
                  {{ nombre(report.fulfilment.not_exported) }}
                </strong>
                <span class="text-muted text-sm">attendent un passage</span>
              </div>
            </div>

            <div class="ps__parts">
              <div v-for="d in report.by_destination" :key="d.key" class="ps__part">
                <span class="ps__part-nom">{{ d.label }}</span>
                <div class="ps__part-piste">
                  <div class="ps__part-barre" :style="{ width: d.share + '%' }"></div>
                </div>
                <span class="ps__part-val">{{ d.orders }} <span class="text-muted">({{ d.share }} %)</span></span>
              </div>
            </div>
          </div>

          <div class="card">
            <h4 class="ps__sous-titre">Les clientes</h4>

            <template v-if="report.customers.available">
              <div class="ps__faits">
                <div class="ps__fait">
                  <span class="ps__fait-label">Clientes distinctes</span>
                  <strong>{{ nombre(report.customers.distinct) }}</strong>
                </div>
                <div class="ps__fait">
                  <span class="ps__fait-label">Nouvelles</span>
                  <strong>{{ nombre(report.customers.new) }}</strong>
                  <span class="text-muted text-sm">{{ taux(report.customers.new_rate) }}</span>
                </div>
                <div class="ps__fait">
                  <span class="ps__fait-label">Déjà clientes</span>
                  <strong>{{ nombre(report.customers.returning) }}</strong>
                  <span class="text-muted text-sm">avant l'ouverture</span>
                </div>
                <div class="ps__fait">
                  <span class="ps__fait-label">Ont recommandé pendant</span>
                  <strong>{{ nombre(report.customers.repeat_in_promo) }}</strong>
                  <span class="text-muted text-sm">deux commandes ou plus</span>
                </div>
              </div>
            </template>
            <p v-else class="text-muted">
              {{ report.customers.reason || "Pas encore de cliente identifiée sur cette opération." }}
            </p>

            <div class="ps__parts">
              <div v-for="p in report.by_payment" :key="p.key" class="ps__part">
                <span class="ps__part-nom">{{ p.label }}</span>
                <div class="ps__part-piste">
                  <div class="ps__part-barre" :style="{ width: p.share + '%' }"></div>
                </div>
                <span class="ps__part-val">{{ p.orders }} <span class="text-muted">({{ p.share }} %)</span></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!--
        Ce que l'écran ne sait pas, dit à voix haute. Un taux de conversion
        absent sans explication se lit comme un chiffre en panne ; absent avec
        sa raison, c'est une information.
      -->
      <p class="ps__avertissement">
        <strong>Taux de conversion :</strong> non mesurable pour l'instant — la
        boutique n'enregistre pas les visites, et un taux calculé sans elles
        n'en serait pas un.
        <template v-if="!avecMontants">
          Les montants sont réservés aux comptes habilités à la finance.
        </template>
      </p>

    </template>
  </div>
</template>

<script setup>
/*
 * The figures of one operation: what sold, what did not, and who bought.
 *
 * Everything arrives in a single call. Six endpoints, one per block, would let
 * an order land between two of them, and the screen would add up to a day that
 * never existed.
 *
 * The bars are plain CSS. No chart library is installed in this front, and
 * pulling one in for eight bars would weigh more than the screen it draws.
 */
import { computed, ref, watch } from 'vue'
import api from '@/api'

const props = defineProps({
  promotionId: { type: [Number, String], required: true },
})

const report  = ref(null)
const loading = ref(false)
const error   = ref('')

const avecMontants = computed(() => report.value?.meta?.amounts_hidden === false)
const ecoulement   = computed(() => report.value?.sell_through ?? {})

/** Part of the engagement already sold, capped: a bar never overflows. */
const partVendue = computed(() => {
  const { allocated, sold } = ecoulement.value
  if (!allocated) return 0
  return Math.min(100, Math.round((sold / allocated) * 100))
})

/*
 * The one line on this screen that asks for a decision: at the current pace
 * the engagement runs out before the operation closes.
 */
const rupturePrevue = computed(() => {
  const { sellout_eta, days_left } = ecoulement.value
  if (!sellout_eta || days_left === null || days_left === undefined) return false
  const jours = (new Date(sellout_eta) - Date.now()) / 86400000
  return jours < days_left
})

const maxJour  = computed(() => Math.max(1, ...(report.value?.by_day ?? []).map(j => j.orders)))
const maxHeure = computed(() => Math.max(1, ...(report.value?.by_hour ?? []).map(h => h.orders)))

/** The busiest hour, or null while there is not enough to call one. */
const heurePointe = computed(() => {
  const heures = report.value?.by_hour ?? []
  const total  = heures.reduce((somme, h) => somme + h.orders, 0)
  if (total < 5) return null
  return heures.reduce((pointe, h) => (h.orders > pointe.orders ? h : pointe), heures[0]).hour
})

const nombre = (valeur) => new Intl.NumberFormat('fr-FR').format(Number(valeur ?? 0))

const montant = (valeur) => valeur === null || valeur === undefined
  ? '—'
  : new Intl.NumberFormat('fr-FR').format(Math.round(Number(valeur))) + ' F'

const taux = (valeur) => valeur === null || valeur === undefined ? '—' : `${valeur} %`

const hauteur = (valeur, max) => `${Math.max(valeur > 0 ? 6 : 0, Math.round((valeur / max) * 100))}%`

const jourCourt = (iso) => new Date(iso + 'T00:00:00')
  .toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })

const dateCourte = (iso) => new Date(iso)
  .toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })

const titreJour = (j) => {
  const base = `${jourCourt(j.date)} — ${j.orders} commande(s), ${j.units} article(s)`
  return j.revenue === null || j.revenue === undefined ? base : `${base}, ${montant(j.revenue)}`
}

async function charger() {
  if (!props.promotionId) return
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get(`/admin/promotions/${props.promotionId}/stats`)
    report.value = data
  } catch (e) {
    error.value = e.response?.data?.message ?? "Les chiffres n'ont pas pu être chargés."
  } finally {
    loading.value = false
  }
}

watch(() => props.promotionId, (id) => { if (id) charger() }, { immediate: true })

defineExpose({ recharger: charger })
</script>

<style scoped>
.ps { display: flex; flex-direction: column; gap: var(--space-5, 20px); }

/* Vue d'ensemble */
.ps__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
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

/* Sections */
.ps__bloc { display: flex; flex-direction: column; gap: var(--space-2); }
.ps__titre {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--gray-800);
}
.ps__chapo { margin: 0; font-size: 0.8125rem; color: var(--gray-500); }
.ps__sous-titre {
  margin: 0 0 var(--space-2);
  font-size: 0.8125rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--gray-500);
}
.ps__duo {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: var(--space-3);
  align-items: start;
}

/* Jauge d'écoulement */
.ps__jauge-carte { padding: var(--space-3); display: flex; flex-direction: column; gap: var(--space-3); }
.ps__jauge {
  height: 14px;
  border-radius: var(--radius-full);
  background: var(--cream-200, #f3ece6);
  overflow: hidden;
}
.ps__jauge-barre {
  height: 100%;
  background: var(--rose-500);
  border-radius: var(--radius-full);
  transition: width var(--transition-fast);
}
.ps__jauge-legende {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
  font-size: 0.8125rem;
}

.ps__faits {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: var(--space-3);
}
.ps__fait { display: flex; flex-direction: column; gap: 2px; font-size: 0.9375rem; }
.ps__fait-label {
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--gray-500);
}
.ps__alerte { color: var(--rose-600); }

.ps__consigne {
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-left: 3px solid var(--rose-500);
  background: var(--rose-50);
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--gray-700);
}

/* Barres */
.ps__barres {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  min-height: 140px;
  padding: var(--space-3);
  overflow-x: auto;
}
.ps__barre-col { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 34px; flex: 1; }
.ps__barre-piste {
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 96px;
  background: var(--cream-100, #faf6f2);
  border-radius: var(--radius-sm, 6px);
}
.ps__barre-piste--fine { height: 56px; }
.ps__barre {
  width: 100%;
  background: var(--rose-400, #f48fb1);
  border-radius: var(--radius-sm, 6px);
  min-height: 2px;
}
.ps__barre-val { font-size: 0.75rem; font-weight: 600; color: var(--gray-700); }
.ps__barre-legende { font-size: 0.625rem; color: var(--gray-400); white-space: nowrap; }

.ps__heures {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  padding: var(--space-3) var(--space-3) 0;
}
.ps__heure { display: flex; flex-direction: column; align-items: center; gap: 3px; flex: 1; min-width: 0; }

.ps__note { margin: var(--space-2) var(--space-3) var(--space-3); font-size: 0.8125rem; color: var(--gray-600); }

/* Répartitions */
.ps__parts { display: flex; flex-direction: column; gap: 6px; margin-top: var(--space-3); }
.ps__part {
  display: grid;
  grid-template-columns: minmax(90px, 1fr) 2fr auto;
  align-items: center;
  gap: var(--space-2);
  font-size: 0.8125rem;
}
.ps__part-nom { color: var(--gray-700); }
.ps__part-piste { height: 8px; background: var(--cream-200, #f3ece6); border-radius: var(--radius-full); overflow: hidden; }
.ps__part-barre { height: 100%; background: var(--rose-400, #f48fb1); }
.ps__part-val { white-space: nowrap; color: var(--gray-700); }

.ps__avertissement {
  margin: 0;
  font-size: 0.8125rem;
  line-height: 1.6;
  color: var(--gray-500);
}

.card { background: #fff; border: 1px solid var(--gray-200); border-radius: var(--radius-md); }
.table-scroll { overflow-x: auto; }
.table-scroll .ps__sous-titre { padding: var(--space-3) var(--space-3) 0; }
.card > .ps__sous-titre { padding: var(--space-3) var(--space-3) 0; }
.text-right { text-align: right; }
.text-muted { color: var(--gray-500); }
.text-sm { font-size: 0.75rem; }
.font-medium { font-weight: 500; }
</style>
