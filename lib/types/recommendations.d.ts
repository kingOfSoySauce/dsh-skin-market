import type { CatalogFile, CatalogSkin, LocalizedSkinCopy } from './types.ts';
interface Item {
    id: string;
    category?: string;
    author: string;
    repo: string;
    package: string;
    name: {
        zh: string;
        en: string;
    };
    description: string;
    localizedCopy?: LocalizedSkinCopy;
    tags: string[];
    modes: string[];
    starsSnapshot?: number;
    githubStars?: number;
    screenshots: string[];
    marketScreenshots?: string[];
    subpath?: string;
    review?: {
        compatibility: string;
        installation: string;
        preview: 'verified' | 'repository-card';
    };
    health?: {
        scan?: {
            result: string;
        };
    };
}
export type RecommendationReason = {
    kind: 'tag';
    value: string;
} | {
    kind: 'author';
} | {
    kind: 'mode';
    value: 'light' | 'dark';
} | {
    kind: 'category';
    value: 'skin' | 'pet' | 'player' | 'splash';
};
export declare function recommendationReason(current: Item, candidate: Item): RecommendationReason;
/** Build once per catalog. The host sends four ids, detail views can request more locally. */
export declare function createRecommender<T extends Item>(catalog: readonly T[], stars?: ReadonlyMap<string, number>): (current: T, limit?: number) => T[];
/** Preview and live host expose the same localized metadata and short id list. */
export declare function catalogRecommendations(catalog: CatalogFile): CatalogSkin[];
export {};
