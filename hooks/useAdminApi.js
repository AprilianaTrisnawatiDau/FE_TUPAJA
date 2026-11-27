"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/services/api";


/**
 * useAdminApi — custom hook untuk konsumsi API di halaman admin.
 *
 * Contoh pemakaian:
 *
 * // GET data (otomatis fetch saat mount, support refetch)
 * const { data, loading, error, refetch } = useAdminApi("/menus");
 *
 * // GET dengan kondisi (misal butuh token / belum siap)
 * const { data } = useAdminApi("/orders", { enabled: !!user });
 *
 * // POST/PUT/DELETE manual
 * const { request, loading, error, reset } = useAdminMutation();
 * await request("/menus", { method: "POST", body: JSON.stringify(payload) });
 */

export function useAdminApi(endpoint, options = {}) {
  const {
    enabled = true, // false = jangan fetch dulu
    deps = [], // dependency tambahan untuk re-fetch
    initialData = null,
    transform, // optional: fn(result) => data
    onSuccess,
    onError,
  } = options;

  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const depsKey = JSON.stringify(deps);
  const fetchData = useCallback(async () => {
    if (!endpoint || !enabled) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const result = await apiFetch(endpoint, { signal: controller.signal });
      if (!mountedRef.current || controller.signal.aborted) return;

      const finalData = transform ? transform(result) : result;
      setData(finalData);
      onSuccess?.(finalData);
      return finalData;
    } catch (err) {
      if (err.name === "AbortError") return;
      if (!mountedRef.current) return;
      setError(err);
      onError?.(err);
      return undefined;
    } finally {
      if (mountedRef.current && !controller.signal.aborted) {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, enabled, depsKey]);

  useEffect(() => {
    // defer agar setState sinkron pada body effect tidak memicu cascading render
    const t = setTimeout(fetchData, 0);
    return () => {
      clearTimeout(t);
      abortRef.current?.abort();
    };
  }, [fetchData]);

  return { data, setData, loading, error, refetch: fetchData };
}

export function useAdminMutation() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const reset = useCallback(() => {
    setError(null);
    setLoading(false);
  }, []);

  const request = useCallback(async (endpoint, options = {}) => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch(endpoint, options);
      return result;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { request, loading, error, reset };
}

/** Helper singkat untuk method umum */
export function useAdminCreate(endpoint) {
  const { request, ...rest } = useAdminMutation();
  const create = useCallback(
    (payload, options = {}) =>
      request(endpoint, {
        method: "POST",
        body: payload instanceof FormData ? payload : JSON.stringify(payload),
        ...options,
      }),
    [endpoint, request]
  );
  return { create, ...rest };
}

export function useAdminUpdate(endpoint) {
  const { request, ...rest } = useAdminMutation();
  const update = useCallback(
    (id, payload, options = {}) =>
      request(`${endpoint}/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: payload instanceof FormData ? payload : JSON.stringify(payload),
        ...options,
      }),
    [endpoint, request]
  );
  return { update, ...rest };
}

export function useAdminDelete(endpoint) {
  const { request, ...rest } = useAdminMutation();
  const remove = useCallback(
    (id, options = {}) =>
      request(`${endpoint}/${encodeURIComponent(id)}`, { method: "DELETE", ...options }),
    [endpoint, request]
  );
  return { remove, ...rest };
}

export default useAdminApi;
