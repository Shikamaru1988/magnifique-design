import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    root: path.resolve(import.meta.dirname, 'apps/web'),
    base: '/',
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'apps/web'),
      },
    },
    build: {
      outDir: path.resolve(import.meta.dirname, 'dist'),
      emptyOutDir: true,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vite-preload',
                test: /vite\/preload-helper/,
                priority: 40,
              },
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'firebase-auth',
                test: /node_modules[\\/](@firebase[\\/]auth|firebase[\\/]auth|@firebase[\\/]app|firebase[\\/]app|@firebase[\\/]util|@firebase[\\/]component|@firebase[\\/]logger)[\\/]/,
                priority: 25,
              },
              {
                name: 'firebase-firestore',
                test: /node_modules[\\/](@firebase[\\/]firestore|firebase[\\/]firestore|@firebase[\\/]webchannel-wrapper)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-jspdf',
                test: /node_modules[\\/](jspdf|fflate|fast-png|iobuffer|pako)[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-html2canvas',
                test: /node_modules[\\/]html2canvas[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-qrcode',
                test: /node_modules[\\/]qrcode[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-canvg',
                test: /node_modules[\\/](canvg|dompurify|core-js|rgbcolor|svg-pathdata|stackblur-canvas|raf|performance-now)[\\/]/,
                priority: 18,
              },
              {
                name: 'ui-icons',
                test: /node_modules[\\/]lucide-react[\\/]/,
                priority: 15,
              },
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
