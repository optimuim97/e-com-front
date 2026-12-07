<template>
  <!--
    Détail d'une commande, pensé pour être traité — pas lu.

    L'agent ouvre cet écran avec une question en tête : « qu'est-ce que je dois
    faire sur celle-ci ? » Tout est donc rangé par ce qu'il y a à faire, et non
    par nature de données. Trois décisions structurent la page :

      · une barre fixe qui ne bouge jamais d'une commande à l'autre — le
        numéro, le statut, le total, et l'action suivante au même pixel. Un
        agent qui en traite cinquante par jour ne doit pas rechercher son
        bouton à chaque fois ;
      · un fil d'avancement qui dit l'état complet du dossier en un coup
        d'œil : frais, règlement, paiement, suivi, expédition, livraison. Un
        clic sur un jalon amène à son contrôle ;
      · trois colonnes, pas six cartes empilées : le dossier tient dans
        l'écran, et seul le panneau d'actions défile, à l'intérieur de sa
        colonne.

    Ce qui a disparu : le statut, les frais de livraison et la notification
    étaient réglables à deux endroits différents. Deux contrôles pour une même
    valeur finissent par ne plus dire la même chose, et c'est le panneau de
    traitement rapide qui garde la main — il est le seul des deux à demander
    confirmation avant une annulation.

    Pas d'animation d'entrée ici, contrairement à la boutique : sur un écran
    ouvert cinquante fois par jour, une mise en scène devient une attente.
  -->
  <div class="od">
    <!-- ── Barre d'action, fixe ─────────────────────────────────────────── -->
    <header class="od-bar">
      <RouterLink :to="lienRetour" class="od-bar__retour" :title="libelleRetour">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="2" stroke-linecap="round">
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
        <span class="od-bar__retour-texte">{{ libelleRetour }}</span>
      </RouterLink>

      <div v-if="order" class="od-bar__identite">
        <strong class="od-bar__num">{{ order.number }}</strong>
        <span class="od-bar__date">{{ formatDate(order.created_at) }}</span>
      </div>

      <template v-if="order">
        <span :class="statusBadge(order.status)">
          {{ order.status_label ?? statusLabel(order.status) }}
        </span>

        <span class="od-bar__total" :class="{ 'od-bar__total--flou': order.shipping_fee_pending }">
          {{ formatPrice(order.total) }}
          <!-- Un total sans ses frais n'est pas un total : il ne doit pas être
               annoncé à la cliente, et l'agent doit le voir d'ici. -->
          <em v-if="order.shipping_fee_pending">hors frais</em>
        </span>

        <div class="od-bar__actions">
          <button
            v-if="prochaine"
            type="button"
            class="od-bar__cta"
            :class="{ 'od-bar__cta--bloquant': prochaine.bloquant }"
            @click="allerA(prochaine)"
          >
            {{ prochaine.action }}
          </button>
          <span v-else class="od-bar__rien">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            {{ libelleFin }}
          </span>

          <a
            v-if="clientWaLink"
            :href="clientWaLink"
            target="_blank"
            rel="noopener"
            class="od-bar__icone od-bar__icone--wa"
            title="Envoyer le récapitulatif à la cliente sur WhatsApp"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
          </a>

          <button
            type="button"
            class="od-bar__icone"
            :disabled="downloadingPdf"
            title="Télécharger la facture PDF"
            @click="downloadInvoice"
          >
            <svg v-if="!downloadingPdf" width="16" height="16" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a1 1 0 001 1h16a1 1 0 001-1v-3M3 7V4a1 1 0 011-1h4l2 3h8a1 1 0 011 1v3" />
            </svg>
            <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" class="od-tourne">
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
            </svg>
          </button>
        </div>
      </template>
    </header>

    <!-- ── Chargement ───────────────────────────────────────────────────── -->
    <!--
      Une ossature plutôt qu'un rouet : la page garde sa forme, donc rien ne
      saute quand la commande arrive. C'est aussi ce qui dit à l'agent qu'il
      est au bon endroit avant même que les données soient là.
    -->
    <div v-if="loading" class="od-grille od-grille--attente" aria-hidden="true">
      <div class="od-fil od-fil--attente"><span v-for="n in 6" :key="n" class="od-os od-os--puce"></span></div>
      <section class="card od-bloc"><span class="od-os" style="width:60%"></span><span class="od-os"></span><span class="od-os" style="width:80%"></span></section>
      <section class="card od-bloc"><span class="od-os" style="width:45%"></span><span class="od-os"></span><span class="od-os"></span><span class="od-os" style="width:70%"></span></section>
      <section class="card od-bloc"><span class="od-os" style="width:55%"></span><span class="od-os"></span><span class="od-os" style="width:85%"></span></section>
    </div>

    <template v-else-if="order">
      <!-- ── Fil d'avancement ───────────────────────────────────────────── -->
      <!--
        Six jalons, toujours les six, toujours dans cet ordre : c'est ce qui
        permet de lire l'état d'un dossier sans le lire. Un jalon qui
        apparaîtrait et disparaîtrait selon la commande obligerait à relire la
        rangée à chaque fois.

        Il n'y a volontairement pas de jalon « cliente prévenue » : rien ne
        l'enregistre côté serveur, et un ✓ qui ne repose sur aucun fait est
        pire qu'une absence — l'agent s'y fierait.
      -->
      <ol class="od-fil" :class="{ 'od-fil--clos': dossierClos }">
        <li
          v-for="(jalon, i) in jalons"
          :key="jalon.cle"
          class="od-jalon"
          :class="[`od-jalon--${jalon.etat}`, { 'od-jalon--vise': prochaine?.cle === jalon.cle }]"
        >
          <button type="button" class="od-jalon__btn" :disabled="!jalon.ancre" @click="allerA(jalon)">
            <span class="od-jalon__puce">
              <svg v-if="jalon.etat === 'fait'" width="11" height="11" viewBox="0 0 24 24" fill="none"
                   stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <template v-else>{{ i + 1 }}</template>
            </span>
            <span class="od-jalon__texte">
              <span class="od-jalon__nom">{{ jalon.nom }}</span>
              <span class="od-jalon__detail">{{ jalon.detail }}</span>
            </span>
          </button>
        </li>
      </ol>

      <!-- ── Le dossier, en trois colonnes ──────────────────────────────── -->
      <div class="od-grille">
        <!-- Colonne 1 : à qui et où -->
        <section class="card od-bloc">
          <h2 class="od-titre">Cliente &amp; livraison</h2>

          <div class="od-client">
            <strong>{{ nomCliente }}</strong>
            <a v-if="telCliente" :href="`tel:${telCliente}`" class="od-client__tel">{{ telCliente }}</a>
            <span v-else class="od-vide">Aucun téléphone</span>
            <span v-if="order.user?.email" class="od-client__mail">{{ order.user.email }}</span>
          </div>

          <address class="od-adresse">
            <template v-if="order.shipping_address?.address_line1">
              {{ order.shipping_address.address_line1 }}<br />
            </template>
            <template v-if="order.shipping_address?.address_line2">
              {{ order.shipping_address.address_line2 }}<br />
            </template>
            <template v-if="order.shipping_address?.commune">
              <span class="od-cle">Commune</span> {{ order.shipping_address.commune }}<br />
            </template>
            {{ order.shipping_address?.city
            }}<template v-if="order.shipping_address?.zip">, {{ order.shipping_address.zip }}</template>
            <template v-if="order.shipping_address?.country">
              · {{ countryName(order.shipping_address.country) }}
            </template>
            <template v-if="order.shipping_address?.landmark">
              <br /><span class="od-cle">Indication</span> {{ order.shipping_address.landmark }}
            </template>
          </address>

          <!-- Zone résolue, ou l'absence de zone — qui est une information. -->
          <div v-if="order.shipping_zone" class="od-zone">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                 stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
            </svg>
            <strong>{{ order.shipping_zone.name }}</strong>
            <span class="od-zone__groupe">{{ order.shipping_zone.group }}</span>
          </div>
          <div v-else class="od-zone od-zone--inconnue">
            <span>Zone non identifiée — frais à saisir à la main.</span>
          </div>

          <p v-if="order.delivery_estimate_text" class="od-estimation">
            {{ order.delivery_estimate_text }}
          </p>

          <p v-if="order.customer_note" class="od-note">
            <span class="od-cle">Mot de la cliente</span>
            {{ order.customer_note }}
          </p>
        </section>

        <!-- Colonne 2 : quoi, et combien -->
        <section class="card od-bloc">
          <h2 class="od-titre">
            Articles
            <span class="od-compte">{{ order.items?.length ?? 0 }}</span>
          </h2>

          <ul class="od-articles">
            <li v-for="item in order.items" :key="item.id" class="od-article">
              <img
                :src="item.product_image || REPLI_IMAGE"
                :alt="item.product_name"
                class="od-article__vignette"
                loading="lazy"
              />
              <span class="od-article__nom">
                {{ item.product_name }}
                <em v-if="item.variant_label">{{ item.variant_label }}</em>
                <span class="od-article__ref">
                  <code>{{ item.sku ?? "—" }}</code>
                  <span v-if="item.unit_price != null">{{ formatPrice(item.unit_price) }} l'unité</span>
                </span>
              </span>
              <span class="od-article__qte">×{{ item.quantity }}</span>
              <span class="od-article__prix">{{ formatPrice(item.unit_price * item.quantity) }}</span>
            </li>
          </ul>

          <dl class="od-totaux">
            <div><dt>Sous-total</dt><dd>{{ formatPrice(order.subtotal) }}</dd></div>
            <div v-if="Number(order.discount_amount) > 0" class="od-totaux__remise">
              <dt>Réduction<em v-if="order.coupon_code"> · {{ order.coupon_code }}</em></dt>
              <dd>-{{ formatPrice(order.discount_amount) }}</dd>
            </div>
            <div>
              <dt>Livraison</dt>
              <!-- Pas de gratuité dans ce métier : 0 veut dire « pas encore chiffré ». -->
              <dd v-if="Number(order.shipping_cost) > 0">{{ formatPrice(order.shipping_cost) }}</dd>
              <dd v-else><span class="badge badge-warning">à renseigner</span></dd>
            </div>
            <div class="od-totaux__final">
              <dt>Total</dt><dd>{{ formatPrice(order.total) }}</dd>
            </div>
          </dl>
        </section>

        <!-- Colonne 3 : ce qu'il y a à faire -->
        <div class="od-colonne-actions">
          <!--
            Mode de règlement : le seul contrôle que le panneau ne porte pas.
            Il n'apparaît que lorsqu'il y a vraiment une décision à prendre —
            une commande hors zone arrive sans moyen de paiement, et c'est
            l'agent qui tranche pour la cliente, donc elle doit en être
            avertie. Une fois fixé, le règlement se lit dans le panneau ; le
            rouvrir ici serait un troisième endroit pour une même valeur.
          -->
          <section
            v-if="reglementAFixer || reglementOuvert"
            ref="blocReglement"
            class="card od-bloc od-reglement"
            data-etape="reglement"
          >
            <h2 class="od-titre">Mode de règlement</h2>

            <p v-if="reglementAFixer" class="od-alerte">
              Aucun mode de règlement : cette commande a été passée hors zone.
              Renseignez les frais, puis choisissez comment la cliente règle.
            </p>

            <AppSelect
              ref="champReglement"
              v-model="editForm.payment_method"
              :options="paymentMethodOptions"
            />

            <label class="od-case">
              <input v-model="editForm.notify_client" type="checkbox" class="accent-rose-500" />
              Prévenir la cliente par WhatsApp (instructions de paiement incluses)
            </label>

            <button
              type="button"
              class="btn-primary od-bouton"
              :disabled="savingPayment || editForm.payment_method === (order.payment_method ?? '')"
              @click="savePaymentMethod"
            >
              {{ savingPayment ? "Enregistrement…" : "Enregistrer le règlement" }}
            </button>

            <p v-if="paymentMsg" class="od-msg" :class="paymentMsgError ? 'od-msg--ko' : 'od-msg--ok'">
              {{ paymentMsg }}
            </p>

            <!-- Repli manuel : WhatsApp a refusé l'envoi, l'agent transmet lui-même. -->
            <a
              v-if="notifyFallbackLink"
              :href="notifyFallbackLink"
              target="_blank"
              rel="noopener"
              class="od-lien-wa"
            >
              Envoyer moi-même le message sur WhatsApp
            </a>
          </section>

          <button
            v-else
            type="button"
            class="od-reglement-replie"
            @click="reglementOuvert = true"
          >
            Règlement : <strong>{{ paymentLabel(order.payment_method) }}</strong>
            <span>modifier</span>
          </button>

          <!-- Le panneau de traitement rapide : paiement, suivi, notification,
               statut et frais. C'est lui qui fait foi. -->
          <section ref="blocPanneau" class="card od-panneau">
            <OrderQuickActionModal :order="order" inline @updated="onOrderUpdated" />
            <p v-if="order.payment_reference" class="od-ref">
              Réf. paiement : {{ order.payment_reference }}
            </p>
          </section>
        </div>
      </div>
    </template>

    <div v-else class="card od-absente">
      <p>Commande introuvable.</p>
      <RouterLink :to="lienRetour" class="btn-primary od-bouton">{{ libelleRetour }}</RouterLink>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted } from "vue";
import { useRoute, RouterLink } from "vue-router";
import api from "@/api";
import { buildWaLink } from "@/utils/whatsapp";
import OrderQuickActionModal from "./OrderQuickActionModal.vue";
import { REPLI_IMAGE } from "@/utils/repliImage";

const route = useRoute();

const order        = ref(null);
const loading      = ref(true);
const settings     = ref({});
const downloadingPdf = ref(false);

const blocReglement  = ref(null);
const blocPanneau    = ref(null);
const reglementOuvert = ref(false);

const editForm = reactive({
  payment_method: "",
  notify_client: true,
});

const savingPayment   = ref(false);
const paymentMsg      = ref("");
const paymentMsgError = ref(false);
const notifyFallback  = ref("");

/**
 * Destination du lien « Retour », selon l'écran d'origine : un agent arrivé
 * depuis les expéditions y perdait sa place et le filtre qui l'y avait mené.
 * L'identifiant voyage avec, pour que la ligne soit surlignée au retour.
 */
const lienRetour = computed(() =>
  route.query.retour === "expeditions"
    ? {
        name: "admin.expeditions",
        query: { onglet: route.query.onglet, commande: route.params.id },
      }
    : { name: "admin.orders", query: { commande: route.params.id } },
);

const libelleRetour = computed(() =>
  route.query.retour === "expeditions" ? "Retour aux expéditions" : "Retour aux commandes",
);

// ── Ce qu'il y a à faire ────────────────────────────────────────────────────
//
// Un seul calcul, d'où sortent à la fois le fil d'avancement et l'action
// principale de la barre. Les deux ne peuvent donc pas se contredire — un
// bouton qui propose autre chose que ce que le fil montre en cours est pire
// que pas de bouton du tout.
//
// Chaque jalon ne repose que sur un fait du serveur. Rien n'est déduit d'un
// statut : une commande peut être « expédiée » sans numéro de suivi, et
// l'agent a besoin de le voir.

const dossierClos = computed(() =>
  ["cancelled", "refunded"].includes(order.value?.status),
);

const jalons = computed(() => {
  const c = order.value;
  if (!c) return [];

  const fraisAttendus = !!c.shipping_fee_editable || !c.shipping_zone;
  const fraisChiffres = Number(c.shipping_cost) > 0;

  return [
    {
      cle: "frais",
      nom: "Frais",
      ancre: fraisAttendus ? "frais" : null,
      // Bloquant : le serveur refuse lien de paiement, notification et
      // expédition tant qu'ils manquent. L'annoncer ici évite trois échecs.
      bloquant: !!c.shipping_fee_pending,
      action: "Renseigner les frais",
      ...(c.shipping_fee_pending
        ? { etat: "a-faire", detail: c.destination === "international" ? "international" : "hors Abidjan" }
        : fraisChiffres
          ? { etat: "fait", detail: formatPrice(c.shipping_cost) }
          : { etat: "fait", detail: c.shipping_zone ? "fixés par la zone" : "aucun" }),
    },
    {
      cle: "reglement",
      nom: "Règlement",
      ancre: "reglement",
      action: "Choisir le règlement",
      ...(c.payment_method
        ? { etat: "fait", detail: paymentLabel(c.payment_method) }
        : { etat: "a-faire", detail: "non défini" }),
    },
    {
      cle: "paiement",
      nom: "Paiement",
      ancre: "paiement",
      action: "Enregistrer le paiement",
      ...(c.paid_at || c.is_paid
        ? { etat: "fait", detail: formatDate(c.paid_at) }
        : { etat: "a-faire", detail: c.awaiting_payment ? "en attente" : "non payée" }),
    },
    {
      cle: "suivi",
      nom: "Suivi",
      ancre: "suivi",
      action: "Ajouter le suivi",
      ...(c.tracking_number
        ? { etat: "fait", detail: c.tracking_number }
        : { etat: "a-faire", detail: "aucun numéro" }),
    },
    {
      cle: "expedition",
      nom: "Expédition",
      ancre: "statut",
      action: "Marquer expédiée",
      ...(c.shipped_at
        ? { etat: "fait", detail: formatDate(c.shipped_at) }
        : { etat: "a-faire", detail: "pas partie" }),
    },
    {
      cle: "livraison",
      nom: "Livraison",
      ancre: "statut",
      action: "Marquer livrée",
      ...(c.delivered_at
        ? { etat: "fait", detail: formatDate(c.delivered_at) }
        : { etat: "a-faire", detail: "pas arrivée" }),
    },
  ];
});

/**
 * L'action suivante : le premier jalon qui reste à faire. Un jalon bloquant
 * passe devant — inutile de proposer d'expédier une commande dont les frais
 * ne sont pas chiffrés, le serveur la refusera.
 */
const prochaine = computed(() => {
  if (!order.value || dossierClos.value) return null;
  const liste = jalons.value;
  return liste.find((j) => j.bloquant && j.etat === "a-faire")
      ?? liste.find((j) => j.etat === "a-faire")
      ?? null;
});

const libelleFin = computed(() =>
  dossierClos.value
    ? (order.value?.status === "refunded" ? "Remboursée" : "Annulée")
    : "Dossier complet",
);

/**
 * Amène au contrôle d'un jalon et y met le curseur.
 *
 * Le panneau d'actions défile dans sa propre colonne : sans ça, l'agent
 * clique sur « Suivi » et doit chercher où la page l'a emmené. Le contrôle
 * est brièvement souligné — on confirme la cible, on ne la devine pas.
 */
async function allerA(jalon) {
  if (!jalon?.ancre) return;
  await nextTick();

  const racine = jalon.ancre === "reglement" ? blocReglement.value : blocPanneau.value;

  if (jalon.ancre === "reglement" && !racine) {
    reglementOuvert.value = true;
    await nextTick();
    return allerA(jalon);
  }
  if (!racine) return;

  const cible = racine.matches?.(`[data-etape="${jalon.ancre}"]`)
    ? racine
    : racine.querySelector(`[data-etape="${jalon.ancre}"]`) ?? racine;

  cible.scrollIntoView({ behavior: "smooth", block: "nearest" });
  cible.classList.add("od-visee");
  setTimeout(() => cible.classList.remove("od-visee"), 1100);

  cible.querySelector("input:not([type=checkbox]), select")?.focus();
}

// ── Cliente ─────────────────────────────────────────────────────────────────

const nomCliente = computed(() => {
  const a = order.value?.shipping_address;
  return (
    order.value?.user?.name ||
    [a?.first_name, a?.last_name].filter(Boolean).join(" ") ||
    "Cliente inconnue"
  );
});

const telCliente = computed(() => order.value?.shipping_address?.phone ?? null);

/**
 * Récapitulatif WhatsApp rédigé par le serveur — le même texte que l'envoi
 * automatique. Le composer ici avait fait diverger les deux : la cliente
 * recevait le statut sans le détail des articles ni les montants.
 */
const waMessage = ref("");

async function fetchWaMessage() {
  try {
    const { data } = await api.get(`/admin/orders/${route.params.id}/whatsapp-message`);
    waMessage.value = data.message ?? "";
  } catch {
    // Lien simplement masqué : mieux vaut pas de bouton qu'un message vide.
    waMessage.value = "";
  }
}

const clientWaLink = computed(() => {
  if (!telCliente.value || !waMessage.value) return null;
  return buildWaLink(telCliente.value, waMessage.value);
});

// Le serveur renvoie le message même quand WhatsApp refuse l'envoi : l'agent
// peut le transmettre lui-même plutôt que de laisser la cliente sans
// instructions de paiement.
const notifyFallbackLink = computed(() => {
  if (!telCliente.value || !notifyFallback.value) return null;
  return buildWaLink(telCliente.value, notifyFallback.value);
});

// ── Mode de règlement ───────────────────────────────────────────────────────

const paymentMethodOptions = [
  { value: "", label: "— Non défini —" },
  { value: "wave", label: "Wave" },
  { value: "orange_money", label: "Orange Money" },
  { value: "cod", label: "À la livraison" },
  { value: "cash", label: "Espèces" },
  { value: "card", label: "Carte bancaire" },
];

const reglementAFixer = computed(() => !!order.value && !order.value.payment_method);

/**
 * Fixe le mode de règlement. La cliente est prévenue par défaut : c'est
 * l'agent qui décide pour elle, elle doit recevoir les instructions qui vont
 * avec.
 */
async function savePaymentMethod() {
  savingPayment.value = true;
  paymentMsg.value = "";
  paymentMsgError.value = false;
  notifyFallback.value = "";
  try {
    const { data } = await api.patch(`/admin/orders/${route.params.id}`, {
      payment_method: editForm.payment_method || null,
      notify_client: editForm.notify_client,
    });
    order.value = data.data ?? data;
    editForm.payment_method = order.value.payment_method ?? "";

    const notif = data.notification;
    if (!notif) {
      paymentMsg.value = "✓ Mode de règlement enregistré.";
    } else if (notif.sent) {
      paymentMsg.value = "✓ Enregistré. Cliente prévenue par WhatsApp.";
    } else {
      paymentMsgError.value = true;
      paymentMsg.value = `Enregistré, mais la notification n'est pas partie : ${notif.reason ?? "envoi refusé"}`;
      notifyFallback.value = notif.message ?? "";
    }
    fetchWaMessage();
  } catch (e) {
    paymentMsgError.value = true;
    paymentMsg.value = e.response?.data?.message ?? "Erreur lors de l'enregistrement.";
  } finally {
    savingPayment.value = false;
  }
}

// ── Chargement et rafraîchissement ──────────────────────────────────────────

async function fetchOrder() {
  loading.value = true;
  try {
    const [commande, reglages] = await Promise.all([
      api.get(`/admin/orders/${route.params.id}`),
      api.get("/settings"),
    ]);
    order.value = commande.data.data ?? commande.data;
    settings.value = reglages.data;
    editForm.payment_method = order.value.payment_method ?? "";
    fetchWaMessage();
    ouvrirSurLEtape();
  } catch {
    order.value = null;
  } finally {
    loading.value = false;
  }
}

/** Après une action du panneau : le fil d'avancement doit suivre aussitôt. */
function onOrderUpdated(updated) {
  if (!updated) return;
  order.value = { ...order.value, ...updated };
  editForm.payment_method = order.value.payment_method ?? "";
  // Statut, suivi et montants figurent dans le récapitulatif de la cliente.
  fetchWaMessage();
}

/**
 * Place le panneau sur l'étape en cours, sans animation ni surlignage.
 *
 * Le panneau déroule cinq étapes dans une colonne qui en montre deux. Ouvert
 * sur la première, il obligeait à faire défiler pour atteindre celle qui
 * reste à faire — alors que la page tout entière est construite pour la
 * désigner. On agit sur le défilement du conteneur plutôt que par
 * `scrollIntoView`, qui aurait aussi déplacé la page.
 */
async function ouvrirSurLEtape() {
  await nextTick();
  const conteneur = blocPanneau.value;
  const ancre = prochaine.value?.ancre;
  if (!conteneur || !ancre || ancre === "reglement") return;

  const etape = conteneur.querySelector(`[data-etape="${ancre}"]`);
  if (!etape) return;

  conteneur.scrollTop = etape.offsetTop - conteneur.offsetTop;
}

async function downloadInvoice() {
  if (!order.value) return;
  downloadingPdf.value = true;
  try {
    const reponse = await api.get(`/admin/orders/${route.params.id}/invoice`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(new Blob([reponse.data], { type: "application/pdf" }));
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = `facture-${order.value.number}.pdf`;
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    URL.revokeObjectURL(url);
  } catch {
    // L'agent peut relancer : un message d'erreur sur un téléchargement
    // raté n'apporte rien de plus que le bouton redevenu cliquable.
  } finally {
    downloadingPdf.value = false;
  }
}

// ── Formats ─────────────────────────────────────────────────────────────────

function formatDate(val) {
  if (!val) return "—";
  return new Date(val).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPrice(val) {
  // Montant masqué (finance privée) → tiret, jamais zéro : un zéro affiché
  // se lit comme un prix.
  if (val === null || val === undefined) return "—";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "XOF",
    maximumFractionDigits: 0,
  }).format(val);
}

function statusLabel(status) {
  return {
    pending: "En attente",
    confirmed: "Confirmée",
    processing: "En cours",
    shipped: "Expédiée",
    delivered: "Livrée",
    cancelled: "Annulée",
    refunded: "Remboursée",
  }[status] ?? status;
}

function statusBadge(status) {
  return {
    pending: "badge badge-warning",
    confirmed: "badge badge-primary",
    processing: "badge badge-primary",
    shipped: "badge badge-primary",
    delivered: "badge badge-success",
    cancelled: "badge badge-danger",
    refunded: "badge badge-gray",
  }[status] ?? "badge badge-gray";
}

function countryName(code) {
  if (!code) return "—";
  try {
    return new Intl.DisplayNames(["fr"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function paymentLabel(method) {
  if (!method) return "non défini";
  return {
    wave: "Wave",
    orange_money: "Orange Money",
    card: "Carte bancaire",
    stripe: "Carte bancaire",
    cinetpay: "Carte bancaire",
    geniuspay: "Carte bancaire",
    cod: "À la livraison",
    delivery: "À la livraison",
    cash: "Espèces",
  }[method] ?? method;
}

onMounted(fetchOrder);
</script>

<style scoped>
/*
  Hauteurs. La page tient dans l'écran : la barre et le fil sont fixes, et
  c'est le contenu des colonnes qui défile — à l'intérieur de sa colonne.
  Faire défiler la page entière éloignait l'action principale du curseur.
*/
.od {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 0;
}

/* ── Barre d'action ──────────────────────────────────────────────────────── */
.od-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  flex-wrap: wrap;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(8px);
  border: 1px solid var(--cream-300, #eee);
  border-radius: var(--radius-lg, 14px);
}

.od-bar__retour {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  color: var(--gray-500);
  transition: color var(--duree-survol, 80ms) var(--ease-sortie, ease);
}
.od-bar__retour:hover { color: var(--rose-500); }

.od-bar__identite { display: flex; flex-direction: column; line-height: 1.15; }
.od-bar__num {
  font-family: var(--font-display);
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--gray-800);
  letter-spacing: 0.01em;
}
.od-bar__date { font-size: 0.6875rem; color: var(--gray-400); }

.od-bar__total {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
  font-size: 1.0625rem;
  font-weight: 700;
  color: var(--gray-900);
  margin-left: auto;
}
.od-bar__total em {
  font-size: 0.625rem;
  font-weight: 600;
  font-style: normal;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #b45309;
}
.od-bar__total--flou { color: var(--gray-500); }

.od-bar__actions { display: flex; align-items: center; gap: 8px; }

/*
  Loi de Fitts : la cible principale est large, au même endroit d'une commande
  à l'autre, et c'est la seule de cette taille sur l'écran.
*/
.od-bar__cta {
  padding: 9px 18px;
  border-radius: var(--radius-full, 999px);
  background: var(--rose-500);
  color: #fff;
  border: none;
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--duree-survol, 80ms) var(--ease-sortie, ease),
              transform var(--duree-survol, 80ms) var(--ease-sortie, ease);
}
.od-bar__cta:hover { background: var(--rose-600); }
/* Le ressort est réservé au relâchement : une entrée qui rebondit se lit
   comme un défaut, un bouton qui rend la pression se lit comme une réponse. */
.od-bar__cta:active { transform: scale(0.97); transition-duration: var(--duree-survol, 80ms); }

.od-bar__cta--bloquant {
  background: #b45309;
  box-shadow: 0 0 0 3px rgba(180, 83, 9, 0.14);
}
.od-bar__cta--bloquant:hover { background: #92400e; }

.od-bar__rien {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--radius-full, 999px);
  background: #f0fdf4;
  color: #15803d;
  font-size: 0.8125rem;
  font-weight: 600;
}

.od-bar__icone {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-full, 999px);
  border: 1.5px solid var(--cream-300, #e5e7eb);
  background: #fff;
  color: var(--gray-600);
  cursor: pointer;
  transition: all var(--duree-survol, 80ms) var(--ease-sortie, ease);
}
.od-bar__icone:hover:not(:disabled) {
  border-color: var(--rose-400);
  color: var(--rose-600);
  background: var(--rose-50);
}
.od-bar__icone:disabled { opacity: 0.6; cursor: default; }
.od-bar__icone--wa { color: #15803d; border-color: #bbf7d0; background: #f0fdf4; }
.od-bar__icone--wa:hover { color: #166534; border-color: #86efac; background: #dcfce7; }

.od-tourne { animation: od-tourne 0.7s linear infinite; }
@keyframes od-tourne { to { transform: rotate(360deg); } }

/* ── Fil d'avancement ────────────────────────────────────────────────────── */
.od-fil {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
  padding: 0;
  margin: 0;
  list-style: none;
}
.od-fil--clos { opacity: 0.55; }

.od-jalon__btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: var(--cible-doigt, 44px);
  padding: 7px 10px;
  text-align: left;
  background: #fff;
  border: 1px solid var(--cream-300, #e5e7eb);
  border-radius: var(--radius-md, 10px);
  cursor: pointer;
  transition: border-color var(--duree-survol, 80ms) var(--ease-sortie, ease),
              background var(--duree-survol, 80ms) var(--ease-sortie, ease);
}
.od-jalon__btn:disabled { cursor: default; }
.od-jalon__btn:not(:disabled):hover { border-color: var(--rose-300, #f9a8c4); background: var(--rose-50); }

.od-jalon__puce {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  font-size: 0.625rem;
  font-weight: 700;
  background: var(--cream-100, #f3f4f6);
  color: var(--gray-400);
}
.od-jalon__texte { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
.od-jalon__nom {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--gray-700);
}
.od-jalon__detail {
  font-size: 0.6875rem;
  color: var(--gray-400);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.od-jalon--fait .od-jalon__puce { background: #dcfce7; color: #15803d; }
.od-jalon--fait .od-jalon__detail { color: var(--gray-500); }

/* Le jalon visé est le seul coloré : s'ils l'étaient tous, aucun ne le serait. */
.od-jalon--vise .od-jalon__btn {
  border-color: var(--rose-400);
  background: var(--rose-50);
  box-shadow: 0 0 0 3px rgba(240, 98, 146, 0.12);
}
.od-jalon--vise .od-jalon__puce { background: var(--rose-500); color: #fff; }
.od-jalon--vise .od-jalon__nom { color: var(--rose-700, #9d174d); }

/* ── Les trois colonnes ──────────────────────────────────────────────────── */
.od-grille {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-3);
  align-items: start;
  min-height: 0;
}
@media (min-width: 1100px) {
  .od-grille { grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.05fr) minmax(0, 1.1fr); }
}

.od-bloc {
  padding: var(--space-4) var(--space-5);
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.od-titre {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--gray-400);
}
.od-compte {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--cream-100, #f3f4f6);
  color: var(--gray-500);
  font-size: 0.6875rem;
  letter-spacing: 0;
}

/* ── Colonne 1 ───────────────────────────────────────────────────────────── */
.od-client { display: flex; flex-direction: column; gap: 2px; }
.od-client strong { font-size: 0.9375rem; color: var(--gray-800); }
.od-client__tel {
  font-size: 0.875rem;
  color: var(--rose-600);
  font-variant-numeric: tabular-nums;
}
.od-client__tel:hover { text-decoration: underline; }
.od-client__mail { font-size: 0.75rem; color: var(--gray-400); word-break: break-all; }
.od-vide { font-size: 0.8125rem; color: var(--gray-400); font-style: italic; }

.od-adresse {
  font-style: normal;
  font-size: 0.8125rem;
  color: var(--gray-600);
  line-height: 1.55;
}
.od-cle {
  font-size: 0.6875rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--gray-400);
}

.od-zone {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  padding: 9px 11px;
  background: var(--rose-50, #fdeef2);
  border: 1px solid var(--rose-100, #fbd7e1);
  border-radius: 10px;
  color: var(--rose-600, #c0386b);
}
.od-zone svg { align-self: center; flex-shrink: 0; }
.od-zone strong { font-size: 0.875rem; color: var(--gray-800); }
.od-zone__groupe { font-size: 0.75rem; color: var(--gray-500); }
.od-zone--inconnue {
  background: var(--cream-100, #fdf2ec);
  border-color: var(--cream-300, #e5e7eb);
  color: var(--gray-500);
  font-size: 0.8125rem;
  font-style: italic;
}

.od-estimation {
  font-size: 0.8125rem;
  color: var(--gray-600);
  padding-left: 10px;
  border-left: 2px solid var(--rose-200, #fbd7e1);
}
.od-note {
  font-size: 0.8125rem;
  color: var(--gray-600);
  background: var(--cream-50, #fffbf7);
  border: 1px dashed var(--cream-300, #e5e7eb);
  border-radius: 8px;
  padding: 8px 10px;
}

/* ── Colonne 2 ───────────────────────────────────────────────────────────── */
.od-articles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 46vh;
  overflow-y: auto;
}
.od-article {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
  border-bottom: 1px solid var(--cream-100, #f6f1ec);
}
.od-article:last-child { border-bottom: none; }
.od-article__vignette {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  object-fit: cover;
  background: var(--cream-100, #f3f4f6);
}
.od-article__nom {
  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--gray-800);
  line-height: 1.25;
}
.od-article__nom em {
  font-style: normal;
  font-size: 0.6875rem;
  color: var(--gray-500);
}
.od-article__ref {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 0.6875rem;
  color: var(--gray-400);
}
.od-article__ref code {
  font-family: ui-monospace, monospace;
  font-size: 0.625rem;
}
.od-article__ref span { font-variant-numeric: tabular-nums; }
.od-article__qte {
  font-size: 0.8125rem;
  color: var(--gray-500);
  font-variant-numeric: tabular-nums;
}
.od-article__prix {
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--gray-800);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.od-totaux {
  margin: 0;
  padding-top: 10px;
  border-top: 1px solid var(--cream-200, #f0e9e3);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.od-totaux > div { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
.od-totaux dt { font-size: 0.8125rem; color: var(--gray-500); margin: 0; }
.od-totaux dt em { font-style: normal; font-size: 0.6875rem; color: var(--gray-400); }
.od-totaux dd {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--gray-700);
  font-variant-numeric: tabular-nums;
}
.od-totaux__remise dd { color: #15803d; }
.od-totaux__final {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid var(--cream-200, #f0e9e3);
}
.od-totaux__final dt { font-size: 0.875rem; font-weight: 700; color: var(--gray-800); }
.od-totaux__final dd { font-size: 1rem; font-weight: 700; color: var(--rose-500); }

/* ── Colonne 3 ───────────────────────────────────────────────────────────── */
.od-colonne-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
}

.od-reglement { gap: 10px; }
.od-alerte {
  font-size: 0.8125rem;
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
  padding: 8px 10px;
}
.od-case {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 0.8125rem;
  color: var(--gray-600);
  line-height: 1.35;
}
.od-bouton { width: 100%; padding: 9px 0; font-weight: 600; }
.od-bouton:disabled { opacity: 0.5; }

.od-msg { font-size: 0.8125rem; text-align: center; }
.od-msg--ok { color: #15803d; }
.od-msg--ko { color: #dc2626; }

.od-lien-wa {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f0fdf4;
  color: #15803d;
  font-size: 0.8125rem;
  font-weight: 600;
  transition: background var(--duree-survol, 80ms) var(--ease-sortie, ease);
}
.od-lien-wa:hover { background: #dcfce7; }

/* Une fois le règlement fixé, il se replie : la décision est prise, elle
   n'a plus à occuper la place de celles qui restent à prendre. */
.od-reglement-replie {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  background: #fff;
  border: 1px solid var(--cream-300, #e5e7eb);
  border-radius: var(--radius-md, 10px);
  font-size: 0.8125rem;
  color: var(--gray-500);
  cursor: pointer;
  transition: border-color var(--duree-survol, 80ms) var(--ease-sortie, ease);
}
.od-reglement-replie strong { color: var(--gray-800); }
.od-reglement-replie span { margin-left: auto; color: var(--rose-500); font-weight: 600; }
.od-reglement-replie:hover { border-color: var(--rose-300, #f9a8c4); }

.od-panneau {
  padding: 0;
  overflow: hidden auto;
  max-height: calc(100vh - 230px);
}
.od-ref {
  font-size: 0.6875rem;
  font-family: ui-monospace, monospace;
  color: var(--gray-400);
  padding: 8px 16px 12px;
  word-break: break-all;
}

/* Le panneau est dessiné pour une ligne de tableau pleine largeur : on le
   contraint pour cette colonne (récap sur deux colonnes, boutons empilés). */
.od-panneau :deep(.recap-grid) { grid-template-columns: repeat(2, 1fr); }
.od-panneau :deep(.action-row) { flex-direction: column; align-items: stretch; }
.od-panneau :deep(.action-row .input) { min-width: 0; }
.od-panneau :deep(.action-row .btn) { width: 100%; }
.od-panneau :deep(.payment-link-row) { flex-wrap: wrap; }
.od-panneau :deep(.modal__footer) { display: none; }
.od-panneau :deep(.qa-close) { display: none; }
/* La barre porte le numéro, les colonnes portent la cliente, le total et le
   statut : le panneau n'a pas à les redire une quatrième fois. Il les garde
   dans la liste des commandes, où il est seul à les dire. */
.od-panneau :deep(.qa-header) { display: none; }
.od-panneau :deep([data-etape="recap"]) { display: none; }

/* Confirme la cible d'un clic sur le fil : un soulignement bref, puis plus
   rien. Une couleur qui resterait deviendrait un état de plus à interpréter. */
:deep(.od-visee) {
  animation: od-visee 1100ms var(--ease-sortie, ease);
}
@keyframes od-visee {
  0%, 60% { box-shadow: inset 3px 0 0 var(--rose-500); background: var(--rose-50); }
  100%    { box-shadow: inset 3px 0 0 transparent; background: transparent; }
}

/* ── Ossature de chargement ──────────────────────────────────────────────── */
.od-grille--attente { grid-template-columns: minmax(0, 1fr); }
@media (min-width: 1100px) {
  .od-grille--attente {
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.05fr) minmax(0, 1.1fr);
  }
  .od-fil--attente { grid-column: 1 / -1; }
}
.od-fil--attente { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
.od-os {
  display: block;
  height: 12px;
  border-radius: 6px;
  background: linear-gradient(90deg, var(--cream-100, #f3f4f6) 25%, var(--cream-200, #eceff1) 50%, var(--cream-100, #f3f4f6) 75%);
  background-size: 200% 100%;
  animation: od-os 1.3s ease-in-out infinite;
}
.od-os--puce { height: 44px; border-radius: 10px; }
@keyframes od-os { to { background-position: -200% 0; } }

@media (prefers-reduced-motion: reduce) {
  .od-os, .od-tourne { animation: none; }
  :deep(.od-visee) { animation-duration: 1ms; }
}

/* ── Commande absente ────────────────────────────────────────────────────── */
.od-absente {
  padding: var(--space-8, 48px);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-4);
}
.od-absente p { color: var(--gray-400); }
.od-absente .od-bouton { max-width: 260px; }

/* ── Écrans étroits : le fil passe sur deux rangées plutôt que de se tasser
      en six colonnes illisibles. ───────────────────────────────────────────── */
@media (max-width: 860px) {
  .od-fil, .od-fil--attente { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .od-bar__retour-texte { display: none; }
  .od-bar__total { margin-left: 0; }
  .od-bar__actions { width: 100%; }
  .od-bar__cta { flex: 1; }
  .od-panneau { max-height: none; }
  .od-articles { max-height: none; }
}
</style>
