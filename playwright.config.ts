import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'tests',testMatch:'*.spec.ts',workers:1,use:{baseURL:'http://127.0.0.1:3202',browserName:'chromium',serviceWorkers:'allow'},webServer:{command:'npx tsx infrastructure/test-server.ts',url:'http://127.0.0.1:3202/health',reuseExistingServer:false},reporter:'list'});
