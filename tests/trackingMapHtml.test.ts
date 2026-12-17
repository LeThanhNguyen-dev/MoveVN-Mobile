import { describe, expect, it, vi } from "vitest";
import { buildTrackingMapHtml } from "@/features/gps/components/trackingMapHtml";

describe("tracking map html", () => {
  const html = buildTrackingMapHtml({ latitude: 16.03249, longitude: 108.21091 }, "#7c3aed", "#ffffff");

  it("exposes the rewind helpers used by the coordinate log", () => {
    expect(html).toContain("window.showPoint=");
    expect(html).toContain("window.clearPoint=");
    expect(html).toContain("inspect-pin");
    expect(html).toContain("window.setRoutes=");
  });

  it("only fits the route bounds when explicitly requested", () => {
    const fitBounds = vi.fn();
    const layer = { addTo: vi.fn().mockReturnThis(), setLatLng: vi.fn(), setIcon: vi.fn() };
    const map = { setView: vi.fn(), panTo: vi.fn(), on: vi.fn(), invalidateSize: vi.fn(), fitBounds, removeLayer: vi.fn() };
    const leaflet = { map: () => map, tileLayer: () => layer, marker: () => layer, divIcon: vi.fn(), polyline: vi.fn(() => layer), latLngBounds: (points: unknown) => points };
    const api = {} as { setRoutes: (points: number[][][], fit?: boolean) => void };
    const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)![1]!;
    new Function("window", "L", "setTimeout", script)(api, leaflet, (callback: () => void) => callback());
    const segments = [[[16, 108], [16.1, 108.1]], [[17, 109], [17.1, 109.1]]];
    api.setRoutes(segments, false);
    expect(fitBounds).not.toHaveBeenCalled();
    expect(leaflet.polyline).toHaveBeenCalledTimes(2);
    api.setRoutes(segments, true);
    expect(fitBounds).toHaveBeenCalledOnce();
    expect(fitBounds.mock.calls[0]![0]).toEqual(segments.flat());
  });
});
