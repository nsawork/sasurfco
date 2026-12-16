import { setWorkerUrl } from 'maplibre-gl'
// O Vite empacota o worker do MapLibre (e as dependências dele) e devolve a URL final.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

/**
 * O MapLibre 6 faz parte do trabalho num Web Worker de módulo. Sem informar a URL,
 * a pré-otimização do Vite quebra o caminho relativo e o worker não carrega ("Worker failed to load").
 */
setWorkerUrl(workerUrl)
