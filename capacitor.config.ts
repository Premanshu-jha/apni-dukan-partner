import type { CapacitorConfig } from '@capacitor/cli'

/**
 * The Play Store app: this same website inside an Android app (Capacitor). `npm run android` builds the website for
 * the app (APP_BUILD=true, see vite.config.ts) and copies it into android/. Behaviour that differs between the app
 * and the website asks isApp() (src/lib/platform.ts).
 */
const config: CapacitorConfig = {
  appId: 'com.clozest.partner',
  appName: 'Clozest Partner',
  webDir: 'dist',
  // Marks the app's web view (src/lib/platform.ts appShellWithoutBridge): on a phone whose Android System WebView is
  // too old for Capacitor's start-up, the page knows it is the app and asks for that update, instead of running as
  // the website
  appendUserAgent: 'ClozestAndroidApp',
  server: {
    // The app's pages load from its own files under an address of the app's own, never loaded from the internet. The
    // backend's CORS list, the Turnstile widget, the R2 bucket's CORS (salon videos) and Razorpay's checkout see
    // partner-app.clozest.in; the website partner.clozest.in is a separate static page that never calls the API.
    // partner-app.clozest.in has a DNS record pointing at that static site only because Razorpay accepts payments only
    // from a website registered with it (delete the record together with that Pages domain, never one alone). Links
    // to partner.clozest.in still open in the app: the AndroidManifest claims them, and main.tsx turns them into a
    // screen (linkTarget). Changing this address is a native change, and the app's saved data belongs to it.
    hostname: 'partner-app.clozest.in',
    androidScheme: 'https',
    // Razorpay's checkout (paying in the app) may move the page to Razorpay's own pages: they stay in the app
    // instead of opening the browser. Every other site still opens in the browser.
    allowNavigation: ['api.razorpay.com', 'checkout.razorpay.com'],
  },
  android: {
    // The app's dark background behind the system bars and while it starts
    backgroundColor: '#0a1f44',
  },
  plugins: {
    SystemBars: {
      // Light icons on the dark bars; the app is kept below the status bar (index.html has no viewport-fit=cover in
      // the app's build)
      style: 'DARK',
      insetsHandling: 'css',
    },
    PushNotifications: {
      // Android shows a message itself only while the app is in the background; open, the app refreshes instead
      presentationOptions: [],
    },
    // Screen updates (src/lib/appUpdates.ts, "App updates" in the README): the app asks our backend itself, never
    // Capgo's cloud, and sends nothing anywhere else (no stats). A bundle is installed only if it was signed with our
    // private key (CI's secret); the public key comes from the GitHub variable CAPGO_PUBLIC_KEY when the app is built.
    // Without it the app downloads no screen updates at all.
    CapacitorUpdater: {
      autoUpdate: false,
      updateUrl: '',
      statsUrl: '',
      channelUrl: '',
      publicKey: process.env.CAPGO_PUBLIC_KEY?.trim() || undefined,
      // New screens that don't start (notifyAppReady not called within 10 s) go back to the previous ones by themselves
      appReadyTimeout: 10000,
      autoDeleteFailed: true,
      autoDeletePrevious: true,
      // A new app from the Play Store starts with its own screens (it may be newer than any downloaded)
      resetWhenUpdate: true,
      shakeMenu: false,
      allowShakeChannelSelector: false,
      allowPreview: false,
    },
  },
}

export default config
