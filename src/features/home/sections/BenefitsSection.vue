<template>
  <section class="benefits-section">
    <div class="container">
      <!--
        Une carte blanche posée sur le fond, et non une bande pleine largeur :
        elle tient le groupe ensemble et le détache de la section du dessus.
      -->
      <div class="benefits-card" v-apparait.enfants>
        <div v-for="b in items" :key="b.title" class="benefit">
          <div class="benefit__icon" v-html="b.icon"></div>
          <div class="benefit__body">
            <p class="benefit__title">{{ b.title }}</p>
            <p class="benefit__desc">{{ b.desc }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
defineProps({
  items: { type: Array, required: true },
});
</script>

<style scoped>
.benefits-section {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border-light);
  padding: var(--space-10) 0;
}

.benefits-card {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-5);
  padding: var(--space-6) var(--space-7);
  border-radius: var(--radius-lg);
  background: #fff;
  box-shadow: 0 10px 30px rgba(87, 8, 38, 0.06);
}

/* Un filet entre les colonnes plutôt qu'autour de chacune : il sépare sans
   découper la carte en quatre boîtes. */
.benefit + .benefit {
  border-left: 1px solid var(--color-border-light);
  padding-left: var(--space-5);
}

/* Icône à gauche, texte à droite, aligné à gauche : la colonne de titres se
   lit alors d'un seul balayage vertical. Centré, l'œil devait repartir du
   milieu à chaque bloc. */
.benefit {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  text-align: left;
}

.benefit__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--rose-50);
  color: var(--color-primary);
}

.benefit__body { min-width: 0; }

/*
 * `p` et non `h3`, et en sans : la règle globale met les titres en Cormorant
 * Garamond, dont la hauteur d'x est bien plus faible que celle du texte
 * courant. À 14 px contre 13 px, le titre PARAISSAIT plus petit que le
 * paragraphe qu'il annonçait — les chiffres disaient l'inverse, mais c'est
 * l'œil qui juge une hiérarchie.
 *
 * Ce bloc n'est pas un titre de section, c'est une étiquette : la sans grasse
 * y est plus juste que la serif, et elle règle l'écart d'un coup.
 */
.benefit__title {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--gray-800);
}

/*
 * gray-500 et non gray-400 : l'ancien (#9e9896 sur blanc) tombait à 2,8:1,
 * sous le minimum lisible de 4,5:1.
 */
.benefit__desc {
  margin: 4px 0 0;
  font-size: 0.8125rem;
  line-height: 1.5;
  color: var(--gray-500);
}

@media (max-width: 1024px) {
  .benefits-card { grid-template-columns: repeat(2, 1fr); }
  /* Les filets ne valent qu'en ligne : sur deux colonnes, celui de la
     troisième carte pendrait dans le vide. */
  .benefit + .benefit { border-left: 0; padding-left: 0; }
}

@media (max-width: 560px) {
  .benefits-card {
    grid-template-columns: 1fr;
    padding: var(--space-5);
  }
}
</style>
