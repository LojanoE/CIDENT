// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAutoguardado } from "./useAutoguardado";

describe("useAutoguardado", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("guarda una sola vez tras la espera, aunque cambie varias veces", async () => {
    const guardar = vi.fn(async () => true);
    const { rerender, result } = renderHook((p: { firma: string }) =>
      useAutoguardado({ firma: p.firma, sucio: true, activo: true, guardar, retrasoMs: 1000 }),
      { initialProps: { firma: "a" } },
    );
    rerender({ firma: "ab" });
    rerender({ firma: "abc" });
    expect(result.current.estado).toBe("pendiente");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(result.current.estado).toBe("guardado");
  });

  it("marca inválido cuando no se pudo guardar por validación", async () => {
    const guardar = vi.fn(async () => false);
    const { result } = renderHook(() =>
      useAutoguardado({ firma: "x", sucio: true, activo: true, guardar, retrasoMs: 10 }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(result.current.estado).toBe("invalido");
  });

  it("no guarda en solo lectura ni sin cambios", async () => {
    const guardar = vi.fn(async () => true);
    renderHook(() => useAutoguardado({ firma: "x", sucio: true, activo: false, guardar, retrasoMs: 10 }));
    renderHook(() => useAutoguardado({ firma: "x", sucio: false, activo: true, guardar, retrasoMs: 10 }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(guardar).not.toHaveBeenCalled();
  });

  it("guarda lo pendiente al desmontar", async () => {
    const guardar = vi.fn(async () => true);
    const { unmount } = renderHook(() =>
      useAutoguardado({ firma: "x", sucio: true, activo: true, guardar, retrasoMs: 5000 }),
    );
    unmount();
    expect(guardar).toHaveBeenCalledTimes(1);
  });
});
