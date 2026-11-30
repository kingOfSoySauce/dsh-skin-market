export interface PreviewableCatalogEntry {
    review?: {
        preview: 'verified' | 'repository-card';
    };
    subpath?: string;
    marketScreenshots?: string[];
    listScreenshot?: string;
    screenshots: string[];
}
export declare const MAX_CATALOG_SCREENSHOTS = 8;
export declare function isGifScreenshot(url: string | undefined): boolean;
/**
 * Stable GIF-first partition: every GIF keeps its relative order ahead of the
 * static images, and the static images keep their own relative order after
 * them. Kept identical to scripts/registry-screenshots.mjs so the catalog media
 * descriptors and the rendered order cannot drift apart.
 */
export declare function gifFirstScreenshots(sources?: string[]): string[];
export declare function usesMarketScreenshots(entry: PreviewableCatalogEntry): boolean;
/**
 * Returns the URLs that should actually be rendered. An explicit listScreenshot
 * is an editorial cover choice and may intentionally promote a market capture
 * or dynamic GIF ahead of the source-of-truth repository screenshots. Other
 * GIFs are promoted ahead of static screenshots so an animated skin shows its
 * animation as the cover even when the README listed a PNG first.
 */
export declare function getCatalogScreenshotUrls(entry: PreviewableCatalogEntry): string[];
export declare function getCatalogListScreenshot(entry: PreviewableCatalogEntry): string | undefined;
/** Keep entries with real UI imagery ahead of repository-only placeholders. */
export declare function hasCatalogPreview(entry: PreviewableCatalogEntry): boolean;
export type CatalogSort = 'heat' | 'stars' | 'latest';
export declare function compareCatalogOrder<T extends PreviewableCatalogEntry>(a: T, b: T, sortBy: CatalogSort, starsFor: (entry: T) => number, updatedAtFor: (entry: T) => string, heatFor?: (entry: T) => number): number;
