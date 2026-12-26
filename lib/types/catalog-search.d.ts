import type { LocalizedSkinCopy, SkinEntry } from './types.ts';
export interface CatalogSearchEntry {
    name: {
        zh: string;
        en: string;
    };
    author: string;
    description: string;
    localizedCopy?: LocalizedSkinCopy;
    category?: string;
    tags: string[];
    repo?: string;
    package?: string;
    rowId?: string;
}
type Category = SkinEntry['category'];
export type SearchScope = 'auto' | 'selected' | 'all';
/** Older catalogs also have theme, anime or background. They all count as skins. */
export declare function marketCategory(entry: {
    category?: string;
}): Category;
export declare function matchesCatalogSearch(entry: CatalogSearchEntry, query: string): boolean;
/** Search can temporarily span more categories without updating saved filters. */
export declare function searchDiscovery<T extends CatalogSearchEntry>(entries: readonly T[], query: string, enabledCategories: ReadonlySet<Category>, scope: SearchScope): {
    results: T[];
    otherCount: number;
    expanded: boolean;
    category: "pet" | "player" | "skin" | "splash" | undefined;
};
export {};
