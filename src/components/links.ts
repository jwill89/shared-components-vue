// Links that move within an app: a RouterLink where the app has Vue Router, and a plain link
// where it hasn't. The kit never imports Vue Router, so an app without it takes the kit just the
// same; it reads RouterLink from the components the app has registered.
import { getCurrentInstance } from 'vue'
import type { Component, Ref } from 'vue'

/** Where a link within the app leads: a RouterLink's `to`, or an address. */
export type KitLinkTarget = string | object

/** A page above this one: its name, and where it is, as a RouterLink's `to` or an address. */
export interface KitCrumb {
  label: string
  to: KitLinkTarget
}

/** What the kit reads of the app's Vue Router: the page on screen, and where a link leads. */
export interface KitAppRouter {
  readonly currentRoute: Readonly<Ref<{ readonly path: string }>>
  resolve: (to: KitLinkTarget) => { readonly path: string }
}

/** The app's RouterLink, where it has Vue Router. Called while a component sets up. */
export function appRouterLink(): Component | undefined {
  return getCurrentInstance()?.appContext.components.RouterLink
}

/** The app's router, which Vue Router makes `$router` on every component. Called in setup. */
export function appRouter(): KitAppRouter | undefined {
  const shared: Record<string, unknown> | undefined =
    getCurrentInstance()?.appContext.config.globalProperties
  return shared?.$router as KitAppRouter | undefined
}

/** The path a link leads to, as the router reads it, or none for a link it can't resolve. */
export function routePath(router: KitAppRouter, to: KitLinkTarget): string | undefined {
  try {
    return router.resolve(to).path
  } catch {
    // A route named that the router has no record of leads nowhere it can say.
    return undefined
  }
}

/** What a link to `to` binds: `to` on the app's RouterLink, or `href` on a plain link. */
export function linkBinding(
  routerLink: Component | undefined,
  to: KitLinkTarget,
): Record<string, unknown> {
  return routerLink ? { to } : { href: typeof to === 'string' ? to : undefined }
}
