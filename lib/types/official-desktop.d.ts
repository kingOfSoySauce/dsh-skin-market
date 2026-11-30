import { type CommandOptions, type CommandResult, type HostPnpmInvocation, type PluginRunner } from './commands.ts';
import { type OperationMessageKey, type OperationMessageParams } from './operation-message.ts';
import type { DshRuntime } from './types.ts';
/** Structural Host service contract; no Electron or generated Client proxy dependency. */
export interface OfficialPluginManagerLike {
    installBundle(spec: string, options?: Record<string, unknown>): Promise<unknown>;
    /** DSH 0.2.x replaces an installed bundle in place, restoring it when the target fails. */
    updateBundle?(name: string, version: string, options?: Record<string, unknown>): Promise<unknown>;
    removeBundle(name: string): Promise<unknown>;
    /** DSH 0.2.1 exposes the configured registry and its ordered fallbacks. */
    registries?(): Promise<unknown>;
    cancelInstall?(requestId: string): Promise<unknown>;
    waitForInstall?(requestId: string): Promise<unknown>;
    setBundleEnabled?(name: string, enabled: boolean): Promise<unknown>;
    setPluginEnabled?(entryId: string, enabled: boolean): Promise<unknown>;
    inspect?(spec: string, optionsOrSignal?: unknown, signal?: AbortSignal): Promise<unknown>;
    listBundles?(): Promise<unknown>;
    listPlugins?(): Promise<unknown>;
}
export interface OfficialManagementError {
    code?: string;
    message?: string;
    diagnostic?: string;
    incompatible?: unknown[];
    [key: string]: unknown;
}
export type OfficialApplication = 'applied' | 'restart-required' | 'overridden' | 'failed' | 'cancelled';
export type OfficialRestartReason = 'no-hmr' | 'package-moved' | 'host-module' | 'unmanaged-plugin' | 'module-comparison';
interface OfficialManagementFields {
    changed?: boolean;
    /** The change is saved but waits for restart; this does not prohibit later enablement changes. */
    restartReason?: OfficialRestartReason;
    stage?: string;
    target?: string;
    enabled?: boolean;
    error?: OfficialManagementError;
    warnings?: string[];
    pendingBuilds?: string[];
    approvedBuilds?: string[];
    bundle?: string;
    version?: string;
    registries?: Array<string | null>;
    failedAt?: string;
    packageResult?: {
        exitCode?: number;
        output?: string;
        kind?: string;
        [key: string]: unknown;
    };
    requestId?: string;
    /** A lost result could not be recovered. This must never trigger an implicit repeat installation. */
    cancelRequested?: boolean;
    cancellationStatus?: string;
    [key: string]: unknown;
}
export type OfficialManagementResult = OfficialManagementFields & ({
    indeterminate?: false;
    application?: OfficialApplication;
} | {
    indeterminate: true;
    application: 'unknown';
});
export interface OfficialInstallProgress {
    requestId: string;
    phase: 'installing' | 'cancelling' | 'applying';
    attempt?: {
        registry: string | null;
        index: number;
        total: number;
    };
}
export interface OfficialManagementEvents {
    on(event: string, callback: (payload: unknown) => void): (() => void) | void;
}
export interface OfficialCapability {
    available: boolean;
    reason?: string;
    reasonKey?: OperationMessageKey;
    reasonParams?: OperationMessageParams;
}
export interface OfficialManagementCapabilities {
    install: OfficialCapability;
    /** The install-based update path (`installBundle`) this market used before updateBundle was available. */
    update: OfficialCapability;
    /** The official `pluginManager.updateBundle`: one Host transaction with its own rollback. */
    managedUpdate: OfficialCapability;
    enable: OfficialCapability;
    disable: OfficialCapability;
    remove: OfficialCapability;
    cancel: OfficialCapability;
    wait: OfficialCapability;
    buildApprovals: OfficialCapability;
    registry: OfficialCapability;
    saveExact: OfficialCapability;
}
export interface OfficialInspectionOptions {
    registry?: string | null;
    signal?: AbortSignal;
}
/** The steps the Host announces while it replaces an installed bundle. */
export type ManagedUpdateStep = 'checking' | 'removing' | 'installing' | 'restoring';
/** One official in-place update: the exact target the Host replaces and how to follow its progress. */
export interface ManagedUpdateOptions extends CommandOptions {
    requestId: string;
    /** The Git spec pinned to a full commit of the installed repository directory; required for Git copies. */
    spec?: string;
    /** The registry asked first, or null for pnpm's own configuration. */
    registry?: string | null;
}
export interface OfficialManagementAdapter {
    /** Newly installed code on these Hosts may need restart; saving enablement is still supported. */
    readonly installRequiresRestart: boolean;
    capabilities(): OfficialManagementCapabilities;
    setBundleEnabled(name: string, enabled: boolean, options?: CommandOptions): Promise<CommandResult>;
    setPluginEnabled(entryId: string, enabled: boolean, options?: CommandOptions): Promise<CommandResult>;
    inspect(spec: string, options?: OfficialInspectionOptions): Promise<unknown>;
    /** Replace an installed bundle with a strictly newer version through the Host's own transaction. */
    updateBundle?(name: string, version: string, options: ManagedUpdateOptions): Promise<CommandResult>;
    listBundles(): Promise<unknown>;
    listPlugins(): Promise<unknown>;
    /** Ordered registry bases supplied by the official host, when available. */
    registries?(): Promise<string[] | undefined>;
}
/**
 * Convert the official manager's registry snapshot into a safe ordered plan.
 * `registry: null` means "whatever pnpm resolves"; in that case `resolved`
 * becomes the first candidate. A resolved private override must not fall
 * through to public registries that could leak the package name.
 */
export declare function normalizeOfficialRegistryPlan(value: unknown): string[] | undefined;
/** One-argument callers retain structural compatibility; added option fields require audited runtime versions. */
export declare function officialDesktopRunner(getManager: () => OfficialPluginManagerLike | undefined, runtime?: DshRuntime, events?: OfficialManagementEvents, options?: {
    /** The profile this runner mutates; the host pnpm runs with it as cwd. */
    profileDir?: string;
    /** Launcher-published pnpm, read lazily because it may appear after mount. */
    packageManager?: () => HostPnpmInvocation | undefined;
}): PluginRunner;
export {};
