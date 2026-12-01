import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
export default defineConfig({root:path.resolve(import.meta.dirname,'client'),envDir:import.meta.dirname,publicDir:path.resolve(import.meta.dirname,'client/public'),plugins:[react(),tailwindcss()],resolve:{alias:{'@':path.resolve(import.meta.dirname,'client/src'),'@shared':path.resolve(import.meta.dirname,'shared')}},build:{outDir:path.resolve(import.meta.dirname,'dist/public'),emptyOutDir:true},server:{host:'0.0.0.0',port:3001,proxy:{'/api':'http://127.0.0.1:3002'}}});
