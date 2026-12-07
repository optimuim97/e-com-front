<template>
  <section class="xmas" aria-labelledby="xmas-title">
    <!-- Neige : décorative, immobile sous `prefers-reduced-motion`. -->
    <span v-for="n in 16" :key="n" class="xmas__flake" :style="flakeStyle(n)" aria-hidden="true"></span>

    <div class="container xmas__inner">

      <div class="xmas__content">
        <p class="xmas__eyebrow">{{ $t('christmas.eyebrow') }}</p>

        <h2 id="xmas-title" class="xmas__title">
          <span class="xmas__title-main">{{ $t('christmas.title') }}</span>
          <span class="xmas__title-script">{{ $t('christmas.titleEm') }}</span>
        </h2>

        <!--
          Le taux vient de l'opération en cours, jamais d'un texte écrit ici.

          Il était figé dans une clé de traduction, et la page a annoncé
          « jusqu'à −35 % » alors qu'aucune promotion n'existait en base : la
          cliente arrivait au catalogue sur des prix pleins. La section ne
          s'affiche plus sans campagne (voir HomeView), et le chiffre est
          celui que le catalogue applique vraiment.
        -->
        <p class="xmas__rate-line">
          <span class="xmas__upto">{{ $t('christmas.upTo') }}</span>
          <strong class="xmas__rate">{{ rate }}</strong>
        </p>

        <p class="xmas__lead">{{ scopeLabel }}</p>

        <p v-if="until" class="xmas__until">{{ $t('christmas.until', { date: until }) }}</p>

        <RouterLink :to="shopLink" class="xmas__cta">
          {{ $t('christmas.cta') }}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </RouterLink>
      </div>

      <!--
        L'affiche de la campagne : la gamme au complet, nouée d'un ruban.

        Sans cadre ni ombre : les bords du fichier sont dégradés vers la
        transparence par `scripts/prepare-promo-image.py`, et le fond du
        bandeau porte à cet endroit exactement le rose de ces bords. L'affiche
        se fond dans le bandeau au lieu d'y être collée. Les deux couleurs se
        changent ensemble — voir l'en-tête du script.
      -->
      <figure class="xmas__visual">
        <picture>
          <source srcset="/promo/noel-2026.webp" type="image/webp">
          <img
            src="/promo/noel-2026.jpg"
            :alt="$t('christmas.imageAlt')"
            class="xmas__image"
            width="900"
            height="900"
            loading="lazy"
            decoding="async"
          >
        </picture>
      </figure>

    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  /**
   * L'opération en cours, telle que la renvoie `/home` (`promo_campaign`).
   *
   * La section ne sert qu'à l'habiller aux couleurs de Noël : sans campagne,
   * la page d'accueil ne la monte pas.
   */
  campaign: { type: Object, required: true },
})

const { t, locale } = useI18n()

/**
 * Les articles remisés, pas le catalogue entier.
 *
 * Le filtre du catalogue s'appelle `promotion` et attend l'identifiant de
 * l'opération. Le bouton envoyait `promo=1`, que l'API ignore : « Voir les
 * promotions » ouvrait les quinze articles de la boutique, remisés ou non.
 * Une opération globale, elle, n'a pas d'article rattaché — le catalogue
 * entier est alors la bonne destination.
 */
const shopLink = computed(() => props.campaign.scope === 'product'
  ? { path: '/products', query: { promotion: props.campaign.id } }
  : { path: '/products' })

/**
 * Le taux annoncé.
 *
 * `max_percent` est la remise la plus forte de l'opération, calculée sur les
 * prix réels : c'est elle qui rend « jusqu'à » exact quand les articles ne
 * sont pas tous remisés pareil. Une remise en montant fixe n'a pas de
 * pourcentage — on affiche alors le montant.
 */
const rate = computed(() => {
  if (props.campaign.max_percent) {
    return `−${props.campaign.max_percent} %`
  }

  const montant = new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'XOF', minimumFractionDigits: 0,
  }).format(Number(props.campaign.value ?? 0))

  return `−${montant}`
})

/** Sur quoi porte l'opération : tout le catalogue, ou N articles. */
const scopeLabel = computed(() => props.campaign.scope === 'global'
  ? t('promoBanner.wholeCatalogue')
  : t('promoBanner.selection', { count: props.campaign.products_count ?? 0 }, props.campaign.products_count ?? 0))

/** Date de fin, en clair. Pas de compte à rebours : une affiche ne clignote pas. */
const until = computed(() => {
  if (! props.campaign.ends_at) return ''

  return new Date(props.campaign.ends_at).toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric', month: 'long',
  })
})

/**
 * Position et rythme de chaque flocon, dérivés de son rang.
 *
 * Pas de hasard : une valeur tirée au sort change à chaque rendu, et les
 * flocons sauteraient d'un endroit à l'autre au moindre re-rendu.
 */
function flakeStyle(n) {
  return {
    left:              `${(n * 7.3) % 100}%`,
    animationDelay:    `${(n * 1.7) % 9}s`,
    animationDuration: `${8 + (n % 5) * 2}s`,
    opacity:           0.3 + (n % 4) * 0.12,
  }
}
</script>

<style scoped>
/* ══ Fond ══
   Le rose tendre de l'affiche, pas le rouge et vert habituels de Noël : la
   boutique est rose toute l'année, et la fête se dit ici par l'or, la neige
   et le ruban.

   La troisième couche, #e9a7b7, est le rose mesuré sur les bords de
   l'affiche. Elle est posée là où l'affiche se trouve pour que ses bords
   dégradés se raccordent sans halo : c'est la contrepartie du fondu, et elle
   se change en même temps que FOND dans scripts/prepare-promo-image.py. */
.xmas {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(58% 76% at 12% 12%, rgba(255, 255, 255, 0.5) 0%, transparent 56%),
    radial-gradient(40% 82% at 79% 50%, #e9a7b7 0%, rgba(233, 167, 183, 0) 72%),
    radial-gradient(70% 90% at 88% 95%, rgba(243, 201, 139, 0.26) 0%, transparent 60%),
    linear-gradient(125deg, #fde3ec 0%, #f7c2d5 38%, #efa9c0 70%, #e79cb2 100%);
  color: #7d0c38;
}

/* Deux colonnes, le message puis l'affiche — la proportion des bandeaux
   promotionnels : le texte garde la moitié large, l'image ne la mange pas. */
.xmas__inner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(250px, 42%, 480px);
  align-items: center;
  gap: clamp(var(--space-4), 3.5vw, var(--space-10));
  padding-top: var(--space-12);
  padding-bottom: var(--space-12);
}

/* ══ Neige ══ */
.xmas__flake {
  position: absolute;
  top: -12px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fff;
  pointer-events: none;
  animation: xmas-fall linear infinite;
}
@keyframes xmas-fall {
  from { transform: translateY(-20px); }
  to   { transform: translateY(480px); }
}
@media (prefers-reduced-motion: reduce) {
  .xmas__flake { animation: none; opacity: 0.35 !important; }
}

/* ══ Message ══ */
.xmas__content { min-width: 0; }

.xmas__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 var(--space-2);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  /*
    L'accroche parle du même rose que le reste du bandeau, en plus sombre.
    Le doré et l'étoile y ajoutaient une troisième couleur et un ornement
    pour ne rien dire de plus que le mot « promotion ».
  */
  color: #9d3a56;
}

/* L'échelle de l'affiche appelle celle du titre : à côté d'une composition
   qui tient la moitié du bandeau, un titre discret laisse un grand vide. */
.xmas__title { margin: var(--space-2) 0 0; line-height: 1; }
.xmas__title-main {
  display: block;
  font-family: var(--font-display);
  font-size: clamp(1.5rem, 3.6vw, 2.6rem);
  font-weight: 600;
}
.xmas__title-script {
  display: block;
  margin-top: -0.04em;
  font-family: var(--font-script);
  font-size: clamp(2.3rem, 6.2vw, 4.4rem);
  font-weight: 600;
  color: #b3123f;
}

/* ══ Le taux ══
   Le seul chiffre que la cliente retient : traité comme tel, à hauteur du
   titre plutôt qu'au fil du texte. */
.xmas__rate-line {
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
  margin: var(--space-4) 0 0;
}
.xmas__upto {
  font-size: clamp(0.8125rem, 1.4vw, 1.0625rem);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #a8456c;
}
.xmas__rate {
  font-family: var(--font-display);
  font-size: clamp(2.8rem, 8vw, 5.8rem);
  font-weight: 700;
  line-height: 0.9;
  color: #b3123f;
  white-space: nowrap;
  text-shadow: 0 2px 0 rgba(255, 255, 255, 0.45);
}

.xmas__lead {
  max-width: 48ch;
  margin: var(--space-3) 0 0;
  font-size: clamp(0.9375rem, 1.6vw, 1.0625rem);
  line-height: 1.65;
  color: #8a3356;
}
/*
  La date de fin est une information, pas un avertissement : elle se lit dans
  la même famille que le reste, en plus clair. En doré, c'était la seule
  couleur tierce du bandeau et elle attirait l'œil plus que le taux.
*/
.xmas__until {
  margin: var(--space-1) 0 0;
  font-size: 0.8125rem;
  font-weight: 600;
  color: #a4536c;
}

.xmas__cta {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin-top: var(--space-6);
  padding: 12px 26px;
  border-radius: var(--radius-full, 999px);
  background: #b3123f;
  color: #fff;
  font-size: 0.875rem;
  font-weight: 600;
  text-decoration: none;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.xmas__cta:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 26px rgba(179, 18, 63, 0.32);
}

/* ══ Affiche ══
   Ni cadre, ni ombre, ni coins arrondis : le fondu est dans le fichier, et
   la moindre bordure le contredirait en redessinant le carré. */
.xmas__visual {
  /*
    Le fondu prend une soixantaine de pixels sur chaque bord. L'affiche est
    tirée vers l'extérieur d'autant, sinon la composition perdrait en
    présence exactement ce que le dégradé lui enlève. La section est en
    `overflow: hidden` : le débord ne crée pas de barre de défilement.
  */
  margin: calc(-1 * var(--space-6)) calc(-1 * var(--space-5)) calc(-1 * var(--space-6)) 0;
}
.xmas__image {
  display: block;
  width: 100%;
  height: auto;
}

/* ══ Mobile ══
   L'affiche passe au-dessus du texte : sur un téléphone, c'est elle qui
   arrête le pouce, et le titre se lit ensuite. */
@media (max-width: 820px) {
  /*
    L'affiche passe en haut : le rose qui la raccorde doit l'y suivre. Calé
    sur la colonne de droite, il laissait voir le rectangle du fondu sur les
    trois côtés de l'image.
  */
  .xmas {
    background:
      radial-gradient(94% 34% at 50% 26%, #e9a7b7 0%, #e9a7b7 52%, rgba(233, 167, 183, 0) 100%),
      radial-gradient(70% 34% at 20% 88%, rgba(255, 255, 255, 0.45) 0%, transparent 62%),
      linear-gradient(168deg, #fbd8e5 0%, #f3b4ca 52%, #e79cb2 100%);
  }

  .xmas__inner {
    grid-template-columns: 1fr;
    gap: var(--space-5);
    padding-top: var(--space-10);
    padding-bottom: var(--space-10);
  }
  .xmas__visual {
    order: -1;
    max-width: 400px;
    /* Plus de débord latéral : sur un téléphone, il mangerait la marge de la
       page au lieu d'un rembourrage. `auto` à gauche et à droite pour que
       l'affiche reste au milieu quand l'écran est plus large qu'elle. */
    margin: calc(-1 * var(--space-5)) auto;
  }

  /*
    Tout centré sur une seule colonne.

    En deux colonnes, le texte s'aligne à gauche contre l'affiche : c'est le
    bord qui tient la composition. Empilé, ce bord n'existe plus — le titre
    pendait à gauche sous une image centrée.
  */
  .xmas__content { text-align: center; }
  .xmas__eyebrow { justify-content: center; }
  .xmas__rate-line { justify-content: center; }
  .xmas__lead { margin-inline: auto; }
}
</style>
