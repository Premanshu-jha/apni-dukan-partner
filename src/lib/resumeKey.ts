/**
 * Where the app comes back to after switching to new screens ({"path", "at"}, appUpdates.ts). The path may hold what
 * was typed on a screen (a customer's name in /salon/customers?q=), so a sign-out forgets it (store/session.ts) and the
 * next person on a shared phone never lands there.
 */
export const RESUME_KEY = 'clozest.screens.resume'
