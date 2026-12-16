import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
export default defineConfig({root:path.resolve(__dirname,'../../..'),envDir:path.resolve(__dirname,'empty-env'),cacheDir:process.env.ADAPTIVE_PREVIEW_CACHE||path.resolve(__dirname,'test-results/cache'),plugins:[react()],resolve:{alias:{'@':path.resolve(__dirname,'../../../src')}},define:{'import.meta.env.VITE_LMS_ENABLE_ADAPTIVE_LEARNING':JSON.stringify('false')},server:{host:'127.0.0.1',port:5197,strictPort:true},build:{rollupOptions:{input:path.resolve(__dirname,'index.html')}}});
