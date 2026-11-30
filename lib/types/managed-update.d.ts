import type { SkinEntry } from './types.ts';
/** The exact target the official Host replaces an installed skin with. */
export interface ManagedUpdateTarget {
    /** `registry` asks the Host for the exact npm version; `git` hands it a pinned Git spec. */
    kind: 'registry' | 'git';
    version: string;
    /** The pinned Git spec, only for `git`. */
    spec?: string;
}
/**
 * The official `pluginManager.updateBundle` target for an installed skin, or undefined when the
 * saved spec is a form the Host cannot replace in place: a local path or link, a registry alias,
 * an unpinned or foreign Git copy, an unreviewed npm source, or no strictly newer semver version.
 * The caller still decides whether the installed package is a bundle and whether the operation
 * may run; this helper only reads catalog metadata and the profile's saved spec.
 * @param skin - the catalog entry, with its resolved `install` fields.
 * @param currentSpec - the profile's saved dependency spec for the package.
 * @param installedVersion - the installed package manifest version.
 */
export declare function managedUpdateTarget(skin: SkinEntry, currentSpec: string | undefined, installedVersion: string | null | undefined): ManagedUpdateTarget | undefined;
