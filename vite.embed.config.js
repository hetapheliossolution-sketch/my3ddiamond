import { defineConfig } from 'vite';

// One classic script for Shopify and WordPress. WordPress often strips type="module"
// and extra chunk files, so this build inlines everything into dist/embed.js.
export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: false,
    lib: {
      entry: 'src/embed.js',
      formats: ['iife'],
      name: 'DiamondBuilderEmbed',
      fileName: () => 'embed.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
