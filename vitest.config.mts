import {defineConfig} from 'vitest/config'
import {fileURLToPath} from 'node:url'

export default defineConfig({
  resolve:{alias:{'@':fileURLToPath(new URL('.',import.meta.url))}},
  // Integration tests share the QA schema and inspect global aggregates.
  test:{
    fileParallelism:false,
    coverage:{thresholds:{lines:90}},
    reporters:process.env.VITEST_REPORT_PATH
      ? ['default',['json',{outputFile:process.env.VITEST_REPORT_PATH}]]
      : ['default']
  }
})
