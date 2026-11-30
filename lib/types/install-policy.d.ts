import type { CatalogFile, InstallPolicy, SkinEntry } from './types.ts';
/** Opt-in switch for consuming release observations. Default off keeps v1 behavior. */
export declare const INSTALL_POLICY_ENV = "DSH_SKIN_MARKET_INSTALL_POLICY";
export declare function installPolicyEnabled(env?: Readonly<Record<string, string | undefined>>): boolean;
export type InstallPolicySkipReason = 'package-mismatch' | 'companions' | 'invalid-version' | 'invalid-commit' | 'range-mismatch' | 'invalid-repository' | 'missing-npm-source' | 'github-policy-with-npm-source' | 'missing-integrity' | 'managed-requires-npm';
export type InstallPolicyResolution = {
    skin: SkinEntry;
    policy: InstallPolicy;
} | {
    reason: InstallPolicySkipReason;
};
/**
 * Fold one release observation into a catalog entry.
 *
 * The result is still an exact artifact (version + commit + SRI); this function
 * only decides which exact artifact the v1 entry should describe. Any mismatch
 * skips the policy and leaves the reviewed v1 install fields untouched.
 */
export declare function resolveSkinInstallPolicy(skin: SkinEntry, policy: InstallPolicy): InstallPolicyResolution;
/**
 * Apply every valid release observation. Invalid or inapplicable policies are
 * skipped one by one, so a bad observation can never take the whole catalog
 * (or an individual entry) down; callers keep the reviewed v1 fallback.
 */
export declare function applyInstallPolicies(catalog: CatalogFile, options?: {
    enabled?: boolean;
}): CatalogFile;
