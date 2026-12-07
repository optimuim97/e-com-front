<template>
  <main class="products-page">

    <!-- ── Barre fixe : recherche + tri ── -->
    <div class="products-topbar">
      <div class="container products-topbar__inner">
        <div class="products-topbar__left">
          <h1 class="products-topbar__title">{{ $t('products.title') }}</h1>
          <span class="products-topbar__count">{{ meta.total ?? products.length }} {{ $t('products.product', meta.total ?? products.length) }}</span>
        </div>
        <div class="products-topbar__search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="products-search-icon">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <input
            ref="searchInput"
            v-model="filters.search"
            type="text"
            :placeholder="$t('products.searchPlaceholder')"
            :aria-label="$t('products.searchLabel')"
            class="products-search-input"
            @input="debouncedSearch"
            @keydown.esc="effacerRecherche"
          />
          <!--
            La croix du navigateur (`type="search"`) fait six pixels et change
            d'un navigateur à l'autre. Celle-ci en fait vingt-huit à l'œil et
            quarante-quatre au doigt, et Échap fait la même chose au clavier.
          -->
          <!-- La touche est annoncée dans le champ, sinon le raccourci
               n'existe que pour celui qui l'a écrit. -->
          <kbd v-if="!filters.search" class="products-search-kbd" aria-hidden="true">/</kbd>
          <button
            v-if="filters.search"
            type="button"
            class="products-search-clear"
            :aria-label="$t('products.clearSearch')"
            @click="effacerRecherche"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="products-sort">
          <AppSelect v-model="filters.sort" :options="sortOptions" :placeholder="$t('products.mostRecent')" />
        </div>
      </div>

      <!-- Tags catégories scrollables -->
      <div class="products-cats" ref="catsEl">
        <div class="container products-cats__inner">
          <button
            class="products-cat-tag"
            :class="{ 'products-cat-tag--active': !filters.category }"
            @click="setCategory(null)"
          >
            {{ $t('common.all') }}
          </button>
          <button
            v-for="cat in categories"
            :key="cat.id"
            class="products-cat-tag"
            :class="{ 'products-cat-tag--active': filters.category === cat.slug }"
            @click="setCategory(cat.slug)"
          >
            {{ cat.name }}
          </button>
        </div>
      </div>

      <!--
        Le fil d'attente.

        Il ne paraît qu'après 140 ms : en deçà, l'œil ne lit pas un indicateur,
        il voit un clignotement. Au-delà, il dit que la demande est partie —
        sinon un clic sur une catégorie reste sans réponse visible jusqu'à ce
        que la grille change.
      -->
      <div class="products-fil" :class="{ 'products-fil--actif': filDAttente }" aria-hidden="true"></div>
    </div>

    <!--
      Les filtres qu'on ne voit pas.

      La catégorie se lit dans les pastilles, la recherche dans le champ. Une
      arrivée depuis la bannière d'accueil (`?promotion=`) ou depuis la vitrine
      (`?featured=`), elle, ne se lit nulle part : le catalogue paraît amputé
      sans que rien ne dise pourquoi, et il n'y a aucun moyen d'en sortir.
    -->
    <div v-if="filtreImplicite" class="container">
      <div class="products-chip">
        <span class="products-chip__texte">{{ filtreImplicite }}</span>
        <button class="products-chip__sortie" @click="voirToutLeCatalogue">
          {{ $t('products.seeAll') }}
        </button>
      </div>
    </div>

    <!-- Spacer pour le topbar fixe -->
    <div class="products-topbar-spacer"></div>

    <!-- ── Grille ── -->
    <div class="container products-body" ref="grilleEl">
      <!--
        Les silhouettes ne servent qu'au tout premier affichage, quand il n'y
        a rien à montrer. Aux chargements suivants la grille reste en place,
        simplement en retrait : remplaçais-je douze vignettes connues par douze
        rectangles gris à chaque clic sur une catégorie, l'attente paraîtrait
        plus longue qu'elle ne l'est.

        Leur forme suit celle d'une vraie carte — photo, nom, prix — pour que
        le passage de l'une à l'autre ne déplace rien.
      -->
      <div v-if="premierChargement" class="products-grid">
        <div v-for="i in 12" :key="i" class="product-skeleton">
          <div class="product-skeleton__img"></div>
          <div class="product-skeleton__ligne product-skeleton__ligne--nom"></div>
          <div class="product-skeleton__ligne product-skeleton__ligne--prix"></div>
        </div>
      </div>

      <!-- Le catalogue n'a pas répondu : on le dit, et on propose de refaire. -->
      <div v-else-if="erreur" class="products-empty">
        <div class="products-empty__icon"><FlowerMark /></div>
        <h3>{{ $t('products.loadError') }}</h3>
        <button class="btn btn-outline" @click="loadProducts">{{ $t('common.retry') }}</button>
      </div>

      <!--
        `rb-scene` : les vignettes arrivent l'une après l'autre, et seulement
        la première fois. Rejouée à chaque changement de catégorie, la même
        animation ferait attendre une grille qu'on vient de demander.
      -->
      <div
        v-else-if="products.length"
        class="products-grid"
        :class="{ 'rb-scene': miseEnScene, 'products-grid--attente': filDAttente }"
      >
        <ProductCard
          v-for="(p, i) in products"
          :key="p.id"
          :product="p"
          :style="{ '--i': i }"
          @add-to-cart="addToCart"
        />
      </div>

      <div v-else class="products-empty">
        <div class="products-empty__icon"><FlowerMark /></div>
        <!-- Nommer ce qu'on a cherché : « aucun produit » tout court laisse
             croire que la boutique est vide. -->
        <h3 v-if="filters.search">{{ $t('products.noResultFor', { terme: filters.search }) }}</h3>
        <h3 v-else>{{ $t('products.noProduct') }}</h3>
        <p>{{ $t('products.noProductDesc') }}</p>
        <button class="btn btn-outline" @click="resetFilters">{{ $t('products.clearFilters') }}</button>
      </div>

      <!--
        Pagination

        Une fenêtre autour de la page courante, pas une page par bouton : à
        vingt pages, le choix devenait un mur de vingt chiffres identiques
        qu'il fallait lire un par un. Les points ne sont pas cliquables — ils
        disent seulement qu'il y a un saut.
      -->
      <div v-if="meta.last_page > 1" class="products-pagination">
        <button
          class="page-btn page-btn--pas"
          :disabled="filters.page <= 1"
          :aria-label="$t('products.previousPage')"
          @click="filters.page -= 1; scrollTop()"
        >‹</button>

        <template v-for="(page, i) in pagesVisibles" :key="`p${i}`">
          <span v-if="page === '…'" class="page-saut" aria-hidden="true">…</span>
          <button
            v-else
            class="page-btn"
            :class="{ 'page-btn--active': page === filters.page }"
            :aria-current="page === filters.page ? 'page' : undefined"
            @click="filters.page = page; scrollTop()"
          >{{ page }}</button>
        </template>

        <button
          class="page-btn page-btn--pas"
          :disabled="filters.page >= meta.last_page"
          :aria-label="$t('products.nextPage')"
          @click="filters.page += 1; scrollTop()"
        >›</button>
      </div>
    </div>

  </main>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import api from '@/api'
import { storeToRefs } from 'pinia'
import { useCartStore } from '@/features/cart/cart.store'
import { useHomeStore } from '@/features/home/home.store'
import ProductCard from '@/components/ui/ProductCard.vue'
import AppSelect   from '@/components/ui/AppSelect.vue'
import { useSeo, itemListJsonLd } from '@/composables/useSeo'
import { isOrderable } from '@/utils/availability'

const { t }     = useI18n()
const route     = useRoute()
const router    = useRouter()
const cartStore = useCartStore()
const searchInput = ref(null)

// Focalise le champ de recherche quand on arrive via le bouton loupe (?focus=search)
function focusSearchIfRequested() {
  if (route.query.focus !== 'search') return
  nextTick(() => {
    searchInput.value?.focus()
    // Nettoie l'URL pour ne pas re-focaliser à chaque navigation
    const q = { ...route.query }
    delete q.focus
    router.replace({ query: q })
  })
}
const homeStore = useHomeStore()
const products  = ref([])
const { categories } = storeToRefs(homeStore)
const meta      = ref({})
const loading   = ref(true)
const erreur    = ref(false)
const grilleEl  = ref(null)

/* ── SEO ────────────────────────────────────────────────────────────────────
   Les pages filtrées (catégorie, recherche, pagination) pointent leur canonique
   vers /products : sans ça, chaque combinaison de filtres deviendrait une page
   concurrente du catalogue sur les mêmes produits. */
useSeo(() => {
  const categorie = route.query.category
    ? categories.value.find(c => c.slug === route.query.category)
    : null
  const recherche = route.query.search

  return {
    title: categorie
      ? t('products.seoTitleCategory', { category: categorie.name })
      : t('products.seoTitle'),
    description: categorie?.description || t('products.seoDescription'),
    canonical: '/products',
    noindex: !!recherche,
    jsonLd: itemListJsonLd(products.value),
  }
})

/**
 * Les pages à montrer : la première, la dernière, et deux de chaque côté.
 *
 * Le reste est remplacé par des points. Sept boutons au plus, quel que soit
 * le nombre de pages — au-delà, on ne choisit plus, on cherche.
 */
const pagesVisibles = computed(() => {
  const total = meta.value.last_page ?? 1
  const ici = filters.page

  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const pages = new Set([1, total, ici, ici - 1, ici + 1])
  const liste = [...pages].filter(p => p >= 1 && p <= total).sort((a, b) => a - b)

  // Un saut partout où deux numéros ne se suivent pas.
  return liste.flatMap((page, i) =>
    i > 0 && page - liste[i - 1] > 1 ? ['…', page] : [page])
})

/*
  Trois options, pas deux.

  « Plus récents » n'était qu'un texte de remplacement : une fois un tri par
  prix choisi, plus rien ne permettait d'y revenir. Un état par défaut qu'on
  ne peut pas re-choisir n'est pas un défaut, c'est une impasse.
*/
const sortOptions = computed(() => [
  { value: '',           label: t('products.mostRecent') },
  { value: 'price_asc',  label: t('products.priceAsc') },
  { value: 'price_desc', label: t('products.priceDesc') },
])

const filters = reactive({
  category:  route.query.category ?? null,
  search:    route.query.search ?? null,
  min_price: null,
  max_price: null,
  // Tri et page viennent aussi de l'adresse : un lien partagé doit rendre
  // exactement l'écran qu'on avait sous les yeux, pas sa première page.
  sort:      route.query.sort ?? '',
  page:      Number(route.query.page) || 1,
  featured:  route.query.featured ?? null,
  // Arrivée depuis la bannière d'accueil : n'afficher que les articles de
  // l'opération en cours.
  promotion: route.query.promotion ?? null,
})

function setCategory(slug) {
  filters.category = slug
  filters.page = 1
}

let searchTimer = null
function debouncedSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { filters.page = 1; loadProducts() }, 400)
}

/** Échap ou la croix : on efface et on recharge tout de suite, sans attendre
 *  les 400 ms du délai de frappe — effacer est un geste décidé. */
function effacerRecherche() {
  if (!filters.search) return
  clearTimeout(searchTimer)
  filters.search = null
  filters.page = 1
  loadProducts()
  searchInput.value?.focus()
}

/*
  Le filtre venu de l'URL, écrit en toutes lettres.

  La catégorie et la recherche se voient déjà à l'écran ; une promotion ou une
  sélection vedette, non. On nomme donc le filtre et on donne la sortie.
*/
const filtreImplicite = computed(() => {
  if (filters.promotion) return t('products.promoFilter')
  if (filters.featured)  return t('products.featuredFilter')
  return null
})

function voirToutLeCatalogue() {
  filters.promotion = null
  filters.featured  = null
  filters.page = 1
}

function addToCart(product, { silencieux = false } = {}) {
  if (!isOrderable(product)) return
  cartStore.add(product.id ?? product, 1, null, { snapshot: product, silent: silencieux })
}

/**
 * La grille ne se présente qu'une fois.
 *
 * À l'arrivée sur le catalogue, les vignettes se posent l'une après l'autre :
 * l'œil suit la grille au lieu de la recevoir d'un bloc. Aux chargements
 * suivants — un filtre, une page — elles apparaissent sèchement, parce que
 * là on attend un résultat, pas une présentation.
 */
const miseEnScene = ref(false)
let presentationFaite = false

/**
 * Deux attentes, pas une.
 *
 *  · Écran vide → des silhouettes, parce qu'il n'y a rien d'autre à montrer ;
 *  · grille déjà là → on la garde et on la met en retrait. La remplaçer par
 *    des rectangles gris à chaque filtre ferait paraître l'attente plus
 *    longue qu'elle ne l'est, et effacerait le repère visuel de l'œil.
 */
const premierChargement = computed(
  () => loading.value && !erreur.value && !products.value.length)

/*
  Le fil d'attente ne s'allume qu'au bout de 140 ms.

  En deçà, l'œil ne lit pas un indicateur : il voit un clignotement, et une
  réponse rapide finit par paraître agitée. Au-delà, l'absence de signal
  devient un doute — « est-ce que mon clic est parti ? »
*/
const filDAttente = ref(false)
let minuteurFil = null
function ouvrirLeFil() {
  clearTimeout(minuteurFil)
  minuteurFil = setTimeout(() => { filDAttente.value = true }, 140)
}
function fermerLeFil() {
  clearTimeout(minuteurFil)
  filDAttente.value = false
}

/*
  Un jeton par demande.

  Taper dans la recherche puis cliquer une catégorie lance deux appels ; rien
  ne garantit qu'ils reviennent dans l'ordre. Sans jeton, la réponse la plus
  lente écrase la plus récente et la grille affiche autre chose que ce que
  disent les filtres.
*/
let jeton = 0

async function loadProducts() {
  const mien = ++jeton
  loading.value = true
  erreur.value = false
  ouvrirLeFil()

  try {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v != null && v !== '')
    )
    const { data } = await api.get('/products', { params })
    if (mien !== jeton) return

    products.value = data.data
    meta.value = data.meta ?? { total: data.total, last_page: data.last_page }

    if (!presentationFaite && products.value.length) {
      presentationFaite = true
      miseEnScene.value = true
      // Retirée une fois jouée : la classe ne doit pas traîner sur la grille
      // suivante. 12 vignettes × 70 ms + 380 ms de durée = 1 220 ms.
      setTimeout(() => { miseEnScene.value = false }, 1400)
    }
  } catch {
    if (mien !== jeton) return
    // Sans ce rattrapage, un catalogue injoignable laissait les silhouettes
    // pulser indéfiniment : la page avait l'air de charger pour toujours.
    erreur.value = true
    products.value = []
    meta.value = {}
  } finally {
    if (mien === jeton) {
      loading.value = false
      fermerLeFil()
    }
  }
}

watch(
  () => [filters.category, filters.min_price, filters.max_price, filters.sort, filters.featured, filters.promotion],
  () => { filters.page = 1; loadProducts() }
)
watch(() => filters.page, loadProducts)

/*
  L'adresse suit les filtres.

  Elle ne les suivait pas : on pouvait parcourir six catégories sans que
  `/products` ne bouge. Un retour arrière quittait la page au lieu d'annuler
  le filtre, un rechargement rendait tout le catalogue, et un lien envoyé à
  quelqu'un ne montrait pas ce qu'on avait sous les yeux.

  `replace` et non `push` : chaque pastille de catégorie ajouterait sinon une
  entrée à l'historique, et revenir à l'accueil demanderait dix retours.

  Le drapeau empêche de réécrire l'adresse dès le montage : `?focus=search`
  doit survivre jusqu'à ce que le champ l'ait consommé.
*/
let synchroPrete = false
watch(
  () => ({ ...filters }),
  (f) => {
    if (!synchroPrete) return
    const q = {}
    if (f.category)  q.category  = f.category
    if (f.search)    q.search    = f.search
    if (f.sort)      q.sort      = f.sort
    if (f.page > 1)  q.page      = String(f.page)
    if (f.featured)  q.featured  = f.featured
    if (f.promotion) q.promotion = f.promotion
    router.replace({ query: q })
  },
)

/*
  On remonte au début de la grille, pas en haut de la page.

  Revenir à zéro repoussait la barre de filtres dans son état déplié et
  faisait défiler tout l'en-tête : trois cents pixels pour changer de page.
  Ici la barre reste sous les yeux et la nouvelle page commence juste en
  dessous.
*/
function scrollTop() {
  const grille = grilleEl.value
  const barre = document.querySelector('.products-topbar')
  if (!grille) return window.scrollTo({ top: 0, behavior: 'smooth' })

  const sous = barre ? barre.getBoundingClientRect().bottom : 0
  const cible = window.scrollY + grille.getBoundingClientRect().top - sous - 8
  window.scrollTo({ top: Math.max(0, cible), behavior: 'smooth' })
}

function resetFilters() {
  // La recherche n'est pas dans la liste surveillée — elle passe d'ordinaire
  // par le délai de frappe. Quand elle est le seul filtre posé, personne ne
  // recharge : le champ se vidait et la grille restait sur « aucun produit ».
  const surveille = filters.category || filters.min_price || filters.max_price
    || filters.sort || filters.featured || filters.promotion

  Object.assign(filters, {
    category: null, search: null, min_price: null, max_price: null,
    sort: '', page: 1, featured: null, promotion: null,
  })

  if (!surveille) loadProducts()
}

onMounted(async () => {
  await Promise.all([loadProducts(), homeStore.fetchCategories()])
  focusSearchIfRequested()
  // L'adresse d'arrivée est laissée telle quelle ; on ne l'écrit qu'à partir
  // du premier filtre changé par l'utilisateur.
  synchroPrete = true
})

/*
  « / » pose le curseur dans la recherche.

  Sur un catalogue, chercher est de loin le geste le plus répété : il
  méritait autre chose qu'un aller-retour à la souris vers un champ de
  trente-huit pixels. La touche est celle de tous les catalogues et de tous
  les gestionnaires de code, donc personne n'a à l'apprendre.

  On ne l'intercepte évidemment pas pendant qu'on écrit ailleurs : taper une
  barre oblique dans un champ doit écrire une barre oblique.
*/
function raccourciRecherche(evenement) {
  if (evenement.key !== '/' || evenement.metaKey || evenement.ctrlKey || evenement.altKey) return

  const actif = document.activeElement
  const saisie = actif?.tagName === 'INPUT'
    || actif?.tagName === 'TEXTAREA'
    || actif?.tagName === 'SELECT'
    || actif?.isContentEditable
  if (saisie) return

  evenement.preventDefault()
  searchInput.value?.focus()
  searchInput.value?.select()
}

onMounted(() => { window.addEventListener('keydown', raccourciRecherche) })

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
  clearTimeout(minuteurFil)
  window.removeEventListener('keydown', raccourciRecherche)
})

// Si on est déjà sur /products et qu'on reclique la loupe, le focus se refait
watch(() => route.query.focus, focusSearchIfRequested)
</script>

<style scoped>
.products-page {
  min-height: 100vh;
  background: var(--color-bg);
}

/* ── Topbar fixe ── */
.products-topbar {
  position: sticky;
  top: var(--navbar-height); /* toujours sous la navbar, bande annonce comprise */
  z-index: 20;
  background: rgba(255, 252, 250, 0.97);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--cream-200);
  box-shadow: 0 1px 12px rgba(0,0,0,0.04);
}

.products-topbar__inner {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  padding-top: var(--space-3);
  padding-bottom: var(--space-3);
}

.products-topbar__left {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}

.products-topbar__title {
  font-family: var(--font-display);
  font-size: 1.0625rem;
  font-weight: 600;
  color: var(--gray-800);
  line-height: 1;
}

.products-topbar__count {
  font-size: 0.75rem;
  color: var(--gray-400);
}

/* ── Recherche ── */
.products-topbar__search {
  position: relative;
  flex: 1;
  max-width: 380px;
}

.products-search-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--gray-300);
  pointer-events: none;
}

.products-search-input {
  width: 100%;
  padding: 9px 14px 9px 36px;
  border: 1.5px solid var(--cream-300);
  border-radius: var(--radius-full);
  background: #fff;
  font-size: 0.875rem;
  color: var(--gray-700);
  outline: none;
  transition: border-color var(--transition-fast);
}
.products-search-input:focus { border-color: var(--rose-300); }
/* Place réservée à la croix et à l'indice, pour que le texte ne passe
   jamais dessous. */
.products-search-input { padding-right: 38px; }

.products-search-kbd {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  min-width: 18px;
  padding: 1px 5px;
  border: 1px solid var(--cream-300);
  border-radius: 5px;
  background: var(--cream-50, #fffcfa);
  font-family: inherit;
  font-size: 0.6875rem;
  line-height: 1.35;
  color: var(--gray-400);
  text-align: center;
  pointer-events: none;
}
/* Une fois le curseur dans le champ, l'indice n'a plus rien à dire. */
.products-search-input:focus ~ .products-search-kbd { opacity: 0; }

/* 28 px à l'œil, 44 au doigt : la zone sensible déborde sur le pourtour du
   champ, où il n'y a rien d'autre à toucher. */
.products-search-clear {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: var(--cream-100);
  color: var(--gray-500);
  cursor: pointer;
  transition:
    background var(--duree-survol) var(--ease-sortie),
    color var(--duree-survol) var(--ease-sortie),
    transform 160ms var(--ease-ressort);
}
.products-search-clear::after {
  content: "";
  position: absolute;
  inset: -8px;
}
@media (hover: hover) {
  .products-search-clear:hover { background: var(--rose-100, #fde8ee); color: var(--rose-500); }
}
.products-search-clear:active { transform: translateY(-50%) scale(0.9); }

/* ── Tri ── */
.products-sort { flex-shrink: 0; }

/* ── Tags catégories ── */
.products-cats {
  border-top: 1px solid var(--cream-100);
  overflow: hidden;
}
.products-cats__inner {
  display: flex;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-6) var(--space-3);
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  /* Premier et dernier tag ne touchent pas les bords */
  scroll-padding-inline: var(--space-6);
}
.products-cats__inner::-webkit-scrollbar { display: none; }
/* Dégradé pour signaler qu'il y a du contenu à scroller */
.products-cats {
  mask-image: linear-gradient(to right, transparent 0, black 16px, black calc(100% - 16px), transparent 100%);
  -webkit-mask-image: linear-gradient(to right, transparent 0, black 16px, black calc(100% - 16px), transparent 100%);
}

.products-cat-tag {
  position: relative;
  flex-shrink: 0;
  padding: 6px 16px;
  border-radius: var(--radius-full);
  border: 1.5px solid var(--cream-300);
  background: #fff;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--gray-600);
  transition: all var(--transition-fast);
  white-space: nowrap;
}
/* Hover uniquement sur appareils qui survolent vraiment (évite le hover
   "collé" après un tap sur mobile → texte rose invisible sur fond rose) */
@media (hover: hover) {
  .products-cat-tag:hover {
    border-color: var(--rose-300);
    color: var(--rose-500);
  }
}
/* 29 px de haut à l'œil, 45 au doigt : la bande est serrée verticalement,
   la zone sensible déborde au-dessus et en dessous où il n'y a rien. */
.products-cat-tag::after {
  content: "";
  position: absolute;
  inset: -8px -2px;
}
.products-cat-tag:active { transform: scale(0.96); }
.products-cat-tag--active,
.products-cat-tag--active:hover {
  background: var(--rose-500);
  border-color: var(--rose-500);
  color: #fff;
  box-shadow: 0 2px 8px rgba(232, 51, 109, 0.22);
}

/* ── Fil d'attente ──
   Deux pixels sous la barre de filtres, là où le regard est déjà posé quand
   on vient de cliquer. Il glisse de gauche à droite sans jamais prétendre
   connaître l'avancement : on ne connaît pas l'avancement. */
.products-fil {
  height: 2px;
  overflow: hidden;
  opacity: 0;
  transition: opacity var(--duree-survol) var(--ease-sortie);
}
.products-fil--actif { opacity: 1; }
.products-fil::before {
  content: "";
  display: block;
  height: 100%;
  width: 36%;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, var(--rose-400, #f06292), transparent);
  animation: produits-fil 1100ms var(--ease-sortie) infinite;
}
@keyframes produits-fil {
  from { transform: translateX(-100%); }
  to   { transform: translateX(380%); }
}

/* ── Bandeau du filtre implicite ── */
.products-chip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-4);
  padding: 10px var(--space-4);
  border-radius: var(--radius-full);
  background: var(--rose-50);
  border: 1px solid var(--rose-200);
  animation: rb-pose var(--duree-panneau) var(--ease-sortie);
}
.products-chip__texte {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--rose-600);
}
.products-chip__sortie {
  margin-left: auto;
  min-height: 32px;
  padding: 0 14px;
  border-radius: var(--radius-full);
  border: 1.5px solid var(--rose-300);
  background: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--rose-600);
  cursor: pointer;
  transition: background var(--duree-survol) var(--ease-sortie), transform 160ms var(--ease-ressort);
}
@media (hover: hover) {
  .products-chip__sortie:hover { background: var(--rose-100, #fde8ee); }
}
.products-chip__sortie:active { transform: scale(0.96); }

/* Spacer = hauteur du topbar */
.products-topbar-spacer {
  height: 0; /* topbar est sticky, pas besoin de spacer supplémentaire */
}

/* ── Body ── */
.products-body {
  padding-top: var(--space-6);
  padding-bottom: var(--space-16);
}

/* ── Grille produits ── */
.products-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-5);
}

/* La grille déjà à l'écran pendant qu'on en demande une autre : en retrait,
   et insensible au clic — cliquer une carte qui va disparaître mène à une
   fiche qu'on n'a pas choisie. */
.products-grid--attente {
  opacity: 0.45;
  pointer-events: none;
  transition: opacity var(--duree-panneau) var(--ease-sortie);
}

/* La silhouette a l'anatomie d'une carte : photo, nom, prix. Un simple
   rectangle promet une chose et en livre une autre, et la grille saute au
   moment de l'échange. */
.product-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
  animation: pulse 1.5s ease-in-out infinite;
}
.product-skeleton__img {
  border-radius: var(--radius-lg);
  background: var(--cream-100);
  aspect-ratio: 3/4;
}
.product-skeleton__ligne {
  height: 11px;
  border-radius: var(--radius-full);
  background: var(--cream-100);
}
.product-skeleton__ligne--nom  { width: 78%; }
.product-skeleton__ligne--prix { width: 42%; }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50%       { opacity: 0.5; }
}

/* ── Vide ── */
.products-empty {
  text-align: center;
  padding: var(--space-16) var(--space-8);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
}
.products-empty__icon { font-size: 3rem; opacity: 0.5; }
.products-empty h3 {
  font-family: var(--font-display);
  font-size: 1.25rem;
  color: var(--gray-600);
}
.products-empty p { color: var(--gray-400); }

/* ── Pagination ── */
.products-pagination {
  display: flex;
  justify-content: center;
  gap: var(--space-2);
  margin-top: var(--space-10);
  flex-wrap: wrap;
}
/* 36 px à l'œil, 44 au doigt : les numéros sont serrés, la zone sensible
   déborde vers le haut et le bas où il n'y a rien d'autre. */
.page-btn {
  position: relative;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-md);
  font-size: 0.875rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  border: 1.5px solid var(--cream-300);
  background: #fff;
  color: var(--gray-600);
  transition:
    border-color var(--duree-survol) var(--ease-sortie),
    background var(--duree-survol) var(--ease-sortie),
    color var(--duree-survol) var(--ease-sortie),
    transform 160ms var(--ease-sortie);
}
.page-btn::after {
  content: "";
  position: absolute;
  inset: -4px -1px;
}
@media (hover: hover) {
  .page-btn:hover:not(:disabled) { border-color: var(--rose-300); color: var(--rose-500); }
}
.page-btn:active:not(:disabled) { transform: scale(0.96); transition-duration: 80ms; }
.page-btn--active {
  background: var(--rose-500);
  border-color: var(--rose-500);
  color: #fff;
}
.page-btn--pas { font-size: 1.125rem; line-height: 1; }
.page-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.page-saut {
  width: 20px;
  text-align: center;
  color: var(--gray-400);
  user-select: none;
}

/* ── Responsive ── */
@media (max-width: 1024px) {
  .products-grid { grid-template-columns: repeat(3, 1fr); }
  .products-topbar__left { display: none; }
}

@media (max-width: 640px) {
  .products-grid { grid-template-columns: repeat(2, 1fr); gap: var(--space-3); }
  .products-topbar__search { max-width: unset; }
  /*
    Le tri était purement et simplement retiré sur téléphone — le commentaire
    disait « dans les tags », mais il n'y a jamais été. Trier par prix était
    donc impossible sur l'appareil qui fait le plus de visites. Il revient
    sous la recherche, sur toute la largeur.
  */
  .products-topbar__inner { flex-wrap: wrap; }
  .products-sort { flex: 1 1 100%; }
  .products-body { padding-top: var(--space-4); }
}
</style>
