import { act } from '@testing-library/react'
import { vi } from 'vitest'

/** Drive only the recommendation article specified by the test. The page
 * also observes thumbnails, catalog cards and the discovery list sentinel. */
export function mockRecommendationScroll() {
  const observed = new Map<Element, Observer>()
  class Observer {
    constructor(readonly notify: IntersectionObserverCallback) {}
    observe(target: Element) {
      if (target.matches('article')) observed.set(target, this)
    }
    unobserve(target: Element) {
      if (observed.get(target) === this) observed.delete(target)
    }
    disconnect() {
      for (const [target, observer] of observed) if (observer === this) observed.delete(target)
    }
  }
  vi.stubGlobal('IntersectionObserver', Observer)
  return {
    watching: (target: Element) => observed.has(target),
    intersect(target: Element, isIntersecting = true) {
      const observer = observed.get(target)
      if (!observer) throw new Error('The last recommendation is not being observed')
      const entry = { target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 } as IntersectionObserverEntry
      act(() => observer.notify([entry], observer as unknown as IntersectionObserver))
    },
  }
}
