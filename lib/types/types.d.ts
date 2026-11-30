export type MarketHostKind = 'dsh' | 'desktop';
import type { OperationMessageFields, OperationStepFields } from './operation-message.ts';
export type DesktopInstallCapability = {
    mode: 'managed';
    registry: 'npm';
    packageName: string;
    packageVersion: string;
    integrity?: string;
} | {
    mode: 'manual-only';
    reason: string;
};
export interface NpmInstallSource {
    name: string;
    version: string;
    integrity: string;
    repository: string;
    gitHead: string;
}
export interface CompatibilityAdapter {
    id: string;
    kind: 'keyed-slot-id-to-key';
    when: string;
    slot: string;
    key: 'locale' | string;
}
export type LocalizedText = Partial<Record<'zh' | 'en', string>>;
export type DescriptionPolicy = 'show' | 'omit';
export interface LocalizedSkinCopy {
    name?: LocalizedText;
    description?: LocalizedText;
    descriptionPolicy?: DescriptionPolicy;
}
export interface CatalogDisplayCopy {
    skins: Record<string, LocalizedSkinCopy>;
}
export interface DshRuntime {
    version: string | null;
    capabilities: string[];
    source: 'host-package' | 'injected' | 'unknown';
}
export interface SkinCompanion {
    package: string;
    target: string;
    version: string;
    commit: string;
    rowId: string;
}
export interface SkinEntry {
    id: string;
    name: {
        zh: string;
        en: string;
    };
    author: string;
    description: string;
    repo: string;
    subpath?: string;
    package: string;
    rowId: string;
    category: 'skin' | 'pet' | 'player' | 'splash';
    tags: string[];
    modes: Array<'light' | 'dark'>;
    install: {
        target: string;
        version: string;
        commit: string;
        allowBuild?: string;
        npm?: NpmInstallSource;
        desktop?: DesktopInstallCapability;
        companions?: SkinCompanion[];
    };
    compatibility: {
        dsh: string;
        platform: string[];
        adapters?: CompatibilityAdapter[];
    };
    marketScreenshots?: string[];
    listScreenshot?: string;
    screenshots: string[];
    media?: CatalogMedia;
    review?: {
        compatibility: 'verified' | 'unverified';
        preview: 'verified' | 'repository-card';
        installation: 'verified' | 'manual-only';
    };
    health?: SkinHealth;
    license: {
        code: string;
        commercialUse: boolean;
        notice?: string;
    };
    featuredRank: number;
    starsSnapshot: number;
    releaseUpdatedAt: string;
    metadataUpdatedAt: string;
    starsUpdatedAt: string;
    updatedAt: string;
}
export interface CatalogImageMedia {
    preview: string;
    full: string;
}
export interface CatalogMedia {
    list?: CatalogImageMedia;
    screenshots: Array<CatalogImageMedia | null>;
}
export interface HealthScanFinding {
    code: string;
    message: string;
}
export interface HealthScanSnapshot {
    commit: string;
    packageVersion: string;
    scannerVersion: string;
    dshVersion?: string;
    mode: 'static' | 'runtime';
    result: 'pass' | 'warn' | 'fail' | 'unknown';
    checkedAt: string;
    findings: HealthScanFinding[];
}
export interface SkinHealth {
    status: 'healthy' | 'improvements';
    checks: {
        readmeScreenshots: 'pass' | 'improve';
        compatibility: 'pass' | 'improve';
        installation: 'pass' | 'improve';
        installCommand?: 'pass' | 'improve';
        topic?: 'pass' | 'improve';
    };
    suggestions: string[];
    scan?: HealthScanSnapshot;
}
/** Exact artifact a release observation resolved to; never a review decision. */
export interface InstallPolicyResolved {
    version: string;
    commit: string;
    /** Required for npm policies; the tarball SRI the installer must match. */
    integrity?: string;
    gitHead?: string;
    observedAt: string;
}
/**
 * Machine-updated install policy for one catalog entry.
 *
 * This lives in the catalog envelope, never inside a skin entry: published
 * clients validate entries with a closed schema that predates this field.
 */
export interface InstallPolicy {
    schema: 'install-policy-v1';
    mode: 'npm' | 'github';
    package: string;
    range?: string;
    resolved: InstallPolicyResolved;
}
export interface CatalogFile {
    schemaVersion: number;
    generatedAt: string;
    skins: SkinEntry[];
    displayCopy?: CatalogDisplayCopy;
    /** Continuous per-skin-age heat data; kept outside entries for old-client compatibility. */
    heat?: Record<string, SkinHeat>;
    /** Release observations; kept outside entries so old clients keep using the v1 install fields. */
    installPolicies?: Record<string, InstallPolicy>;
}
/**
 * Continuous momentum normalized by the skin's own observed age. `asOf` is
 * the UTC day of the catalog build.
 */
export interface SkinHeat {
    ageDays: number;
    starsPerDay: number;
    starGrowthPerDay: number;
    commitsPerDay: number;
    pullsPerDay: number;
    issuesPerDay: number;
    score: number;
    asOf: string;
}
export interface CatalogSkin extends SkinEntry {
    githubStars: number;
    starsStale: boolean;
    starsUpdatedAt: string;
    recommendations: string[];
    localizedCopy?: LocalizedSkinCopy;
    heat?: SkinHeat;
}
export type InstallationState = 'missing' | 'installed' | 'updating' | 'broken';
export type ActivationState = 'inactive' | 'active' | 'switching' | 'restart-required' | 'unavailable';
export type SkinSourceMigration = {
    target: string;
    currentSource: string;
    kind?: undefined;
} | {
    target: string;
    currentSource: string;
    kind: 'local';
    currentVersion: string;
    targetVersion: string;
    context: string;
    downgrade: boolean;
};
export interface SkinRuntimeState {
    skinId: string;
    installation: InstallationState;
    activation: ActivationState;
    primary: boolean;
    pinned: boolean;
    installedVersion: string | null;
    installedSpec: string | null;
    installedAt: string | null;
    lastOperatedAt: string | null;
    updateAvailable: boolean;
    clientModule?: boolean;
    /** A browser-local selection check may refine only this inferred restart reason. */
    restartSource?: 'selection';
    /** This receipt only has to stop a running skin; a confirmed stop clears it. */
    restartOnlyToStop?: boolean;
    /** Every managed Host row matches the current complete enabled selection. */
    selectionHostApplied?: boolean;
    /** Complete managed Host selection, including asynchronous apply/dispose phases. */
    selectionHostStatus?: 'applied' | 'switching' | 'restart-required' | 'unavailable';
    /** Complete browser selection; absent means its package identities could not be verified. */
    selectionClientTargets?: Array<{
        package: string;
        active: boolean;
    }>;
    artifactRisk?: SkinArtifactRisk;
    sourceMigration?: SkinSourceMigration;
    error?: string;
    errorKey?: OperationMessageFields['messageKey'];
    errorParams?: OperationMessageFields['messageParams'];
}
export interface InstalledClientPlugin {
    package: string;
    version: string | null;
    spec: string;
    rowIds: string[];
    registered: boolean;
}
export type InstallConflictKind = 'package' | 'repository' | 'row' | 'loader';
export interface InstallConflict {
    kind: InstallConflictKind;
    incoming: string;
    existing: string;
    identifiers: string[];
}
export type SelectionOperationKind = 'activate' | 'deactivate' | 'pin' | 'unpin';
export type OperationKind = 'install' | SelectionOperationKind | 'update' | 'migrate' | 'uninstall';
export type OperationPhase = 'queued' | 'resolving' | 'downloading' | 'installing' | 'validating' | 'activating' | 'waiting' | 'cancelling' | 'cancelled' | 'done' | 'failed';
export type OperationRetryAction = 'retry' | 'approve-build' | 'approve-release-age' | 'approve-artifact' | 'repair-configuration';
/** What the user must do after an automatic install could not finish. */
export type ManualFollowUp = 'uninstall-then-add' | 'enable' | 'install' | 'check';
export interface SkinArtifactRisk {
    context: string;
    packageName: string;
    version: string;
    warnings: string[];
}
export interface OperationFailure extends OperationMessageFields {
    kind: 'release-age' | 'network' | 'fetch-timeout' | 'build-approval' | 'fetch-404' | 'existing-source-unreachable' | 'adding-to-root' | 'not-a-workspace' | 'unexpected-store' | 'compatibility' | 'conflict' | 'command' | 'lockfile-outdated' | 'lockfile-broken' | 'script-timeout' | 'pnpm-missing' | 'no-matching-version' | 'disk-full' | 'permission' | 'integrity' | 'configuration-override';
    message: string;
    code?: string;
    desiredEnabled?: boolean;
    targetSkinId?: string;
    configurationOverride?: import('./configuration-override-types.ts').ConfigurationOverridePlan;
    packageName?: string;
    unreachableSource?: {
        repository: string;
        commit: string;
    };
    releaseAgeTarget?: {
        packageName: string;
        version: string;
    };
    artifactRisk?: SkinArtifactRisk;
    manualSpec?: string;
    /** Set only when the failed step is known. Absent manualSpec failures are ordinary installs. */
    manualFollowUp?: ManualFollowUp;
    /** An exact verified target that the official Desktop panel may prefill after a failure. */
    fallbackSpec?: string;
    buildKeys?: string[];
    action?: OperationRetryAction;
    conflicts?: InstallConflict[];
}
export interface Operation extends OperationMessageFields, OperationStepFields {
    id: string;
    kind: OperationKind;
    skinId: string;
    /** Explicit secondary skins selected in the combined activation confirmation. */
    preservedSkinIds?: string[];
    /** Per-skin contexts accepted in the combined activation confirmation. */
    preservedSkinApprovals?: Record<string, {
        compatibilityContext: string;
        artifactContext?: string;
    }>;
    /** Binds the activation selection to the state shown before confirmation. */
    selectionContext?: string;
    phase: OperationPhase;
    message?: string;
    cancelable?: boolean;
    application?: 'applied' | 'restart-required' | 'overridden' | 'failed' | 'cancelled';
    restartRequired?: boolean;
    downloadedBytes?: number;
    totalBytes?: number;
    bytesPerSecond?: number;
    step?: string;
    stepStartedAt?: string;
    attempt?: number;
    lastOutputAt?: string;
    pnpmStage?: 'resolving' | 'downloading' | 'linking' | 'building';
    failure?: OperationFailure;
    startedAt: string;
    finishedAt?: string;
}
export interface PersistedMarketState {
    version: 1;
    activeSkinId: string | null;
    disabledSkinIds: string[];
    pinnedSkinIds?: string[];
    /** Exact reviewed target and installed bytes acknowledged by the user. */
    artifactAcknowledgements?: Record<string, string>;
    pendingRestart?: {
        pid: number;
        skinIds: string[];
        id?: string;
        /** First-install artifact hashes; only the same confirmed live build can discharge them. */
        inferredInstalls?: Record<string, string>;
        /** Skin ids whose only restart reason is an unverified browser selection change. */
        selectionChanges?: string[];
        /** Main and owned companion/loader artifacts bound to each selection inference. */
        selectionArtifacts?: Record<string, string>;
        /** Skins that were disabled while running; a confirmed stop no longer needs a restart. */
        stoppedSkinIds?: string[];
    };
    activity?: Record<string, SkinActivity>;
    /** Companion packages linked to installed owner skins. */
    managedCompanions?: Record<string, ManagedCompanionState>;
    /** Non-primary loader rows introduced by a market install. */
    managedLoaders?: Record<string, ManagedLoaderState>;
}
export interface ManagedCompanionState {
    ownerSkinIds: string[];
    /** Only packages installed by the market may be removed with their last owner. */
    installedByMarket: boolean;
}
export interface ManagedLoaderState {
    id: string;
    name?: string;
    packageName?: string;
    ownerSkinIds: string[];
}
export interface SkinActivity {
    installedAt?: string;
    updatedAt?: string;
    usedAt?: string;
}
export interface LoaderEntry {
    options: {
        id?: string;
        name?: string;
        disabled?: boolean | null;
    };
    fiber?: unknown;
    update(options: {
        disabled: boolean | null;
    }, create?: boolean, force?: boolean): Promise<void>;
}
