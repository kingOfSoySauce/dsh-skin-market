export const MAX_CATALOG_SCREENSHOTS = 8;
const GIF_SCREENSHOT_PATTERN = /\.gif(?:$|[?#])/i;
export function isGifScreenshot(url) {
    return typeof url === 'string' && GIF_SCREENSHOT_PATTERN.test(url);
}
/**
 * Stable GIF-first partition: every GIF keeps its relative order ahead of the
 * static images, and the static images keep their own relative order after
 * them. Kept identical to scripts/registry-screenshots.mjs so the catalog media
 * descriptors and the rendered order cannot drift apart.
 */
export function gifFirstScreenshots(sources = []) {
    const gifs = [];
    const statics = [];
    for (const source of sources)
        (isGifScreenshot(source) ? gifs : statics).push(source);
    return [...gifs, ...statics];
}
function isRepositoryPreviewUrl(url) {
    return url.includes('opengraph.githubassets.com/')
        || url.includes('repository-images.githubusercontent.com/')
        || url.includes('dshfind.com/api/card');
}
function matchingScreenshots(upstreamScreenshots, subpath) {
    if (subpath === undefined || subpath.trim() === '')
        return [];
    const normalizedSubpath = subpath.replace(/^\/+|\/+$/g, '');
    return upstreamScreenshots.filter(url => {
        try {
            const pathname = decodeURIComponent(new URL(url).pathname).replace(/^\/+|\/+$/g, '');
            return pathname === normalizedSubpath
                || pathname.includes(`/${normalizedSubpath}/`)
                || pathname.endsWith(`/${normalizedSubpath}`);
        }
        catch {
            return false;
        }
    });
}
function scopedScreenshots(upstreamScreenshots, subpath) {
    const unique = [...new Set(upstreamScreenshots)];
    const scoped = matchingScreenshots(unique, subpath);
    return scoped.length > 0 ? scoped : unique;
}
function hasCrossPackageScreenshots(upstreamScreenshots, subpath) {
    const unique = [...new Set(upstreamScreenshots)];
    if (subpath === undefined || unique.length === 0)
        return false;
    const scoped = matchingScreenshots(unique, subpath);
    return scoped.length > 0 && scoped.length < unique.length;
}
function explicitScreenshot(entry, market, upstream) {
    const preferred = entry.listScreenshot;
    if (preferred === undefined || isRepositoryPreviewUrl(preferred))
        return undefined;
    if (market.includes(preferred))
        return preferred;
    return entry.review?.preview === 'repository-card' || !upstream.includes(preferred) ? undefined : preferred;
}
/**
 * A listScreenshot that merely repeats the first author screenshot is the
 * mechanical cover the publish pipeline records (listScreenshot = screenshots[0]),
 * not an editorial choice. GIF-first may override it. Any other listScreenshot
 * is an editorial cover and stays first; a cover that is the first market
 * capture is always editorial because that capture was reviewed as the market
 * proof.
 */
function isMechanicalCover(preferred, market, upstream) {
    return preferred !== undefined
        && preferred === upstream[0]
        && preferred !== market[0];
}
/**
 * Deterministic display order: deduplicate, keep an editorial cover first,
 * promote every remaining GIF ahead of the static screenshots, then apply the
 * eight-image display limit.
 */
function orderDisplayScreenshots(display, preferred, mechanical) {
    const unique = [...new Set(display)];
    const rest = preferred === undefined ? unique : unique.filter(source => source !== preferred);
    const ordered = preferred === undefined
        ? gifFirstScreenshots(unique)
        : mechanical
            ? gifFirstScreenshots([preferred, ...rest])
            : [preferred, ...gifFirstScreenshots(rest)];
    return ordered.slice(0, MAX_CATALOG_SCREENSHOTS);
}
export function usesMarketScreenshots(entry) {
    const market = entry.marketScreenshots ?? [];
    const upstream = entry.screenshots;
    const scopedUpstream = scopedScreenshots(upstream, entry.subpath);
    const hasUsableUpstream = entry.review?.preview !== 'repository-card'
        && scopedUpstream.some(url => !isRepositoryPreviewUrl(url));
    return market.length > 0 && (hasCrossPackageScreenshots(upstream, entry.subpath) || !hasUsableUpstream);
}
/**
 * Returns the URLs that should actually be rendered. An explicit listScreenshot
 * is an editorial cover choice and may intentionally promote a market capture
 * or dynamic GIF ahead of the source-of-truth repository screenshots. Other
 * GIFs are promoted ahead of static screenshots so an animated skin shows its
 * animation as the cover even when the README listed a PNG first.
 */
export function getCatalogScreenshotUrls(entry) {
    const market = entry.marketScreenshots ?? [];
    const upstream = entry.screenshots;
    const contaminated = hasCrossPackageScreenshots(upstream, entry.subpath);
    const scopedUpstream = scopedScreenshots(upstream, entry.subpath);
    const usableUpstream = entry.review?.preview === 'repository-card'
        ? []
        : scopedUpstream.filter(url => !isRepositoryPreviewUrl(url));
    const preferred = explicitScreenshot(entry, market, scopedUpstream);
    const mechanical = isMechanicalCover(preferred, market, upstream);
    if (contaminated) {
        const scopedDisplay = [...new Set([...market, ...usableUpstream])];
        if (preferred !== undefined && !scopedDisplay.includes(preferred))
            scopedDisplay.unshift(preferred);
        if (scopedDisplay.length > 0)
            return orderDisplayScreenshots(scopedDisplay, preferred, mechanical);
    }
    if (usableUpstream.length > 0)
        return orderDisplayScreenshots(usableUpstream, preferred, mechanical);
    if (market.length > 0)
        return orderDisplayScreenshots(market, preferred, mechanical);
    return orderDisplayScreenshots([...new Set([...market, ...scopedUpstream])], preferred, mechanical);
}
export function getCatalogListScreenshot(entry) {
    return getCatalogScreenshotUrls(entry)[0];
}
/** Keep entries with real UI imagery ahead of repository-only placeholders. */
export function hasCatalogPreview(entry) {
    const hasMarketScreenshots = (entry.marketScreenshots?.length ?? 0) > 0;
    const scopedUpstream = scopedScreenshots(entry.screenshots, entry.subpath);
    const hasUsableUpstream = entry.review?.preview !== 'repository-card'
        && scopedUpstream.some(url => !isRepositoryPreviewUrl(url));
    return hasUsableUpstream || hasMarketScreenshots;
}
export function compareCatalogOrder(a, b, sortBy, starsFor, updatedAtFor, heatFor = () => 0) {
    const aHasPreview = hasCatalogPreview(a);
    const bHasPreview = hasCatalogPreview(b);
    if (aHasPreview !== bHasPreview)
        return aHasPreview ? -1 : 1;
    if (sortBy === 'heat')
        return heatFor(b) - heatFor(a) || starsFor(b) - starsFor(a);
    return sortBy === 'latest'
        ? Date.parse(updatedAtFor(b)) - Date.parse(updatedAtFor(a))
        : starsFor(b) - starsFor(a);
}
