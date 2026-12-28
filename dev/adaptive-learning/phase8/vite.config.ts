import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
export default defineConfig({root:path.resolve(__dirname,'../../..'),envDir:path.resolve(__dirname,'empty-env'),cacheDir:process.env.ADAPTIVE_PREVIEW_CACHE,plugins:[react()],resolve:{alias:{'@':path.resolve(__dirname,'../../../src')}},define:{'import.meta.env.VITE_LMS_ENABLE_ADAPTIVE_LEARNING':JSON.stringify('true'),'import.meta.env.VITE_API_BASE_URL':JSON.stringify('')},server:{host:'127.0.0.1',port:5203,strictPort:true,proxy:{'/api':{target:'http://127.0.0.1:5201'}}}});
