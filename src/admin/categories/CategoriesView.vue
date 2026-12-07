<template>
  <div class="admin-page">
    <!-- Header -->
    <header class="page-header">
      <div>
        <span class="eyebrow">Boutique</span>
        <h1 class="page-header__title">Catégories</h1>
      </div>
      <button @click="openCreate" class="btn btn-primary">
        <PlusIcon class="w-4 h-4" />
        Nouvelle catégorie
      </button>
    </header>

    <!-- Form inline create/edit -->
    <div v-if="showForm" class="card form-inline">
      <h2 class="form-inline__title">
        {{ editingId ? 'Modifier la catégorie' : 'Nouvelle catégorie' }}
      </h2>
      <form @submit.prevent="saveCategory">
        <div class="form-inline__row">
          <input v-model="formName" type="text" class="input" required placeholder="Nom de la catégorie" />
          <!--
            Le slug se déduit du nom, côté serveur. Le champ était saisissable
            et ce qu'on y tapait était ignoré sans un mot : il montre
            maintenant ce qui sera réellement enregistré.
          -->
          <input
            v-model="formSlug"
            type="text"
            class="input"
            readonly
            tabindex="-1"
            title="Déduit du nom"
            placeholder="slug-auto"
          />
        </div>

        <!--
          La photo de la catégorie.

          Elle est reprise telle quelle par la section « Catégories » de
          l'accueil. Sans elle, la vitrine devine une photo à partir de mots
          du nom — « Anilia Care / Gamme enfant » n'en trouve aucun et sort
          un dégradé. Format carré de préférence : la vitrine recadre en 1/1.
        -->
        <div class="cat-photo">
          <div class="cat-photo__apercu">
            <img v-if="apercu" :src="apercu" alt="" />
            <span v-else class="cat-photo__vide" aria-hidden="true">🌸</span>
          </div>

          <div class="cat-photo__champs">
            <label class="cat-photo__label">
              Photo de la catégorie
              <input
                ref="champFichier"
                type="file"
                accept="image/*"
                class="cat-photo__input"
                @change="choisirPhoto"
              />
            </label>
            <p class="cat-photo__aide">
              Carrée de préférence, 4 Mo au plus. Elle s'affiche sur l'accueil.
            </p>
            <button
              v-if="apercu"
              type="button"
              class="btn btn-ghost btn-sm"
              @click="retirerPhoto"
            >Retirer la photo</button>
          </div>
        </div>

        <div class="form-inline__actions">
          <button type="submit" :disabled="saving" class="btn btn-primary">
            {{ saving ? '…' : (editingId ? 'Mettre à jour' : 'Créer') }}
          </button>
          <button type="button" @click="cancelForm" class="btn btn-ghost">Annuler</button>
        </div>
      </form>
      <p v-if="formError" class="form-error">{{ formError }}</p>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="loader-wrap">
      <div class="loader"></div>
    </div>

    <!-- Empty -->
    <div v-else-if="categories.length === 0" class="card empty-state">
      <div class="empty-state__icon">🌸</div>
      <p>Aucune catégorie. Commencez par en créer une.</p>
    </div>

    <!-- Table -->
    <div v-else class="card table-scroll">
      <table class="admin-table">
        <thead>
          <tr>
            <th>Photo</th>
            <th>Nom</th>
            <th>Slug</th>
            <th>Produits</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="cat in categories" :key="cat.id">
            <td>
              <!-- La vignette dit d'un coup d'œil laquelle attend sa photo. -->
              <div class="cat-vignette">
                <img v-if="cat.image" :src="cat.image" :alt="cat.name" loading="lazy" />
                <span v-else class="cat-vignette__vide" title="Aucune photo">—</span>
              </div>
            </td>
            <td class="admin-table__client">{{ cat.name }}</td>
            <td class="admin-table__mono">{{ cat.slug }}</td>
            <td>{{ cat.products_count ?? 0 }}</td>
            <td class="admin-table__action-cell">
              <button @click="openEdit(cat)" class="icon-btn icon-btn--edit" aria-label="Modifier">
                <PencilIcon class="w-4 h-4" />
              </button>
              <button @click="deleteCategory(cat)" class="icon-btn icon-btn--delete" aria-label="Supprimer">
                <TrashIcon class="w-4 h-4" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import api from '@/api'
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/vue/24/outline'

const categories = ref([])
const loading = ref(true)
const showForm = ref(false)
const editingId = ref(null)
const formName = ref('')
const formSlug = ref('')
const formError = ref('')
const saving = ref(false)

/**
 * La photo : trois états à distinguer.
 *
 *  · `fichier`      — un nouveau fichier choisi, à envoyer ;
 *  · `apercu`       — ce qu'on voit, nouveau fichier ou photo déjà en base ;
 *  · `photoRetiree` — l'admin a cliqué « Retirer » sans en choisir d'autre.
 *
 * Le troisième ne se déduit pas des deux autres : un formulaire sans fichier
 * veut dire « ne touche pas à la photo » dans le cas courant, et « enlève-la »
 * seulement si on l'a demandé. Le serveur attend donc un drapeau explicite.
 */
const champFichier = ref(null)
const fichier      = ref(null)
const apercu       = ref(null)
const photoRetiree = ref(false)
/** L'URL créée pour l'aperçu, à révoquer pour ne pas fuir de mémoire. */
let urlApercu = null

function oublierApercu() {
  if (urlApercu) {
    URL.revokeObjectURL(urlApercu)
    urlApercu = null
  }
}

function choisirPhoto(evenement) {
  const choisi = evenement.target.files?.[0]
  if (!choisi) return

  oublierApercu()
  fichier.value = choisi
  urlApercu = URL.createObjectURL(choisi)
  apercu.value = urlApercu
  photoRetiree.value = false
}

function retirerPhoto() {
  oublierApercu()
  fichier.value = null
  apercu.value = null
  photoRetiree.value = true
  if (champFichier.value) champFichier.value.value = ''
}

function reinitialiserPhoto(urlExistante = null) {
  oublierApercu()
  fichier.value = null
  apercu.value = urlExistante
  photoRetiree.value = false
  if (champFichier.value) champFichier.value.value = ''
}

onBeforeUnmount(oublierApercu)

/*
  Aperçu du slug, calculé comme le serveur le calcule.

  Les accents étaient simplement supprimés — « Soin des Lèvres » donnait
  `soin-des-lvres` à l'écran alors que le serveur enregistrait
  `soin-des-levres`. Ils sont maintenant dépliés (`è` → `e` + accent) puis
  l'accent est retiré, ce que fait `Str::slug`.
*/
watch(formName, (valeur) => {
  formSlug.value = (valeur ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
})

function openCreate() {
  editingId.value = null
  formName.value = ''
  formSlug.value = ''
  formError.value = ''
  reinitialiserPhoto()
  showForm.value = true
}

function openEdit(cat) {
  editingId.value = cat.id
  formName.value = cat.name
  formSlug.value = cat.slug
  formError.value = ''
  reinitialiserPhoto(cat.image ?? null)
  showForm.value = true
}

function cancelForm() {
  showForm.value = false
  editingId.value = null
}

async function fetchCategories() {
  loading.value = true
  try {
    const { data } = await api.get('/admin/categories')
    categories.value = data.data ?? data
  } finally {
    loading.value = false
  }
}

/**
 * Enregistre la catégorie.
 *
 * Un fichier ne passe pas en JSON : dès qu'il y en a un, tout part en
 * `FormData`. Et comme un navigateur n'envoie pas de fichier en PUT, la
 * modification passe par un POST que Laravel relit en PUT grâce à
 * `_method` — c'est la convention déjà suivie par les gammes.
 */
async function saveCategory() {
  saving.value = true
  formError.value = ''

  try {
    const corps = new FormData()
    corps.append('name', formName.value)
    if (fichier.value) corps.append('image', fichier.value)
    if (photoRetiree.value) corps.append('remove_image', '1')

    if (editingId.value) {
      corps.append('_method', 'PUT')
      await api.post(`/admin/categories/${editingId.value}`, corps)
    } else {
      await api.post('/admin/categories', corps)
    }

    showForm.value = false
    editingId.value = null
    reinitialiserPhoto()
    await fetchCategories()
  } catch (e) {
    formError.value = e.response?.data?.message ?? 'Erreur.'
  } finally {
    saving.value = false
  }
}

async function deleteCategory(cat) {
  if (!confirm(`Supprimer la catégorie "${cat.name}" ?`)) return
  try {
    await api.delete(`/admin/categories/${cat.id}`)
    await fetchCategories()
  } catch (e) {
    alert(e.response?.data?.message ?? 'Impossible de supprimer cette catégorie.')
  }
}

onMounted(fetchCategories)
</script>

<style scoped>
.admin-page { display: flex; flex-direction: column; gap: var(--space-5); }

/* ── Form inline create/edit ── */
.form-inline {
  padding: var(--space-5);
  border: 2px solid var(--rose-200);
  background: linear-gradient(160deg, var(--rose-50) 0%, #fff 100%);
}
.form-inline__title {
  font-family: var(--font-display);
  font-size: 1.125rem;
  font-weight: 500;
  color: var(--gray-800);
  margin-bottom: var(--space-4);
}
.form-inline__row {
  display: flex;
  gap: var(--space-3);
  flex-wrap: wrap;
}
.form-inline__row .input { flex: 1; min-width: 200px; }
.form-inline__actions { display: flex; gap: var(--space-2); }

/* ── Photo de la catégorie ── */
.cat-photo {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  margin-top: var(--space-4);
}
.cat-photo__apercu {
  width: 92px;
  height: 92px;
  flex-shrink: 0;
  border-radius: var(--radius-md);
  border: 1px dashed var(--rose-200);
  background: #fff;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cat-photo__apercu img { width: 100%; height: 100%; object-fit: cover; }
.cat-photo__vide { font-size: 1.5rem; opacity: 0.4; }
.cat-photo__champs { display: flex; flex-direction: column; gap: 6px; }
.cat-photo__label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--gray-700);
}
.cat-photo__input { font-size: 0.8125rem; }
.cat-photo__aide { margin: 0; font-size: 0.75rem; color: var(--gray-500); }

.form-inline__actions { margin-top: var(--space-4); }

/* ── Vignette dans le tableau ── */
.cat-vignette {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--cream-100);
  display: flex;
  align-items: center;
  justify-content: center;
}
.cat-vignette img { width: 100%; height: 100%; object-fit: cover; }
.cat-vignette__vide { color: var(--gray-400); font-size: 0.875rem; }

/* ── Table modifiers ── */
.admin-table__client { font-weight: 500; color: var(--gray-800); }
.admin-table__action-cell { display: flex; gap: var(--space-2); justify-content: flex-end; }
</style>
