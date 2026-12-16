import { setWorkerUrl } from 'maplibre-gl'
// O Vite empacota o worker do MapLibre (e as dependências dele) e devolve a URL final.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'

/**
 * O MapLibre 6 processa os mapas vetoriais num Web Worker de módulo. Sem informar a URL,
 * a pré-otimização do Vite quebra o caminho relativo e o worker não carrega
 * ("Worker failed to load"): as imagens de satélite aparecem, mas camadas vetoriais não.
 */
setWorkerUrl(workerUrl)
