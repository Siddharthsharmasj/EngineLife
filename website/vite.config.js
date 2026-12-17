import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// Relative build URLs support both root-domain hosting and repository subpaths.
export default defineConfig({base: './',plugins: [react()]});
