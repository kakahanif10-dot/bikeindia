/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly NEXT_PUBLIC_ENABLE_PAYWALL?: string;
  readonly NEXT_PUBLIC_FIREBASE_API_KEY?: string;
  readonly NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
  readonly NEXT_PUBLIC_FIREBASE_APP_ID?: string;
  readonly NEXT_PUBLIC_CLOUDINARY_CONFIG?: string;
  readonly VITE_WHOP_PLAN_ENTHUSIAST?: string;
  readonly VITE_WHOP_PLAN_PRO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
