export const ROUTE_COLOR = '#bf2e28';
export const CASING_COLOR = '#3a0d0b';
export const CASING_OPACITY = 0.4;

// Bump whenever the rendered look changes, so cached images get regenerated.
export const STYLE_VERSION = 3;

// Output is rendered at this multiple of the requested size, so it stays sharp on HiDPI screens
// (tiles must be @2x). The blog resizes it down via imgproxy.
export const RENDER_SCALE = 2;

type LatLng = [number, number];
type PixelPoint = { x: number; y: number };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const getRouteWeight = (width: number): number => clamp(Math.round(width / 200), 3, 6);

export const getCasingWeight = (routeWeight: number): number => routeWeight + 3;

export const getMarkerRadius = (routeWeight: number): number => routeWeight + 2;

export const getPadding = (width: number, height: number): number => Math.round(Math.min(width, height) * 0.08);

export const getEndpoints = (points: LatLng[]): { finish: LatLng; start: LatLng } | undefined => {
    if (points.length < 2) {
        return undefined;
    }

    return { finish: points[points.length - 1], start: points[0] };
};

export const shouldMergeEndpoints = (start: PixelPoint, finish: PixelPoint, radius: number): boolean =>
    Math.hypot(finish.x - start.x, finish.y - start.y) < radius * 2;
