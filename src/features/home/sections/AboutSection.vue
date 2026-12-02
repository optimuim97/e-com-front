<template>
  <section class="about-section">
    <div class="container about-inner">

      <!-- Contenu gauche -->
      <div class="about-content">
        <span class="eyebrow animate-fade-up">{{ $t('about.eyebrow') }}</span>
        <h2 class="display-md about-title animate-fade-up animate-fade-up-delay-1">
          {{ $t('about.title', { shopName }) }}
        </h2>
        <p class="about-desc animate-fade-up animate-fade-up-delay-2">{{ tagline }}</p>

        <ul class="about-promises animate-fade-up animate-fade-up-delay-3">
          <li v-for="p in promises" :key="p" class="promise-item">
            <span class="promise-check" aria-hidden="true">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
            <span class="promise-text">{{ p }}</span>
          </li>
        </ul>

        <RouterLink to="/a-propos" class="about-link animate-fade-up animate-fade-up-delay-4">
          {{ $t('about.storyLink') }}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </RouterLink>
      </div>

      <!-- Chiffres à droite -->
      <dl class="stats-grid">
        <div v-for="s in stats" :key="s.label" class="stat">
          <dt class="stat__label">
            <span class="stat__dot" aria-hidden="true"></span>{{ s.label }}
          </dt>
          <dd class="stat__body">
            <span class="stat__value">{{ s.value }}</span>
            <span v-if="s.note" class="stat__note">{{ s.note }}</span>
          </dd>
        </div>
      </dl>

    </div>
  </section>
</template>

<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  shopName: { type: String, required: true },
  tagline:  { type: String, required: true },
  promises: { type: Array,  required: true },
  /** @type {{ value: string|number, label: string, note?: string }[]} */
  stats:    { type: Array,  required: true },
})
</script>

<style scoped>
.about-section {
  padding: var(--space-20) 0;
  background: var(--color-surface);
}

.about-inner {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-16);
  align-items: center;
}

.about-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.about-title em {
  font-style: italic;
  color: var(--color-primary);
}

.about-desc {
  color: var(--gray-500);
  line-height: 1.75;
}

/* ══ Promesses ══ */
.about-promises {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

/*
 * La coche à côté du texte, et non au-dessus.
 *
 * Le `li` portait la classe `pr-item` alors que la feuille stylait
 * `.promise-item` : la mise en ligne ne s'appliquait pas, et la pastille
 * tombait sur sa propre ligne. Les deux noms sont désormais le même.
 *
 * `align-items: flex-start` et non `center` : sur une promesse qui passe à la
 * ligne, une coche centrée verticalement flotterait au milieu du bloc au lieu
 * de marquer son début.
 */
.promise-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
}

.promise-check {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  /* Cale la pastille sur la première ligne de texte plutôt que sur le haut
     de la boîte : sans ça, elle paraît monter d'un ou deux pixels. */
  margin-top: 1px;
  border-radius: 50%;
  background: var(--rose-100);
  color: var(--rose-600);
}

.promise-text {
  font-size: 0.9375rem;
  line-height: 1.5;
  color: var(--gray-700);
}

/* ══ Chiffres ══
   Étiquette au-dessus, filet, puis le nombre : le même ordre de lecture que
   sur une fiche de résultats. Les cartes encadrées calaient mal une valeur
   longue comme « 2 à 5 jours ouvrés », qui débordait sous son étiquette. */
.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-8) var(--space-6);
  margin: 0;
}

.stat__label {
  display: flex;
  align-items: center;
  gap: 7px;
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--color-border-light);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gray-500);
}

.stat__dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--color-primary);
  flex-shrink: 0;
}

.stat__body {
  margin: var(--space-3) 0 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/*
 * `clamp` plutôt qu'une taille fixe : « 4,9 » et « 2 à 5 jours ouvrés »
 * partagent ce style, et une taille unique faisait déborder la seconde de sa
 * colonne. Le nombre reste gros, la mention longue se range.
 */
.stat__value {
  font-family: var(--font-display);
  font-size: clamp(1.5rem, 2.4vw, 2.25rem);
  font-weight: 600;
  line-height: 1.1;
  color: var(--color-primary);
}

.stat__note {
  font-size: 0.8125rem;
  line-height: 1.5;
  color: var(--gray-500);
}

/* ══ Lien ══ */
.about-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--color-primary);
  text-decoration: none;
  margin-top: var(--space-2);
  transition: gap var(--transition-fast), opacity var(--transition-fast);
}
.about-link:hover {
  gap: var(--space-3);
  opacity: 0.8;
}

@media (max-width: 1024px) {
  .about-inner { grid-template-columns: 1fr; gap: var(--space-10); }
}

@media (max-width: 560px) {
  .stats-grid { gap: var(--space-6) var(--space-4); }
}
</style>
