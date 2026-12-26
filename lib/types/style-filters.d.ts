import { type CatalogSearchEntry } from './catalog-search.ts';
export declare const styleFilters: readonly [{
    readonly id: 'minimal';
    readonly zh: '极简';
    readonly en: 'Minimal';
}, {
    readonly id: 'glass';
    readonly zh: '玻璃';
    readonly en: 'Glass';
}, {
    readonly id: 'dark';
    readonly zh: '深色';
    readonly en: 'Dark';
}, {
    readonly id: 'light';
    readonly zh: '浅色';
    readonly en: 'Light';
}, {
    readonly id: 'anime';
    readonly zh: '二次元';
    readonly en: 'Anime';
}, {
    readonly id: 'pixel';
    readonly zh: '像素';
    readonly en: 'Pixel art';
}, {
    readonly id: 'retro';
    readonly zh: '复古';
    readonly en: 'Retro';
}, {
    readonly id: 'live-wallpaper';
    readonly zh: '动态壁纸';
    readonly en: 'Live wallpaper';
}, {
    readonly id: 'industrial';
    readonly zh: '工业风';
    readonly en: 'Industrial';
}, {
    readonly id: 'eye-care';
    readonly zh: '护眼';
    readonly en: 'Eye comfort';
}, {
    readonly id: 'cyberpunk';
    readonly zh: '赛博朋克';
    readonly en: 'Cyberpunk';
}, {
    readonly id: 'terminal';
    readonly zh: '终端';
    readonly en: 'Terminal';
}, {
    readonly id: 'whale';
    readonly zh: '鲸鱼';
    readonly en: 'Whales';
}, {
    readonly id: 'music';
    readonly zh: '音乐';
    readonly en: 'Music';
}];
export type StyleFilterId = typeof styleFilters[number]['id'];
export type GuideId = 'glass' | 'code' | 'retro' | 'industrial';
type Entry = CatalogSearchEntry & {
    modes?: readonly string[];
    health?: {
        scan?: {
            result: string;
        };
    };
};
export declare function matchesStyle(skin: Entry, id: string): boolean;
export declare function matchesGuide(skin: Entry, guide: string): boolean;
export {};
