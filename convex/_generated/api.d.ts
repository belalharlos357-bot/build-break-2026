/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as checkpoints from "../checkpoints.js";
import type * as http from "../http.js";
import type * as incidents from "../incidents.js";
import type * as lib_extract from "../lib/extract.js";
import type * as voice from "../voice.js";
import type * as voiceStorage from "../voiceStorage.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  checkpoints: typeof checkpoints;
  http: typeof http;
  incidents: typeof incidents;
  "lib/extract": typeof lib_extract;
  voice: typeof voice;
  voiceStorage: typeof voiceStorage;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
