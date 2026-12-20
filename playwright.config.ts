import {defineConfig} from '@playwright/test'
const baseURL=process.env.APP_ORIGIN||'http://localhost:3000'
export default defineConfig({
 testMatch:'**/*.spec.ts', workers:1, timeout:90000, expect:{timeout:15000},
 use:{locale:'tr-TR',baseURL},
 webServer:{command:'npm start',url:baseURL.replace('localhost','127.0.0.1'),reuseExistingServer:true,timeout:90000}
})
