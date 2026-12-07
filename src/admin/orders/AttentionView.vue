<template>
  <div class="admin-page att">
    <header class="page-header att-head">
      <div>
        <span class="eyebrow">Opérations</span>
        <h1 class="page-header__title">À traiter</h1>
        <p class="page-header__sub">
          Les commandes qui attendent une décision : un doublon à départager,
          une commande oubliée par l'extraction, une cliente à relancer.
          Choisissez un motif, ouvrez une commande à gauche, réglez-la à droite.
          Rien n'est envoyé ni annulé automatiquement.
        </p>
      </div>
      <div class="att-head__side">
        <span v-if="rafraichissement" class="att-sync">Mise à jour…</span>
        <button class="btn btn-outline btn-sm" :disabled="loading" @click="load()">
          {{ loading ? 'Chargement…' : 'Rafraîchir' }}
        </button>
      </div>
    </header>

    <p v-if="error" class="att-error">{{ error }}</p>

    <!--
      Un onglet par motif, avec son compteur.

      Les compteurs sont calculés ici et non repris de `counts` : une commande
      peut porter deux motifs, et « À relancer » en regroupe trois. Additionner
      les compteurs du serveur donnerait un badge plus grand que la liste qu'il
      annonce.

      Seuls les motifs qui ont quelque chose à montrer sont affichés : six
      pastilles dont quatre à zéro, ce sont quatre décisions à écarter avant
      d'arriver à la bonne.
    -->
    <div class="att-tabs" role="group" aria-label="Motifs">
      <button
        v-for="(onglet, i) in ongletsVisibles"
        :key="onglet.cle"
        type="button"
        class="att-tab"
        :style="{ '--i': i }"
        :class="{
          'att-tab--on': filtre === onglet.cle,
          'att-tab--vide': onglet.nombre === 0,
        }"
        :aria-pressed="filtre === onglet.cle"
        @click="filtre = onglet.cle"
      >
        {{ onglet.label }}
        <span class="att-tab__count">{{ onglet.nombre }}</span>
      </button>
    </div>

    <div class="att-split">
      <!-- ══ Zone liste ══ -->
      <section class="att-panel att-liste" aria-label="File à traiter">
        <div class="att-toolbar">
          <label class="att-search">
            <span class="sr-only">Rechercher dans la file</span>
            <input
              v-model="recherche"
              type="search"
              class="att-search__input"
              placeholder="Numéro, cliente, téléphone…"
            >
          </label>

          <div class="att-sort" role="group" aria-label="Trier">
            <button
              type="button"
              class="att-sort__btn"
              :class="{ 'att-sort__btn--on': tri === 'urgence' }"
              title="Les critiques d'abord, puis le délai dépassé depuis le plus longtemps"
              @click="tri = 'urgence'"
            >Urgence</button>
            <button
              type="button"
              class="att-sort__btn"
              :class="{ 'att-sort__btn--on': tri === 'date' }"
              title="La commande la plus ancienne d'abord"
              @click="tri = 'date'"
            >Date</button>
          </div>
        </div>

        <!-- Chargement : des cartes grises plutôt qu'une roue, pour que la mise
             en page ne saute pas quand les vraies arrivent. -->
        <div v-if="loading" class="att-cards" aria-busy="true">
          <div v-for="n in 5" :key="n" class="att-skel">
            <span class="att-skel__line att-skel__line--court"></span>
            <span class="att-skel__line"></span>
            <span class="att-skel__line att-skel__line--court"></span>
          </div>
        </div>

        <!-- Le bon état de cet écran est d'être vide. -->
        <div v-else-if="fileEntierementVide" class="att-vide">
          <strong>Rien à traiter.</strong>
          <p>
            Aucune commande ne dépasse son délai et aucun doublon n'est
            suspecté. C'est l'état normal de cet écran.
          </p>
        </div>

        <!-- ── Doublons : la carte est un groupe, pas une commande ── -->
        <div v-else-if="filtre === 'doublons'" class="att-cards">
          <p v-if="!doublonsFiltres.length" class="att-rien">
            Aucun doublon ne correspond à cette recherche.
          </p>

          <!-- La consigne une fois en tête de liste, pas sur chacune des vingt cartes. -->
          <p v-else class="att-consigne">
            Même cliente, même panier. Gardez-en une, annulez celle qui est en
            trop : l'annulation remet les articles en stock. Passée l'extraction
            du soir, les deux colis sont partis.
          </p>

          <article
            v-for="(groupe, i) in doublonsFiltres"
            :key="groupe.cle"
            class="att-card"
            :style="{ '--i': i }"
          >
            <span class="att-card__bande att-card__bande--critical"></span>

            <div class="att-card__corps">
              <div class="att-dup__client">
                <strong>{{ groupe.customer.name }}</strong>
                <span v-if="groupe.customer.phone">{{ groupe.customer.phone }}</span>
              </div>
              <p class="att-dup__quoi">
                Même panier, {{ groupe.orders.length }} fois ·
                dernière le {{ quand(groupe.latest) }}
              </p>

              <div class="att-dup__orders">
                <button
                  v-for="(commande, rang) in groupe.orders"
                  :key="commande.id"
                  type="button"
                  class="att-dup__order"
                  :class="{
                    'att-dup__order--extra': rang > 0,
                    'att-dup__order--on': selection === commande.id,
                  }"
                  @click="ouvrir(commande.id)"
                  @mouseenter="survoler(commande.id)"
                  @mouseleave="quitter"
                  @focus="precharger(commande.id)"
                >
                  <span class="att-dup__num">
                    <strong>{{ commande.number }}</strong>
                    <span class="att-dup__tag">{{ rang === 0 ? 'La plus ancienne' : 'Doublon ?' }}</span>
                  </span>
                  <span class="att-dup__meta">{{ quand(commande.created_at) }} · {{ commande.status_label }}</span>
                  <span class="att-dup__items">
                    <span v-for="(article, j) in commande.items" :key="j">
                      {{ article.quantity }} × {{ article.name }}
                    </span>
                  </span>
                  <span class="att-dup__total">{{ prix(commande.total) }}</span>
                </button>
              </div>
            </div>
          </article>
        </div>

        <!-- ── Les autres motifs : une carte par commande ── -->
        <div
          v-else
          class="att-cards"
          @keydown.down.prevent="deplacer(1)"
          @keydown.up.prevent="deplacer(-1)"
        >
          <p v-if="!lignes.length" class="att-rien">
            {{ recherche ? 'Aucune commande ne correspond à cette recherche.' : 'Plus rien sous ce motif.' }}
          </p>

          <!--
            Le survol lance déjà le chargement du détail : le temps que la
            main finisse de viser, la réponse est là et le clic n'attend plus.
          -->
          <button
            v-for="(ligne, i) in affichees"
            :id="`att-card-${ligne.order.id}`"
            :key="ligne.order.id"
            type="button"
            class="att-card att-card--cliquable"
            :style="{ '--i': i }"
            :class="{ 'att-card--on': selection === ligne.order.id }"
            @click="ouvrir(ligne.order.id)"
            @mouseenter="survoler(ligne.order.id)"
            @mouseleave="quitter"
            @focus="precharger(ligne.order.id)"
          >
            <span class="att-card__bande" :class="`att-card__bande--${ligne.level}`"></span>

            <span class="att-card__corps">
              <span class="att-card__tete">
                <strong class="att-card__num">{{ ligne.order.number }}</strong>
                <span class="att-card__client">{{ ligne.order.customer?.name ?? '—' }}</span>
                <span class="att-card__age" :class="`att-card__age--${ligne.level}`">
                  {{ anciennete(ligne.since) }}
                </span>
              </span>

              <span class="att-card__meta">
                {{ quand(ligne.order.created_at) }}
                · {{ ligne.order.status_label }}
                <template v-if="ligne.order.destination">
                  · {{ DESTINATIONS[ligne.order.destination] ?? ligne.order.destination }}
                </template>
                · {{ ligne.order.items_count }} art.
                <template v-if="ligne.order.total !== null">· {{ prix(ligne.order.total) }}</template>
              </span>

              <!--
                L'étiquette courte, pas celle du serveur : le serveur renvoie
                une phrase (« Prête mais absente de l'extraction du 06/09. »),
                juste à sa place dans le panneau de droite, illisible en pastille.
                La phrase reste au survol.
              -->
              <span class="att-card__motifs">
                <span
                  v-for="r in ligne.attention"
                  :key="r.code"
                  class="att-chip"
                  :class="`att-chip--${r.level}`"
                  :title="infobulle(r)"
                >{{ MOTIFS[r.code] ?? r.code }}</span>
              </span>
            </span>

            <span v-if="ouverture === ligne.order.id" class="att-card__charge">Ouverture…</span>
          </button>

          <!--
            La file en compte neuf cents : les afficher toutes coûte une
            seconde de rendu pour une liste qu'on travaille par le haut.
          -->
          <button
            v-if="lignes.length > affichees.length"
            type="button"
            class="att-plus"
            @click="limite += PAR_PAGE"
          >
            Afficher {{ Math.min(PAR_PAGE, lignes.length - affichees.length) }} de plus
            <span>({{ lignes.length - affichees.length }} restantes)</span>
          </button>
        </div>
      </section>

      <!-- ══ Zone traitement ══ -->
      <aside v-if="large" class="att-panel att-trait" aria-label="Traitement">
        <div v-if="!choix" class="att-trait__vide">
          <div class="att-trait__icone" aria-hidden="true">←</div>
          <strong>Aucune commande sélectionnée.</strong>
          <p>
            Choisissez une commande dans la file : son détail et les gestes
            possibles s'affichent ici.
          </p>
        </div>

        <!--
          `:key` sur le choix : changer de commande reconstruit le panneau et
          rejoue son entrée. Sans cela, passer d'une carte à l'autre ne
          bougerait rien à droite et on douterait que le clic a porté.
        -->
        <div v-else :key="choix" class="att-trait__vue">
          <!--
            Ce qui est reproché à la commande.

            La fenêtre de traitement, en dessous, montre la commande ; elle ne
            sait rien du motif qui l'a amenée dans cette file. Les deux
            ensemble font la décision.

            L'en-tête est rempli depuis la file, avant même la réponse du
            serveur : le numéro, la cliente et les motifs, la file les a déjà.
          -->
          <div class="att-trait__tete" :class="{ 'att-trait__tete--ok': confirme }">
            <div class="att-trait__ident">
              <strong>{{ entete?.number }}</strong>
              <span>{{ nomClient(entete) }}</span>

              <span class="att-trait__actions">
                <!--
                  WhatsApp en premier et en plein : sur les neuf cents lignes
                  de cette file, presque toutes se règlent d'un message à la
                  cliente. C'est le geste le plus fréquent, il a le plus gros
                  bouton.
                -->
                <a
                  v-if="lienWhatsapp(entete)"
                  :href="lienWhatsapp(entete)"
                  target="_blank"
                  rel="noopener"
                  class="att-trait__wa"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path
                      fill="currentColor"
                      d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.2 1.2-1.7 1.2-.5.1-1 .1-1.7-.2a11 11 0 0 1-5.8-5.1c-.5-.9-.5-1.7-.3-2.2.2-.5.7-1 1-1.1.2-.1.6-.1.8 0 .2.1.3.1.5.5l.6 1.4c.1.2.1.4 0 .6l-.4.5c-.1.2-.2.3 0 .6a8 8 0 0 0 3 2.6c.3.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.5.7c.3.2.4.3.4.5 0 .2 0 .4-.1.5Z"
                    />
                  </svg>
                  Écrire sur WhatsApp
                </a>
                <button
                  type="button"
                  class="att-trait__fermer"
                  aria-label="Fermer le traitement"
                  @click="fermer"
                >✕</button>
              </span>
            </div>

            <ul v-if="motifsSelection.length" class="att-trait__motifs">
              <li
                v-for="(r, i) in motifsSelection"
                :key="r.code"
                :style="{ '--i': i }"
                :class="`att-motif att-motif--${r.level}`"
              >
                <strong>{{ r.label }}</strong>
                <span v-if="r.since" class="att-motif__depuis">{{ anciennete(r.since) }}</span>
                <span class="att-motif__hint">{{ r.hint }}</span>
              </li>
            </ul>

            <!-- Départager un doublon demande les deux commandes sous les yeux. -->
            <div v-if="groupeSelection" class="att-trait__fratrie">
              <span class="att-trait__fratrie-titre">Même panier :</span>
              <button
                v-for="soeur in groupeSelection.orders"
                :key="soeur.id"
                type="button"
                class="att-trait__soeur"
                :class="{ 'att-trait__soeur--on': soeur.id === choix }"
                @click="ouvrir(soeur.id)"
                @mouseenter="survoler(soeur.id)"
                @mouseleave="quitter"
              >{{ soeur.number }} · {{ quand(soeur.created_at) }}</button>
            </div>

            <!--
              Ce que le formulaire ne sait pas dire : l'effet sur la file.

              Lui confirme son geste au-dessus de son bouton — « commande
              marquée comme payée ». Ici on dit la suite, et elle n'a que deux
              formes : le motif est réglé et la commande sort de la file, ou
              il tient et elle reste. Jamais les deux à la fois.
            -->
            <p
              v-if="resteDansLaFile"
              class="att-trait__ok"
              role="status"
              aria-live="polite"
            >
              <span class="att-trait__ok-coche" aria-hidden="true">✓</span>
              Enregistré. Le motif n'est pas réglé pour autant : la commande
              reste dans la file.
            </p>

            <p v-if="sortieDeFile" class="att-trait__sortie">
              Cette commande ne figure plus dans la file : le motif est réglé.
              <button type="button" class="btn btn-sm btn-primary" @click="suivante">
                Passer à la suivante
              </button>
            </p>
          </div>

          <div class="att-trait__corps">
            <OrderQuickActionModal
              v-if="aTraiter"
              :order="aTraiter"
              inline
              @close="fermer"
              @updated="majCommande"
            />

            <!--
              Le détail arrive : la place qu'il prendra est déjà tenue, à ses
              dimensions. Une roue qui tourne au milieu du vide laisse croire
              que rien n'est encore décidé.
            -->
            <div v-else class="att-trait__attente" aria-busy="true">
              <span class="att-skel__line att-skel__line--court"></span>
              <span class="att-skel__line"></span>
              <span class="att-skel__line"></span>
              <span class="att-skel__line att-skel__line--court"></span>
              <div class="att-trait__attente-bloc"></div>
              <span class="att-skel__line"></span>
              <span class="att-skel__line att-skel__line--court"></span>
            </div>
          </div>
        </div>
      </aside>
    </div>

    <!--
      Écran étroit : la fenêtre reprend le dessus.

      Deux panneaux côte à côte sur un téléphone ne donnent que deux colonnes
      illisibles. Le composant de traitement sait se présenter des deux façons
      (`inline`), et la file reste pleine largeur derrière.

      Téléportée hors de la page : la fenêtre ne doit pas hériter du contexte
      d'empilement des cartes.
    -->
    <Teleport v-if="!large" to="body">
      <OrderQuickActionModal
        v-if="aTraiter"
        :order="aTraiter"
        @close="fermer"
        @updated="majCommande"
      />
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import api from '@/api'
import OrderQuickActionModal from './OrderQuickActionModal.vue'

const DESTINATIONS = { abidjan: 'Abidjan', interior: 'Hors Abidjan', international: 'International' }

/**
 * Étiquettes courtes des motifs.
 *
 * Le serveur renvoie une phrase par motif — datée, et c'est ce qu'il faut
 * lire au moment de décider. En pastille, dans une liste, il faut deux mots.
 */
const MOTIFS = {
  to_call:           'À appeler',
  unpaid:            'Règlement attendu',
  cancel_suggested:  'Annulation à décider',
  fee_pending:       'Frais à fixer',
  missed_extraction: 'Oubliée à l\'extraction',
  late_delivery:     'Livraison en retard',
}

/** Cartes affichées d'un coup, puis par paquet. */
const PAR_PAGE = 50

/**
 * Les onglets, dans l'ordre où l'on s'en sert.
 *
 * Les doublons d'abord : c'est le seul motif où il reste quelque chose à
 * éviter — passée l'extraction du soir, deux colis sont sur la route.
 *
 * « À relancer » regroupe trois motifs qui se règlent du même geste, un
 * message à la cliente. Les deux derniers gardent leur onglet : regroupés, un
 * frais de livraison à fixer disparaîtrait derrière un appel à passer.
 */
const ONGLETS = [
  { cle: '',                  label: 'Tout' },
  { cle: 'doublons',          label: 'Probables doublons' },
  { cle: 'missed_extraction', label: 'Oubliée à l\'extraction', codes: ['missed_extraction'] },
  { cle: 'relancer',          label: 'À relancer',              codes: ['to_call', 'unpaid', 'cancel_suggested'] },
  { cle: 'fee_pending',       label: 'Frais à fixer',           codes: ['fee_pending'] },
  { cle: 'late_delivery',     label: 'Livraison en retard',     codes: ['late_delivery'] },
]

/** Ordre d'urgence des niveaux renvoyés par le serveur. */
const RANG = { critical: 0, warning: 1 }

const data       = ref([])
const duplicates = ref([])
const loading    = ref(true)
const rafraichissement = ref(false)
const error      = ref('')

const filtre    = ref('')
const recherche = ref('')
const tri       = ref('urgence')
const limite    = ref(PAR_PAGE)

/**
 * La commande choisie — et, séparément, son détail.
 *
 * Deux états plutôt qu'un, pour que l'écran réponde au clic sans attendre le
 * serveur : `choix` est posé tout de suite, c'est lui qui allume la carte et
 * remplit l'en-tête du panneau avec ce que la file sait déjà (numéro,
 * cliente, motifs). `aTraiter` n'arrive qu'avec le détail, et seul le
 * formulaire de traitement l'attend.
 */
const choix     = ref(null)
const aTraiter  = ref(null)
const ouverture = ref(null)
/** La commande ouverte venait-elle de la file ? Voir `sortieDeFile`. */
const venaitDeLaFile = ref(false)

/**
 * Les détails déjà chargés, et ceux en route.
 *
 * Le survol d'une carte lance sa requête : le temps que la main finisse de
 * viser et que le doigt descende, la réponse est là. Hors du système réactif
 * — rien ici n'est affiché, c'est une réserve.
 *
 * Vidés à chaque rechargement de la file : après un traitement, un détail
 * gardé en mémoire montrerait l'état d'avant.
 */
const cache = new Map()
const enVol = new Map()
let minuteurSurvol = null

/** Quelque chose vient d'être enregistré sur la commande ouverte. */
const confirme = ref(false)
let minuteurConfirme = null

/** Deux panneaux à partir de cette largeur, une fenêtre en dessous. */
const requete = window.matchMedia('(min-width: 1024px)')
const large   = ref(requete.matches)
const suivreLargeur = (e) => { large.value = e.matches }

const selection = computed(() => choix.value)

/**
 * Le résumé de la commande choisie, pris dans la file.
 *
 * C'est de quoi remplir l'en-tête du panneau à l'instant du clic. Il vient de
 * la file ou d'un groupe de doublons : on peut ouvrir une commande depuis
 * l'un comme depuis l'autre.
 */
const apercu = computed(() => {
  if (!choix.value) return null

  const ligne = data.value.find(l => l.order.id === choix.value)
  if (ligne) return ligne.order

  for (const groupe of duplicates.value) {
    const trouvee = groupe.orders.find(o => o.id === choix.value)
    if (trouvee) return trouvee
  }

  return null
})

/** Ce que montre l'en-tête : le détail s'il est arrivé, le résumé en attendant. */
const entete = computed(() => aTraiter.value ?? apercu.value)

const fileEntierementVide = computed(() => !data.value.length && !duplicates.value.length)

const onglets = computed(() => ONGLETS.map(onglet => ({
  ...onglet,
  nombre: onglet.cle === 'doublons'
    ? duplicates.value.length
    : onglet.codes
      ? data.value.filter(ligne => porte(ligne, onglet.codes)).length
      : data.value.length,
})))

/**
 * Les onglets qui ont quelque chose à montrer.
 *
 * Moins de choix, une décision plus rapide : un motif à zéro n'est pas un
 * choix, c'est une case à lire pour rien. « Tout » et l'onglet courant
 * restent toujours là — l'un pour revenir, l'autre pour ne pas disparaître
 * sous les doigts quand on vient d'en vider la file.
 */
const ongletsVisibles = computed(() => onglets.value.filter(onglet =>
  onglet.nombre > 0 || onglet.cle === '' || onglet.cle === filtre.value))

const ongletActif = computed(() =>
  onglets.value.find(onglet => onglet.cle === filtre.value) ?? onglets.value[0])

/** Les lignes de la file : filtrées par motif, puis par recherche, puis triées. */
const lignes = computed(() => {
  const codes = ongletActif.value.codes
  let liste = codes ? data.value.filter(ligne => porte(ligne, codes)) : data.value

  const terme = recherche.value.trim().toLowerCase()
  if (terme) liste = liste.filter(ligne => texteDe(ligne).includes(terme))

  return [...liste].sort(tri.value === 'date' ? parDate : parUrgence)
})

const affichees = computed(() => lignes.value.slice(0, limite.value))

// Changer de motif, de tri ou de recherche remet la liste à son premier paquet.
watch([filtre, recherche, tri], () => { limite.value = PAR_PAGE })

/**
 * Le motif et le tri de la dernière fois sont rouverts.
 *
 * Cet écran se consulte plusieurs fois par jour, et presque toujours sur le
 * même motif — celui dont on a la charge. Le ramener sur « Tout » à chaque
 * visite, c'est le même réglage à refaire chaque matin.
 */
const MEMOIRE = 'att:vue'

watch([filtre, tri], ([motif, ordre]) => {
  try {
    localStorage.setItem(MEMOIRE, JSON.stringify({ filtre: motif, tri: ordre }))
  } catch {
    // Navigation privée, quota : la mémoire est un confort, pas une fonction.
  }
})

function relireMemoire() {
  try {
    const garde = JSON.parse(localStorage.getItem(MEMOIRE) ?? 'null')
    if (!garde) return

    // Repris seulement si la valeur existe encore : les motifs peuvent bouger.
    if (ONGLETS.some(onglet => onglet.cle === garde.filtre)) filtre.value = garde.filtre
    if (['urgence', 'date'].includes(garde.tri)) tri.value = garde.tri
  } catch {
    // Contenu illisible : la vue par défaut fait l'affaire.
  }
}

const doublonsFiltres = computed(() => {
  const terme = recherche.value.trim().toLowerCase()
  if (!terme) return duplicates.value

  return duplicates.value.filter(groupe => [
    groupe.customer?.name,
    groupe.customer?.phone,
    ...groupe.orders.map(o => o.number),
  ].filter(Boolean).join(' ').toLowerCase().includes(terme))
})

/** Les motifs de la commande ouverte, repris de la file. */
const motifsSelection = computed(() => {
  const ligne = data.value.find(l => l.order.id === selection.value)
  return ligne ? ligne.attention : []
})

/** Le groupe de doublons auquel appartient la commande ouverte, s'il y en a un. */
const groupeSelection = computed(() =>
  duplicates.value.find(groupe => groupe.orders.some(o => o.id === selection.value)) ?? null)

/**
 * La commande ouverte a quitté la file.
 *
 * C'est le signe que le traitement a porté : le motif ne s'applique plus. Le
 * panneau reste ouvert — fixer des frais puis prévenir la cliente est un même
 * geste en deux temps — mais sa carte n'est plus à gauche, et sans un mot on
 * croirait l'avoir perdue.
 */
const sortieDeFile = computed(() => venaitDeLaFile.value
  && !loading.value
  && !data.value.some(ligne => ligne.order.id === selection.value))

/**
 * L'inverse : enregistré, mais la commande est toujours là.
 *
 * C'est le cas le plus courant et le plus silencieux — fixer les frais d'une
 * commande oubliée par l'extraction ne règle pas l'oubli. Le formulaire, lui,
 * confirme son geste et s'arrête là ; sans ce mot, on croirait la file en
 * retard d'un rafraîchissement.
 */
const resteDansLaFile = computed(() => confirme.value
  && venaitDeLaFile.value
  && !loading.value
  && !rafraichissement.value
  && data.value.some(ligne => ligne.order.id === selection.value))

function porte(ligne, codes) {
  return ligne.attention.some(r => codes.includes(r.code))
}

/** La phrase du serveur, gardée au survol de la pastille. */
function infobulle(motif) {
  return [motif.label, motif.hint].filter(Boolean).join(' ')
}

function texteDe(ligne) {
  const o = ligne.order
  return `${o.number} ${o.customer?.name ?? ''} ${o.customer?.phone ?? ''}`.toLowerCase()
}

/** Les critiques d'abord, puis le délai dépassé depuis le plus longtemps. */
function parUrgence(a, b) {
  const ecart = (RANG[a.level] ?? 2) - (RANG[b.level] ?? 2)
  if (ecart !== 0) return ecart

  return new Date(a.since ?? a.order.created_at) - new Date(b.since ?? b.order.created_at)
}

/** La plus ancienne d'abord : c'est elle qui attend depuis le plus longtemps. */
function parDate(a, b) {
  return new Date(a.order.created_at) - new Date(b.order.created_at)
}

/**
 * Recharge la file.
 *
 * En mode silencieux, le chargement ne remplace pas la liste par des cartes
 * grises : c'est ce qui se passe après un traitement, le panneau de droite est
 * ouvert et l'agente n'a pas à voir la file clignoter à côté.
 */
async function load({ silencieux = false } = {}) {
  if (silencieux) rafraichissement.value = true
  else loading.value = true
  error.value = ''

  try {
    // Les deux listes ensemble : l'écran n'a de sens qu'entier.
    const [file, doublons] = await Promise.all([
      api.get('/admin/orders/attention'),
      api.get('/admin/orders/duplicates'),
    ])

    data.value = file.data.data ?? []
    // Les groupes n'ont pas d'identifiant : la clé vient des commandes.
    duplicates.value = (doublons.data.data ?? []).map(groupe => ({
      ...groupe,
      cle: groupe.orders.map(o => o.id).join('-'),
    }))

    // La file vient de changer : les détails gardés en réserve datent d'avant.
    cache.clear()
  } catch (e) {
    error.value = e.response?.data?.message ?? 'Chargement impossible.'
  } finally {
    loading.value = false
    rafraichissement.value = false
  }
}

/**
 * Va chercher le détail d'une commande, et le garde.
 *
 * La file n'en porte qu'un résumé — numéro, cliente, statut, nombre
 * d'articles. Le panneau a besoin du reste (lignes, règlement, frais à fixer)
 * pour savoir ce qu'il peut proposer.
 */
function precharger(id) {
  if (cache.has(id)) return Promise.resolve(cache.get(id))
  // La requête lancée au survol est rendue au clic qui la rattrape, plutôt
  // qu'une deuxième requête — ou qu'un « impossible d'ouvrir » imaginaire.
  if (enVol.has(id)) return enVol.get(id)

  const promesse = api.get(`/admin/orders/${id}`)
    // Pas `data` : ce nom est déjà celui de la file, plus haut dans ce fichier.
    .then((reponse) => {
      const commande = reponse.data.data ?? reponse.data
      cache.set(id, commande)
      return commande
    })
    // Un préchargement qui échoue ne dit rien : c'est l'ouverture qui parle.
    .catch(() => null)
    .finally(() => { enVol.delete(id) })

  enVol.set(id, promesse)
  return promesse
}

/**
 * Survol d'une carte : on précharge, après un court délai.
 *
 * Sans le délai, promener la souris en travers de la liste lancerait une
 * requête par carte traversée. Cent cinquante millisecondes, c'est la
 * différence entre viser une carte et passer dessus.
 */
function survoler(id) {
  clearTimeout(minuteurSurvol)
  minuteurSurvol = setTimeout(() => precharger(id), 150)
}

function quitter() {
  clearTimeout(minuteurSurvol)
}

/**
 * Ouvre une commande dans le panneau de traitement.
 *
 * Le choix est posé avant toute requête : la carte s'allume, l'en-tête du
 * panneau se remplit depuis la file. Si le détail est déjà en réserve — c'est
 * le cas dès qu'on a survolé la carte — il n'y a pas d'attente du tout.
 */
async function ouvrir(id) {
  choix.value = id
  error.value = ''
  venaitDeLaFile.value = data.value.some(ligne => ligne.order.id === id)
  confirme.value = false

  const connu = cache.get(id)
  if (connu) {
    aTraiter.value = connu
    return
  }

  aTraiter.value  = null
  ouverture.value = id

  const commande = await precharger(id)
  if (ouverture.value === id) ouverture.value = null

  // Une autre carte a pu être cliquée pendant la requête : le dernier choix
  // commande, pas la dernière réponse arrivée.
  if (choix.value !== id) return

  if (commande) aTraiter.value = commande
  else error.value = "Cette commande n'a pas pu être ouverte."
}

function fermer() {
  choix.value    = null
  aTraiter.value = null
  confirme.value = false
  venaitDeLaFile.value = false
}

/** Passe à la commande suivante de la file affichée. */
function suivante() {
  const index = lignes.value.findIndex(ligne => ligne.order.id === selection.value)
  const prochaine = lignes.value[index + 1] ?? lignes.value[0]

  if (!prochaine) {
    fermer()
    return
  }

  ouvrir(prochaine.order.id)
}

/**
 * Déplace le focus d'une carte à l'autre, sans ouvrir.
 *
 * Les flèches parcourent la file ; c'est Entrée qui ouvre. Ouvrir au passage
 * de la flèche lancerait une requête par touche, et une touche maintenue en
 * lancerait trente.
 */
function deplacer(pas) {
  const ids = affichees.value.map(ligne => ligne.order.id)
  if (!ids.length) return

  const actif = document.activeElement?.id?.replace('att-card-', '')
  const index = ids.indexOf(Number(actif))
  const cible = index === -1
    ? ids[0]
    : ids[Math.min(ids.length - 1, Math.max(0, index + pas))]

  document.getElementById(`att-card-${cible}`)?.focus()
}

/**
 * Une commande vient de changer.
 *
 * Le panneau reste sur ce qui a été enregistré ; la file se recompte à côté,
 * un motif réglé doit en sortir.
 */
function majCommande(maj) {
  if (aTraiter.value?.id === maj.id) {
    aTraiter.value = { ...aTraiter.value, ...maj }
    cache.set(maj.id, aTraiter.value)
  }

  confirmer()
  load({ silencieux: true })
}

/**
 * Marque qu'un enregistrement vient d'avoir lieu, pour quelques secondes.
 *
 * Le formulaire dit déjà ce qu'il a fait, au-dessus de son bouton. Ce que lui
 * ne sait pas dire, c'est si la file en a tenu compte : c'est tout ce que
 * `confirme` sert à afficher, et ça ne vaut que le temps du rechargement et
 * d'un regard.
 */
function confirmer() {
  confirme.value = true
  clearTimeout(minuteurConfirme)
  minuteurConfirme = setTimeout(() => { confirme.value = false }, 6000)
}

/**
 * Le nom de la cliente, sur le détail comme sur le résumé de la file.
 *
 * Les deux ne portent pas la même chose : le détail a l'adresse de livraison,
 * le résumé un `customer` déjà composé par le serveur.
 */
function nomClient(order) {
  if (!order) return '—'

  const adresse = order.shipping_address ?? {}
  return [adresse.first_name, adresse.last_name].filter(Boolean).join(' ')
    || order.customer?.name
    || order.user?.name
    || '—'
}

/** Depuis quand le délai est dépassé — c'est l'ancienneté qui fait agir. */
function anciennete(since) {
  if (!since) return ''

  const heures = Math.max(0, Math.round((Date.now() - new Date(since)) / 3600000))
  if (heures < 24) return `depuis ${heures} h`

  return `depuis ${Math.round(heures / 24)} j`
}

/** Date courte d'une commande : le jour et l'heure suffisent à trancher. */
function quand(valeur) {
  if (!valeur) return ''

  return new Date(valeur).toLocaleString('fr-FR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

function prix(valeur) {
  if (valeur === null || valeur === undefined) return '—'

  return new Intl.NumberFormat('fr-FR', {
    style: 'currency', currency: 'XOF', minimumFractionDigits: 0,
  }).format(Number(valeur))
}

/**
 * Le numéro de la cliente, prêt à appeler sur WhatsApp. Presque tous ces
 * motifs se règlent par un message : autant l'avoir sous la main.
 */
function lienWhatsapp(order) {
  if (!order) return null

  const brut = order.shipping_address?.phone ?? order.customer?.phone ?? order.user?.phone ?? ''
  const numero = String(brut).replace(/\D/g, '')
  if (!numero) return null

  return `https://wa.me/${numero.startsWith('225') ? numero : '225' + numero.replace(/^0+/, '')}`
}

onMounted(() => {
  relireMemoire()
  load()
  requete.addEventListener('change', suivreLargeur)
})

onBeforeUnmount(() => {
  requete.removeEventListener('change', suivreLargeur)
  clearTimeout(minuteurSurvol)
  clearTimeout(minuteurConfirme)
})
</script>

<style scoped>
/*
  L'écran occupe la hauteur du cadre d'administration et ne la dépasse pas :
  chaque panneau défile pour son compte. Une file de huit cents commandes qui
  pousse la page vers le bas emmènerait le panneau de traitement avec elle.
*/
.att {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 540px;
}

/*
  Entrer en sortant d'un flou.

  Un flou qui se résout se lit comme une mise au point : l'œil accompagne
  l'arrivée au lieu de la constater. Décalé d'un élément à l'autre, l'ensemble
  se présente dans un ordre — celui dans lequel on le lira.
*/
@keyframes att-flou {
  from { opacity: 0; filter: blur(7px); transform: translateY(4px); }
  to   { opacity: 1; filter: blur(0);   transform: none; }
}

.att-head { align-items: flex-start; }
.att-head__side { display: flex; align-items: center; gap: var(--space-3); }
.att-sync { font-size: 0.75rem; color: var(--gray-400); }

.att-error { margin: 0 0 var(--space-2); color: #b91c1c; font-size: 0.8125rem; }

/* ── Onglets ── */
.att-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: var(--space-4);
  flex-shrink: 0;
}
/*
  Assez hautes pour être visées sans ralentir.

  Une pastille de vingt-huit pixels de haut se pointe ; la même à trente-huit
  se frappe au passage. C'est le premier geste de l'écran, répété toute la
  journée : il doit coûter le moins possible.
*/
.att-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 16px;
  border: 1px solid var(--cream-300);
  border-radius: var(--radius-full);
  background: #fff;
  font-size: 0.8125rem;
  color: var(--gray-600);
  cursor: pointer;
  transition: border-color var(--transition-fast), color var(--transition-fast);
  animation: att-flou 380ms var(--ease-sortie) backwards;
  animation-delay: calc(var(--i, 0) * 70ms);
}
.att-tab:hover:not(:disabled) { border-color: var(--rose-300); color: var(--gray-800); }
.att-tab--on {
  border-color: var(--rose-400);
  background: var(--rose-50);
  color: var(--rose-600);
  font-weight: 600;
}
.att-tab--vide { color: var(--gray-400); cursor: default; }
.att-tab__count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: var(--radius-full);
  background: var(--cream-200);
  font-size: 0.6875rem;
  font-weight: 700;
  text-align: center;
}
.att-tab--on .att-tab__count { background: var(--rose-400); color: #fff; }

/* ── Deux panneaux : 60 / 40 ── */
.att-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: var(--space-4);
}
.att-panel {
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* ── Zone liste ── */
.att-toolbar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-bottom: var(--space-3);
  flex-shrink: 0;
}
.att-search { flex: 1; min-width: 0; }
.att-search__input {
  width: 100%;
  padding: 11px 15px;
  border: 1px solid var(--cream-300);
  border-radius: var(--radius-full);
  background: #fff;
  font: inherit;
  font-size: 0.8125rem;
  color: var(--gray-800);
}
.att-search__input:focus {
  outline: none;
  border-color: var(--rose-400);
  box-shadow: 0 0 0 3px rgba(232, 51, 109, 0.08);
}

.att-sort {
  display: inline-flex;
  flex-shrink: 0;
  border: 1px solid var(--cream-300);
  border-radius: var(--radius-full);
  background: #fff;
  overflow: hidden;
}
.att-sort__btn {
  min-height: 40px;
  padding: 0 15px;
  border: 0;
  background: none;
  font: inherit;
  font-size: 0.75rem;
  color: var(--gray-500);
  cursor: pointer;
}
.att-sort__btn--on { background: var(--cream-100); color: var(--gray-800); font-weight: 600; }

.att-cards {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: 2px 2px var(--space-4);
}

.att-consigne {
  flex-shrink: 0;
  margin: 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  background: #fff7f7;
  border: 1px solid #fecaca;
  font-size: 0.75rem;
  color: #9f1239;
  line-height: 1.5;
}

.att-rien {
  margin: var(--space-6) 0;
  text-align: center;
  font-size: 0.8125rem;
  color: var(--gray-500);
}

.att-plus {
  flex-shrink: 0;
  margin-top: var(--space-2);
  padding: 13px;
  border: 1px dashed var(--cream-300);
  border-radius: var(--radius-md);
  background: none;
  font: inherit;
  font-size: 0.75rem;
  color: var(--gray-600);
  cursor: pointer;
}
.att-plus:hover { border-color: var(--rose-300); color: var(--rose-600); }
.att-plus span { color: var(--gray-400); }

/*
  Cartes posées sur le fond, pas enfoncées dedans : une ombre courte suffit à
  les détacher. Pas de `.card` ici — son survol soulève la carte de deux
  pixels, ce qui fait tressauter une liste dense.
*/
.att-card {
  position: relative;
  display: flex;
  align-items: stretch;
  /* La liste est une colonne flex de hauteur bornée : sans cela, les cartes
     se compriment pour y tenir toutes et la file devient un paquet de traits. */
  flex-shrink: 0;
  width: 100%;
  padding: 0;
  border: 1px solid var(--cream-200);
  border-radius: var(--radius-md);
  background: #fff;
  box-shadow: var(--shadow-sm);
  font: inherit;
  color: inherit;
  text-align: left;
  overflow: hidden;
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast),
    transform 160ms var(--ease-sortie);
  /*
    La file se présente de haut en bas plutôt que d'apparaître d'un bloc : on
    voit où elle commence. Le décalage s'arrête à la onzième carte — au-delà,
    la dernière arriverait après qu'on a cliqué sur la première.
  */
  animation: att-entre 380ms var(--ease-sortie) backwards;
  animation-delay: calc(min(var(--i, 0), 11) * 70ms);
}
@keyframes att-entre {
  from { opacity: 0; transform: translateY(6px) scale(0.985); }
  to   { opacity: 1; transform: none; }
}
.att-card--cliquable { cursor: pointer; }
.att-card--cliquable:hover { border-color: var(--rose-300); box-shadow: var(--shadow-md); }
.att-card--cliquable:focus-visible {
  outline: none;
  border-color: var(--rose-400);
  box-shadow: 0 0 0 3px rgba(232, 51, 109, 0.12);
}
/*
  La carte ouverte à droite, repérable d'un coup d'œil dans la file.

  Elle grandit d'un pour cent et le panneau grandit avec elle, dans le même
  élan : c'est la carte qui s'ouvre, pas un panneau qui apparaît ailleurs.
*/
.att-card--on {
  border-color: var(--rose-500);
  background: #fffafb;
  box-shadow: 0 0 0 1px var(--rose-500), var(--shadow-md);
  transform: scale(1.012);
}

.att-card__bande { width: 3px; flex-shrink: 0; background: var(--cream-300); }
.att-card__bande--warning  { background: #f59e0b; }
.att-card__bande--critical { background: #dc2626; }

.att-card__corps {
  display: block;
  flex: 1;
  min-width: 0;
  padding: var(--space-3) var(--space-4);
}

.att-card__tete {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.att-card__num { font-size: 0.875rem; font-weight: 600; color: var(--gray-800); }
.att-card__client { font-size: 0.8125rem; color: var(--gray-600); }
.att-card__age {
  margin-left: auto;
  font-size: 0.75rem;
  color: var(--gray-400);
  white-space: nowrap;
}
.att-card__age--critical { color: #b91c1c; font-weight: 600; }

.att-card__meta {
  display: block;
  margin-top: 3px;
  font-size: 0.75rem;
  color: var(--gray-400);
}

.att-card__motifs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: var(--space-2);
}
.att-chip {
  padding: 2px 8px;
  border-radius: var(--radius-full);
  background: var(--cream-100);
  font-size: 0.6875rem;
  font-weight: 600;
  color: var(--gray-600);
}
.att-chip--warning  { background: #fef3c7; color: #92400e; }
.att-chip--critical { background: #fee2e2; color: #b91c1c; }

.att-card__charge {
  position: absolute;
  top: 6px;
  right: 10px;
  font-size: 0.6875rem;
  color: var(--rose-600);
}

/* ── Doublons ── */
.att-dup__client {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  font-size: 0.8125rem;
}
.att-dup__client strong { color: var(--gray-800); }
.att-dup__client span { color: var(--gray-500); }
.att-dup__quoi {
  margin: 3px 0 var(--space-3);
  font-size: 0.75rem;
  color: var(--gray-500);
  line-height: 1.5;
}

.att-dup__orders {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: var(--space-2);
}
.att-dup__order {
  display: block;
  width: 100%;
  padding: var(--space-3);
  border: 1px solid var(--cream-200);
  border-radius: var(--radius-sm);
  background: #fff;
  font: inherit;
  text-align: left;
  color: inherit;
  cursor: pointer;
}
.att-dup__order:hover { border-color: var(--rose-300); }
.att-dup__order--extra { background: #fff7f7; border-color: #fecaca; }
.att-dup__order--on { border-color: var(--rose-500); box-shadow: 0 0 0 1px var(--rose-500); }

.att-dup__num {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.att-dup__num strong { font-size: 0.8125rem; color: var(--gray-800); }
.att-dup__tag {
  padding: 1px 6px;
  border-radius: var(--radius-full);
  background: var(--cream-100);
  font-size: 0.625rem;
  font-weight: 600;
  color: var(--gray-600);
  white-space: nowrap;
}
.att-dup__order--extra .att-dup__tag { background: #fee2e2; color: #b91c1c; }

.att-dup__meta {
  display: block;
  margin: 2px 0 6px;
  font-size: 0.6875rem;
  color: var(--gray-400);
}
.att-dup__items {
  display: flex;
  flex-direction: column;
  font-size: 0.75rem;
  color: var(--gray-600);
}
.att-dup__total {
  display: block;
  margin-top: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--gray-700);
}

/* ── Cartes grises du chargement ── */
.att-skel {
  flex-shrink: 0;
  padding: var(--space-4);
  border: 1px solid var(--cream-200);
  border-radius: var(--radius-md);
  background: #fff;
}
.att-skel__line {
  display: block;
  height: 9px;
  margin-bottom: 8px;
  border-radius: var(--radius-full);
  background: var(--cream-200);
  animation: att-pulse 1.4s ease-in-out infinite;
}
.att-skel__line--court { width: 40%; }
.att-skel__line:last-child { margin-bottom: 0; }
@keyframes att-pulse {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0.45; }
}

.att-vide {
  padding: var(--space-8) var(--space-6);
  text-align: center;
  color: var(--gray-500);
}
.att-vide strong { display: block; margin-bottom: 4px; color: var(--gray-700); }
.att-vide p { margin: 0 auto; max-width: 46ch; font-size: 0.875rem; line-height: 1.6; }

/* ── Zone traitement ── */
.att-trait {
  border: 1px solid var(--cream-200);
  border-radius: var(--radius-md);
  background: #fff;
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

/*
  L'ouverture du panneau, en un seul geste.

  Trois choses à la fois, et c'est voulu : il grandit depuis la taille de la
  carte qu'on vient de cliquer, il se découvre de haut en bas derrière un
  masque — le regard descend avec lui, dans l'ordre où le panneau se lit —, et
  et il s'arrête net. Pas de rebond : un panneau qui dépasse avant de se
  poser se remarque, et ce qui se remarque dans un geste fait cent fois par
  jour finit par agacer. Rejoué à chaque changement de commande, parce que
  c'est la réponse au clic.
*/
.att-trait__vue {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  animation: att-ouvre var(--duree-dialogue) var(--ease-entree);
}
@keyframes att-ouvre {
  from {
    opacity: 0;
    transform: scale(0.965) translateX(10px);
    clip-path: inset(0 0 46% 0);
  }
  to {
    opacity: 1;
    transform: none;
    clip-path: inset(0 0 0 0);
  }
}

.att-trait__vide {
  margin: auto;
  padding: var(--space-6);
  text-align: center;
  color: var(--gray-500);
}
.att-trait__icone { margin-bottom: var(--space-2); font-size: 1.5rem; color: var(--cream-300); }
.att-trait__vide strong {
  display: block;
  margin-bottom: 4px;
  font-size: 0.875rem;
  color: var(--gray-700);
}
.att-trait__vide p { margin: 0 auto; max-width: 30ch; font-size: 0.8125rem; line-height: 1.6; }

.att-trait__tete {
  flex-shrink: 0;
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--cream-200);
  background: var(--cream-50);
}
.att-trait__ident {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
}
.att-trait__ident strong { font-size: 0.9375rem; color: var(--gray-800); }
.att-trait__ident span { font-size: 0.8125rem; color: var(--gray-600); }
.att-trait__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin-left: auto;
}
/*
  Le geste le plus fréquent de cet écran, donc le plus gros bouton.

  Sur les neuf cents lignes de cette file, l'immense majorité se règle d'un
  message à la cliente : l'appel à passer, le règlement attendu, le frais de
  livraison à confirmer, le doublon à faire trancher. Le reste du traitement
  est en dessous, dans le formulaire ; celui-ci est au-dessus, en vert, et il
  porte son nom.
*/
.att-trait__wa {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 38px;
  padding: 0 15px;
  border-radius: var(--radius-full);
  background: #0f7a5a;
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  box-shadow: 0 1px 2px rgba(15, 122, 90, 0.25);
  transition: background var(--transition-fast), transform var(--transition-fast),
    box-shadow var(--transition-fast);
}
.att-trait__wa svg { width: 17px; height: 17px; flex-shrink: 0; }
.att-trait__wa:hover {
  background: #0c6549;
  transform: translateY(-1px);
  box-shadow: 0 5px 12px rgba(15, 122, 90, 0.28);
}
.att-trait__wa:active { transform: translateY(0) scale(0.98); }

/* Dans l'angle du panneau : le coin se vise sans précision. */
.att-trait__fermer {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--cream-300);
  border-radius: 50%;
  background: transparent;
  font-size: 0.8125rem;
  color: var(--gray-500);
  cursor: pointer;
  transition: border-color var(--transition-fast), background var(--transition-fast),
    color var(--transition-fast);
}
.att-trait__fermer:hover { border-color: var(--rose-500); background: var(--rose-500); color: #fff; }

.att-trait__motifs { list-style: none; margin: var(--space-2) 0 0; padding: 0; }
/* Les motifs se posent après le panneau, l'un après l'autre : d'abord savoir
   quelle commande, ensuite ce qu'on lui reproche. */
.att-motif {
  padding: 6px 0 0;
  font-size: 0.8125rem;
  animation: att-flou 380ms var(--ease-sortie) backwards;
  animation-delay: calc(160ms + var(--i, 0) * 70ms);
}
.att-motif strong { font-weight: 600; }
.att-motif--warning strong  { color: #b45309; }
.att-motif--critical strong { color: #b91c1c; }
.att-motif__depuis { margin-left: 6px; font-size: 0.75rem; color: var(--gray-400); }
.att-motif__hint {
  display: block;
  font-size: 0.75rem;
  color: var(--gray-500);
  line-height: 1.5;
}

.att-trait__fratrie {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: var(--space-3);
  padding-top: var(--space-2);
  border-top: 1px dashed var(--cream-300);
}
.att-trait__fratrie-titre { font-size: 0.75rem; color: var(--gray-500); }
.att-trait__soeur {
  min-height: 30px;
  padding: 4px 11px;
  border: 1px solid var(--cream-300);
  border-radius: var(--radius-full);
  background: #fff;
  font: inherit;
  font-size: 0.6875rem;
  color: var(--gray-600);
  cursor: pointer;
}
.att-trait__soeur--on { border-color: var(--rose-400); background: var(--rose-50); color: var(--rose-600); }

.att-trait__sortie {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin: var(--space-3) 0 0;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  background: #ecfdf5;
  font-size: 0.75rem;
  color: #065f46;
}

/*
  « C'est enregistré. »

  Un formulaire qui ne répond rien se remplit deux fois : sans un mot, on
  cherche ce qui a changé, on ne trouve pas, on recommence. La pastille
  apparaît en dépassant un peu — ce sursaut est ce qui attire l'œil sans
  clignoter — puis s'efface d'elle-même. L'en-tête vire au vert une seconde,
  le temps que le regard revienne de la barre d'actions, en bas, vers le haut
  du panneau.
*/
.att-trait__ok {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin: var(--space-3) 0 0;
  padding: 7px 13px;
  border: 1px solid #a7f3d0;
  border-radius: var(--radius-full);
  background: #ecfdf5;
  font-size: 0.75rem;
  font-weight: 600;
  color: #065f46;
  animation: att-pose 260ms var(--ease-ressort);
}
.att-trait__ok-coche {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #10b981;
  color: #fff;
  font-size: 0.625rem;
}
@keyframes att-pose {
  from { opacity: 0; transform: scale(0.82); }
  to   { opacity: 1; transform: scale(1); }
}
.att-trait__tete--ok { animation: att-reussi 1.2s ease-out; }
@keyframes att-reussi {
  from { background: #ecfdf5; }
  to   { background: var(--cream-50); }
}

.att-trait__corps { flex: 1; min-height: 0; overflow-y: auto; }

/*
  La place du détail, tenue à ses dimensions pendant qu'il arrive.
  Une roue qui tourne au milieu du vide laisse croire que rien n'est décidé ;
  la forme du formulaire, elle, dit qu'il arrive et à quoi il ressemblera.
*/
.att-trait__attente { padding: var(--space-4); }
.att-trait__attente-bloc {
  height: 88px;
  margin: var(--space-3) 0;
  border-radius: var(--radius-md);
  background: var(--cream-100);
  animation: att-pulse 1.4s ease-in-out infinite;
}

/*
  Le panneau est deux fois plus étroit qu'une fenêtre : le récapitulatif passe
  en deux colonnes, et la barre d'actions reste au bas du panneau quand le
  formulaire défile.
*/
.att-trait :deep(.recap-grid) { grid-template-columns: repeat(2, 1fr); }
/* L'en-tête du composant répéterait le numéro de commande affiché juste
   au-dessus : le panneau a le sien, avec la cliente et les motifs. */
.att-trait :deep(.qa-header) { display: none; }
.att-trait :deep(.qa-panel) { border-left: 0; }
.att-trait :deep(.modal__footer) {
  position: sticky;
  bottom: 0;
  background: #fff;
  border-top: 1px solid var(--cream-200);
  /* Le formulaire passe dessous : sans cette ombre, un bouton coupé en deux
     par la barre ressemble à un défaut d'affichage. */
  box-shadow: 0 -6px 14px rgba(0, 0, 0, 0.05);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/*
  Le mouvement est un commentaire, jamais une information : qui le refuse doit
  avoir le même écran, aux mêmes endroits, immobile.
*/
@media (prefers-reduced-motion: reduce) {
  .att-tab,
  .att-card,
  .att-motif,
  .att-trait__vue,
  .att-trait__tete--ok,
  .att-trait__ok,
  .att-skel__line,
  .att-trait__attente-bloc {
    animation: none;
  }
  .att-card--on { transform: none; }
  .att-trait__wa:hover { transform: none; }
}

/* Un seul panneau : la file prend toute la largeur, la fenêtre revient. */
@media (max-width: 1023px) {
  .att { height: auto; min-height: 0; }
  .att-split { grid-template-columns: 1fr; }
  .att-cards { overflow: visible; }
}
</style>
