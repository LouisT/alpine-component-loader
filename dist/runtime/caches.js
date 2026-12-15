// @license AlpineComponentLoader
// Copyright (c) LouisT
// Licensed under the MIT license in the repository root

// Allocate runtime caches for one owner; implementation imports remain shared
export const createRuntimeCaches = ()=>({
        styleSheetCache: new Map(),
        scriptLoadCache: new Map(),
        styleLoadPromiseCache: new Map(),
        templateLoadCache: new Map(),
        templateLoadMetaCache: new Map()
    });
