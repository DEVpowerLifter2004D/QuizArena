/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_AUTH_GOOGLE_ENABLED?: string;
  readonly VITE_AUTH_FACEBOOK_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
