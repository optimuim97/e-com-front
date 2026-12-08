<template>
  <RouterLink :to="`/gammes/${line.slug}`" class="pl-card">
    <div class="pl-card__img-wrap">
      <img v-if="line.cover_url" :src="line.cover_url" :alt="line.name" class="pl-card__img" loading="lazy" />
      <!--
        Pas de couverture → la mosaïque de ce que le pack contient.

        Le décor portait le nom du pack, déjà écrit juste en dessous : la
        carte disait deux fois la même chose et ne montrait rien. Les photos
        des produits, elles, disent de quoi il s'agit sans un mot — et c'est
        exactement ce qu'on vient chercher sur une carte de pack.
      -->
      <div
        v-else-if="mosaique.length >= 2"
        class="pl-card__mosaique"
        :class="`pl-card__mosaique--${mosaique.length}`"
        :style="{ '--line-color': line.color_hex || 'var(--rose-500)' }"
        aria-hidden="true"
      >
        <img v-for="article in mosaique" :key="article.slug" :src="article.image" alt="" loading="lazy" />
      </div>

      <!-- Ni couverture, ni assez de photos : le décor aux couleurs du pack. -->
      <div
        v-else
        class="pl-card__deco"
        :style="{ '--line-color': line.color_hex || 'var(--rose-500)' }"
      >
        <span class="pl-card__deco-flower" aria-hidden="true"><FlowerMark /></span>
        <span class="pl-card__deco-name">{{ line.name }}</span>
      </div>
    </div>

    <div class="pl-card__body">
      <span class="pl-card__dot" :style="{ background: line.color_hex || 'var(--rose-400)' }"></span>
      <h3 class="pl-card__name">{{ line.name }}</h3>
      <p v-if="line.tagline" class="pl-card__tagline">{{ line.tagline }}</p>

      <!--
        Ce que le pack contient, avec les photos.

        « Gamme Visage & Corps Élixir — 20 500 F », c'est un nom et un prix :
        rien ne dit ce qu'on achète, et il fallait ouvrir la fiche pour le
        savoir. La composition passe donc sur la carte, une vignette et un
        nom par produit. Au-delà de quatre, un compte prend le relais : la
        carte doit rester lisible d'un coup d'œil, pas devenir une liste.
      -->
      <ul v-if="composition.length" class="pl-card__compo">
        <li v-for="article in compositionVisible" :key="article.slug" class="pl-compo">
          <span class="pl-compo__photo">
            <!-- `alt` vide : le nom du produit est juste à côté, le répéter
                 le ferait lire deux fois par un lecteur d'écran. -->
            <img v-if="article.image" :src="article.image" alt="" loading="lazy" />
            <span v-else class="pl-compo__sans" aria-hidden="true"><FlowerMark /></span>
          </span>
          <span class="pl-compo__nom">{{ article.name }}</span>
        </li>
        <li v-if="reste > 0" class="pl-compo pl-compo--reste">
          + {{ reste }} autre{{ reste > 1 ? 's' : '' }} produit{{ reste > 1 ? 's' : '' }}
        </li>
      </ul>
      <span v-else class="pl-card__count">
        {{ line.products_count ?? 0 }} produit{{ (line.products_count ?? 0) > 1 ? 's' : '' }}
      </span>

      <div v-if="displayPrice > 0" class="pl-card__price-row">
        <span class="pl-card__price-label">Le pack complet</span>
        <span class="pl-card__prices">
          <span v-if="prixAvant" class="pl-card__price-was">{{ formatPrice(prixAvant) }}</span>
          <span class="pl-card__price" :class="{ 'pl-card__price--promo': prixAvant }">
            {{ formatPrice(displayPrice) }}
          </span>
        </span>
      </div>
      <span class="pl-card__cta">
        Découvrir
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
      </span>
    </div>
  </RouterLink>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useCurrencyStore } from '@/stores/currency'

/** Au-delà, la carte devient une liste et on ne la lit plus d'un coup d'œil. */
const MAX_COMPOSITION = 4

const props = defineProps({
  line: { type: Object, required: true },
})

/**
 * La composition du pack : [{ slug, name, image }].
 *
 * `item_previews` vient du serveur avec les vignettes. `item_names`, qui ne
 * portait que les noms, reste accepté : une page encore servie par l'ancienne
 * version de l'API affiche alors les noms sans les photos plutôt que rien.
 */
const composition = computed(() => {
  const avecPhotos = props.line.item_previews
  if (avecPhotos?.length) return avecPhotos

  return (props.line.item_names ?? []).map((name, i) => ({ slug: `n${i}`, name, image: null }))
})

const compositionVisible = computed(() => composition.value.slice(0, MAX_COMPOSITION))
const reste = computed(() => Math.max(0, composition.value.length - MAX_COMPOSITION))

/**
 * Les photos qui composent la couverture de repli.
 *
 * Deux, trois ou quatre : en dessous de deux ce n'est pas une mosaïque, et
 * au-delà de quatre les vignettes deviennent trop petites pour reconnaître
 * un flacon.
 */
const mosaique = computed(() =>
  composition.value.filter(article => article.image).slice(0, 4))

// Prix de la gamme = prix kit s'il est défini, sinon la somme de ce que la
// cliente paie pour les composants (items_total, remises comprises, calculé
// côté serveur).
const displayPrice = computed(() =>
  Number(props.line.price) || Number(props.line.items_total) || 0
)

/*
 * Le prix d'avant remise, à barrer — rien si le pack n'est pas remisé.
 *
 * Seulement quand le prix affiché vient de la somme des composants : un prix
 * kit saisi à la main n'est pas une remise sur cette somme, et le barrer
 * annoncerait une économie que la boutique n'a pas décidée.
 */
const prixAvant = computed(() => {
  if (Number(props.line.price)) return 0

  const avant = Number(props.line.items_total_before) || 0

  return avant > displayPrice.value ? avant : 0
})

function formatPrice(val) {
  return useCurrencyStore().format(val ?? 0)
}
</script>

<style scoped>
.pl-card {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: var(--radius-xl);
  overflow: hidden;
  text-decoration: none;
  box-shadow: 0 2px 12px rgba(0,0,0,0.05);
  border: 1px solid var(--cream-200);
  transition: transform var(--transition-normal), box-shadow var(--transition-normal);
}
@media (hover: hover) {
  .pl-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 10px 36px rgba(0,0,0,0.10);
  }
  .pl-card:hover .pl-card__img { transform: scale(1.045); }
  .pl-card:hover .pl-card__cta { gap: 9px; }
}

.pl-card__img-wrap {
  aspect-ratio: 16/10;
  overflow: hidden;
  background: var(--cream-50);
}
.pl-card__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.5s ease;
}

/* ── Mosaïque de repli : les produits du pack ── */
.pl-card__mosaique {
  width: 100%;
  height: 100%;
  display: grid;
  /* Le filet est le fond qui transparaît entre les photos : une couleur, pas
     des bordures — une bordure sur chaque image doublerait les traits
     intérieurs. */
  gap: 2px;
  background: color-mix(in srgb, var(--line-color) 22%, #fff);
}
.pl-card__mosaique img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.5s ease;
}
@media (hover: hover) {
  .pl-card:hover .pl-card__mosaique img { transform: scale(1.04); }
}
/*
  Deux photos côte à côte, trois en bandeau, quatre en carré.

  `minmax(0, 1fr)` et non `1fr` : la taille d'une piste `1fr` ne descend pas
  sous le contenu, et une photo de 900 px de haut poussait la rangée du
  dessus à occuper les trois quarts de la couverture.
*/
.pl-card__mosaique--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.pl-card__mosaique--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.pl-card__mosaique--4 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
}

/* ── Décor de repli (gamme sans couverture ni photos) ── */
.pl-card__deco {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-5) var(--space-4);
  overflow: hidden;
  background: var(--cream-100);
  background:
    radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--line-color) 18%, #fff), transparent 60%),
    linear-gradient(140deg, color-mix(in srgb, var(--line-color) 10%, #fff), var(--cream-50));
}
.pl-card__deco::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 3px;
  background: linear-gradient(90deg, transparent, var(--line-color), transparent);
  opacity: 0.5;
}
.pl-card__deco-flower {
  position: absolute;
  right: -18px;
  bottom: -22px;
  font-size: 7rem;
  line-height: 1;
  color: var(--line-color);
  opacity: 0.10;
  transform: rotate(-12deg);
  pointer-events: none;
}
.pl-card__deco-name {
  position: relative;
  font-family: var(--font-display);
  font-size: 1.125rem;
  font-weight: 500;
  color: var(--gray-700);
  text-align: center;
}

/* ── Body ── */
/* Les cartes sont passées de deux à quatre par rangée : à 230 px de large,
   24 px de marge de chaque côté ne laissaient plus de place aux noms des
   produits de la composition. */
.pl-card__body {
  position: relative;
  flex: 1;
  padding: var(--space-4) var(--space-4) var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.pl-card__dot {
  position: absolute;
  top: 19px;
  right: 17px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.pl-card__name {
  font-family: var(--font-display);
  font-size: 1.0625rem;
  line-height: 1.25;
  padding-right: var(--space-4);
  font-weight: 500;
  color: var(--gray-800);
}
.pl-card__tagline {
  font-size: 0.8125rem;
  color: var(--gray-500);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.pl-card__count {
  font-size: 0.75rem;
  color: var(--gray-400);
  margin-top: 4px;
}

/* ── Composition du pack ── */
.pl-card__compo {
  list-style: none;
  margin: var(--space-3) 0 0;
  padding: var(--space-3) 0 0;
  border-top: 1px dashed var(--cream-200);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pl-compo {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.pl-compo__photo {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--cream-100);
  display: flex;
  align-items: center;
  justify-content: center;
  /* Le liseré d'un pixel, comme sur toutes les photos de la boutique. */
  outline: 1px solid rgba(0, 0, 0, 0.08);
  outline-offset: -1px;
}
.pl-compo__photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pl-compo__sans { font-size: 1rem; opacity: 0.35; line-height: 1; }
.pl-compo__nom {
  font-size: 0.8125rem;
  color: var(--gray-700);
  line-height: 1.35;
  /* Deux lignes au plus : « ANILIA CARE – Duo Douceur de Rose | Gel Douche +
     Lait de Corps (2 × 500 ml) » déformerait la carte à lui seul. */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.pl-compo--reste {
  font-size: 0.75rem;
  font-style: italic;
  color: var(--gray-400);
  padding-left: 43px;
}
.pl-card__price-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-top: var(--space-2);
  padding-top: var(--space-2);
  border-top: 1px dashed var(--cream-200);
}
.pl-card__price-label {
  /* Elle cède la place : c'est le montant qui doit rester entier. */
  flex: 0 1 auto;
  min-width: 0;
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--gray-400);
}
/* La ligne de prix est collée au bas de la carte : quatre cartes côte à côte
   avec des compositions de longueurs différentes auraient sinon quatre prix à
   quatre hauteurs. */
.pl-card__price-row { margin-top: auto; }

/*
 * Les deux montants l'un au-dessus de l'autre, calés à droite.
 *
 * Côte à côte, « 44 500 F CFA » barré puis « 35 000 F CFA » demandait plus de
 * place que la carte n'en a une fois l'étiquette posée : le prix promo sortait
 * du cadre et se faisait couper. Empilés, chaque ligne tient toute seule, quel
 * que soit le nombre de chiffres ou la longueur du sigle monétaire.
 */
.pl-card__prices {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  margin-left: auto;
  min-width: 0;
  line-height: 1.2;
}
/* Un montant ne se coupe jamais en deux : il déborderait moins mais se lirait mal. */
.pl-card__price-was,
.pl-card__prices .pl-card__price {
  white-space: nowrap;
}
.pl-card__price-was {
  font-size: 0.75rem;
  color: var(--gray-400);
  text-decoration: line-through;
}
.pl-card__price--promo { color: var(--rose-600); }
.pl-card__price {
  font-family: var(--font-sans);
  font-size: 1.125rem;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: var(--rose-600);
}
.pl-card__cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--color-primary);
  margin-top: var(--space-2);
  transition: gap var(--transition-fast);
}
</style>
