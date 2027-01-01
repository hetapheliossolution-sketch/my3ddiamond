// Entry for the Shopify/WordPress embed. The mount must run before the app looks for its elements.
import { mountDiamondBuilder } from './embed-mount.js';

(async () => {
  try {
    await mountDiamondBuilder();
    await import('./main.js');
  } catch (error) {
    const host = document.querySelector('#diamond-builder');
    if (host && !host.shadowRoot) {
      host.textContent = 'Could not load the diamond builder.';
    }
    console.error(error);
  }
})();
