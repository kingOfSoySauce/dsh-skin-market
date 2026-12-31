import type { SkinEntry } from './types.ts';
export declare function followsNpm(skin: SkinEntry, spec: string | undefined, desktop: boolean): boolean;
export declare function resolveRelease(skin: SkinEntry, data: unknown, exceptions?: Set<string>): SkinEntry;
export declare class NpmLatest {
    private readonly request;
    private readonly file;
    private readonly cache;
    constructor(profileDir: string, request: typeof fetch);
    restore(skin: SkinEntry): SkinEntry;
    lookup(skin: SkinEntry, cancel?: AbortSignal): Promise<SkinEntry>;
    remember(skin: SkinEntry): void;
}
