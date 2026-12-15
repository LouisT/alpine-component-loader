import type { ACLComponentOptions } from './index.js';

export { default, ACLLoadError, createIndexedDBPersistenceAdapter } from './index.js';
export type * from './index.js';

export function startAutoLoader(): Promise<void>;

declare global {
    interface Window {
        AlpineComponentLoaderConfig?: Partial<ACLComponentOptions>;
    }
}
