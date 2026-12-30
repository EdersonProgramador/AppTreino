/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_MAPBOX_ACCESS_TOKEN?: string;
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
  readonly VITE_GOOGLE_MAPS_MAP_ID?: string;
  readonly VITE_GTM_ID?: string;
  /** Meta Pixel / dataset ID (numérico). Vazio ou inválido = Pixel desativado. */
  readonly VITE_META_PIXEL_ID?: string;
  readonly VITE_GA4_MEASUREMENT_ID?: string;
  /** Conta Google Ads (ex.: 244-230-6941) — metadado para dataLayer / ferramentas. */
  readonly VITE_GOOGLE_ADS_CUSTOMER_ID?: string;
  readonly VITE_GOOGLE_ADS_ID?: string;
  readonly VITE_GOOGLE_ADS_CONVERSION_PURCHASE?: string;
  readonly VITE_GOOGLE_ADS_CONVERSION_SIGNUP?: string;
  readonly VITE_GOOGLE_ADS_CONVERSION_BEGIN_CHECKOUT?: string;
  /** Um rótulo válido usado para signup/checkout se os específicos estiverem vazios. */
  readonly VITE_GOOGLE_ADS_CONVERSION_DEFAULT?: string;
  readonly VITE_GOOGLE_ADS_SEND_TO_PURCHASE?: string;
  readonly VITE_GOOGLE_ADS_SEND_TO_SIGNUP?: string;
  readonly VITE_GOOGLE_ADS_SEND_TO_BEGIN_CHECKOUT?: string;
  /** Google AdSense do blog (ex.: ca-pub-1234567890123456). Vazio = sem anúncios. */
  readonly VITE_ADSENSE_CLIENT_ID?: string;
  readonly VITE_ADSENSE_SLOT_TOP?: string;
  readonly VITE_ADSENSE_SLOT_MIDDLE?: string;
  readonly VITE_ADSENSE_SLOT_BOTTOM?: string;
}
