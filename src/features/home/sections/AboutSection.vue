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

      <!-- Chiffres à droite : quatre cartes, comme avant. -->
      <div class="stats-grid">
        <div v-for="s in stats" :key="s.label" class="stat-card card">
          <div class="stat-value">{{ s.value }}</div>
          <div class="stat-label">{{ s.label }}</div>
        </div>
      </div>

    </div>
  </section>
</template>

<script setup>
import { RouterLink } from 'vue-router'

defineProps({
  shopName: { type: String, required: true },
  tagline:  { type: String, required: true },
  promises: { type: Array,  required: true },
  /** @type {{ value: string|number, label: string }[]} */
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

/* ══ Chiffres ══ */
.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-4);
}

.stat-card {
  padding: var(--space-6);
  text-align: center;
}

/*
 * `clamp` plutôt qu'une taille fixe : « 100 % » et « 2 à 5 jours ouvrés »
 * partagent ce style. À 2 rem, la valeur longue débordait de sa carte et
 * passait sous son libellé.
 */
.stat-value {
  font-family: var(--font-display);
  font-size: clamp(1.375rem, 2.1vw, 2rem);
  font-weight: 600;
  line-height: 1.15;
  color: var(--color-primary);
  margin-bottom: var(--space-1);
}

/* gray-500 et non gray-400 : l'ancien tombait à 2,8:1 sur blanc, sous le
   minimum lisible de 4,5:1. */
.stat-label {
  font-size: 0.75rem;
  line-height: 1.4;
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
