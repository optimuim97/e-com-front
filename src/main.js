import { createApp } from 'vue';
import { createPinia } from 'pinia';
import Toast from 'vue-toastification';
import 'vue-toastification/dist/index.css';
import router from './router';
import i18n from './i18n';
import App from './App.vue';
import AppSelect from '@/components/ui/AppSelect.vue';
import FlowerMark from '@/components/ui/FlowerMark.vue';
import echoPlugin from '@/plugins/echo';
import apparait from '@/directives/apparait';
import { installerRepliImage } from '@/utils/repliImage';
import { registerServiceWorker, captureInstallPrompt } from '@/pwa';
import './assets/css/design-system.css'
import './assets/app.css'

// Capturé avant le montage : le navigateur peut émettre beforeinstallprompt
// très tôt, et l'événement est perdu si personne ne l'écoute à ce moment-là.
captureInstallPrompt();

// Avant le montage, et hors de Vue : l'écouteur doit couvrir aussi les images
// du premier rendu, et celles que Vue ne pose pas lui-même (contenus `v-html`).
installerRepliImage();

const app = createApp(App);
app.component('AppSelect', AppSelect);
app.component('FlowerMark', FlowerMark);

// Enregistrée avant le montage : une directive ajoutée après coup n'est pas
// résolue par les composants déjà rendus.
app.directive('apparait', apparait);

app.use(createPinia());
app.use(router);
app.use(i18n);
app.use(Toast, {
  position:       'bottom-right',
  timeout:        3000,
  maxToasts:      3,
  transition:     'Vue-Toastification__fade',
  closeOnClick:   true,
  pauseOnHover:   true,
  draggable:      false,
  hideProgressBar: false,
  // Empêche les doublons : même contenu → pas de nouveau toast
  filterBeforeCreate: (toast, toasts) => {
    if (toasts.some(t => t.content === toast.content)) return false
    return toast
  },
});
app.use(echoPlugin);

app.mount('#app');

// Après le montage : l'enregistrement ne doit pas retarder le premier rendu.
registerServiceWorker();

