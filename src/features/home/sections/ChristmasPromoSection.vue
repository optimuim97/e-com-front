<template>
  <section class="xmas" aria-labelledby="xmas-title">
    <!-- Neige : décorative, immobile sous `prefers-reduced-motion`. -->
    <span v-for="n in 16" :key="n" class="xmas__flake" :style="flakeStyle(n)" aria-hidden="true"></span>

    <div class="container xmas__inner">

      <div class="xmas__content">
        <p class="xmas__eyebrow">
          <Sparkle /> {{ $t('christmas.eyebrow') }}
        </p>

        <h2 id="xmas-title" class="xmas__title">
          <span class="xmas__title-main">{{ $t('christmas.title') }}</span>
          <span class="xmas__title-script">{{ $t('christmas.titleEm') }}</span>
        </h2>

        <p class="xmas__lead">
          {{ $t('christmas.lead') }}
          <!--
            Le taux vit dans UNE clé de traduction, et nulle part ailleurs.
            C'est une promesse commerciale : elle doit pouvoir se corriger en
            un seul endroit, et correspondre à une promotion réellement en
            place dans le catalogue.
          -->
          <strong class="xmas__rate">{{ $t('christmas.rate') }}</strong>
        </p>

        <RouterLink :to="SHOP_LINK" class="xmas__cta">
          {{ $t('christmas.cta') }}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </RouterLink>
      </div>

      <!-- Le taux, en grand : le seul chiffre que la cliente retient. -->
      <div class="xmas__badge" aria-hidden="true">
        <span class="xmas__badge-upto">{{ $t('christmas.upTo') }}</span>
        <span class="xmas__badge-rate">{{ $t('christmas.rate') }}</span>
      </div>

    </div>
  </section>
</template>

<script setup>
import { h } from 'vue'
import { RouterLink } from 'vue-router'

/** Étoile dorée de l'accroche, en ligne plutôt qu'un fichier d'un seul chemin. */
const Sparkle = () => h('svg', { class: 'xmas__star', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [
  h('path', { d: 'M12 2.6l2.6 6.1 6.6.6-5 4.3 1.5 6.4L12 16.6 6.3 20l1.5-6.4-5-4.3 6.6-.6z' }),
])

/** Les articles remisés, pas le catalogue entier. */
const SHOP_LINK = { path: '/products', query: { promo: 1 } }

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
   et le ruban. */
.xmas {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(60% 80% at 15% 10%, rgba(255, 255, 255, 0.55) 0%, transparent 55%),
    radial-gradient(70% 90% at 88% 95%, rgba(243, 201, 139, 0.28) 0%, transparent 60%),
    linear-gradient(125deg, #fde3ec 0%, #f9c3d6 40%, #f2a8c4 72%, #e98ab0 100%);
  color: #7d0c38;
}

.xmas__inner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(130px, 22%, 210px);
  align-items: center;
  gap: clamp(var(--space-6), 5vw, var(--space-12));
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
  color: #c08a2e;
}
.xmas__star { width: 15px; height: 15px; fill: #e0b254; }

.xmas__title { margin: var(--space-2) 0 0; line-height: 1; }
.xmas__title-main {
  display: block;
  font-family: var(--font-display);
  font-size: clamp(1.5rem, 3.4vw, 2.2rem);
  font-weight: 600;
}
.xmas__title-script {
  display: block;
  margin-top: -0.04em;
  font-family: var(--font-script);
  font-size: clamp(2.3rem, 5.6vw, 3.7rem);
  font-weight: 600;
  color: #b3123f;
}

.xmas__lead {
  max-width: 48ch;
  margin: var(--space-4) 0 0;
  font-size: clamp(0.9375rem, 1.6vw, 1.0625rem);
  line-height: 1.65;
  color: #8a3356;
}
.xmas__rate { color: #b3123f; font-weight: 700; white-space: nowrap; }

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

/* ══ Pastille ══ */
.xmas__badge {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border: 2px dashed rgba(224, 178, 84, 0.8);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.6);
  text-align: center;
  line-height: 1.1;
}
.xmas__badge-upto {
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #c08a2e;
}
.xmas__badge-rate {
  font-family: var(--font-display);
  font-weight: 700;
  line-height: 1;
  color: #b3123f;
}
.xmas__badge-rate { font-size: clamp(1.8rem, 4.2vw, 2.7rem); }

/* ══ Mobile ══ */
@media (max-width: 820px) {
  .xmas__inner {
    grid-template-columns: 1fr;
    gap: var(--space-5);
    padding-top: var(--space-10);
    padding-bottom: var(--space-10);
  }
  .xmas__badge { order: -1; width: 112px; justify-self: start; }
}
</style>
