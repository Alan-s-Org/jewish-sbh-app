/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_MOCK?: string;
  readonly VITE_DEV_AUTH?: string;
  /** Services ID Apple (ex. com.jewishsbh.web) : active « Se connecter avec Apple » sur le web. */
  readonly VITE_APPLE_SERVICE_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
