/**
 * Fonte das imagens de satélite, configurável por variável de ambiente (arquivo .env.local / Vercel).
 *
 * Padrão: Esri World Imagery pelo endereço público, adequado para desenvolvimento e portfólio.
 * Uso comercial (app pago) exige conta na Esri (ArcGIS Location Platform) com chave de acesso,
 * ou outro provedor (ex.: MapTiler, Mapbox). Basta trocar as variáveis abaixo, sem mexer no código:
 *
 *   VITE_SATELLITE_TILES        URL das imagens com {z}/{x}/{y}
 *   VITE_SATELLITE_ATTRIBUTION  crédito exigido pelo provedor
 *   VITE_SATELLITE_MAX_ZOOM     zoom máximo que o provedor oferece
 *
 * Chaves de mapa no front são públicas por natureza: restrinja-as ao domínio do site no painel do provedor.
 */
export const satelliteConfig = {
  tiles:
    import.meta.env.VITE_SATELLITE_TILES ??
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: import.meta.env.VITE_SATELLITE_ATTRIBUTION ?? 'Imagens © Esri, Maxar, Earthstar Geographics',
  maxZoom: Number(import.meta.env.VITE_SATELLITE_MAX_ZOOM ?? 18),
}
