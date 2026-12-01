import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// base 用相對路徑，部署到 GitHub Pages 的任何 repo 子路徑（/<repo>/）都能正常載入資源
export default defineConfig({
  base: './',
  plugins: [vue()],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
