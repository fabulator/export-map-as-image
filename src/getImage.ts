import type { Map } from 'leaflet';
import { prepareDom } from './prepareDom';
import { importLeaflet } from './importLeaflet';
import { generateImageFromMap } from './generateImageFromMap';
import {
    CASING_COLOR,
    CASING_OPACITY,
    getCasingWeight,
    getEndpoints,
    getMarkerRadius,
    getPadding,
    getRenderPlan,
    getRouteWeight,
    RENDER_SCALE,
    ROUTE_COLOR,
    shouldMergeEndpoints,
} from './routeStyle';

type Leaflet = Awaited<ReturnType<typeof importLeaflet>>['leaflet'];

const addEndpointMarkers = (leaflet: Leaflet, map: Map, points: [number, number][], radius: number, scale: number) => {
    const endpoints = getEndpoints(points);
    if (!endpoints) {
        return;
    }

    const marker = { fillOpacity: 1, opacity: 1, radius, weight: 2 * scale };
    const start = map.latLngToContainerPoint(endpoints.start);
    const finish = map.latLngToContainerPoint(endpoints.finish);

    if (!shouldMergeEndpoints(start, finish, radius)) {
        leaflet.circleMarker(endpoints.start, { ...marker, color: ROUTE_COLOR, fillColor: '#ffffff' }).addTo(map);
    }

    leaflet.circleMarker(endpoints.finish, { ...marker, color: '#ffffff', fillColor: ROUTE_COLOR }).addTo(map);
};

export const getImage = async (
    points: [number, number][],
    { width, height }: { height: number; width: number },
    urlTemplate = 'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
) => {
    const close = prepareDom();
    const { leaflet } = await importLeaflet();

    global.L = leaflet;

    const map = leaflet.map(document.createElement('div'), { preferCanvas: true }).setView([52, 4], 10);

    const outputWidth = width * RENDER_SCALE;
    const outputHeight = height * RENDER_SCALE;
    const setSize = (w: number, h: number) => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-expect-error
        map._size = new leaflet.Point(w, h);
    };
    const resetView = (center: ReturnType<Map['getCenter']>, zoom: number) => {
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-expect-error
        map._resetView(center, zoom);
    };

    setSize(outputWidth, outputHeight);
    resetView(map.getCenter(), map.getZoom());

    // Bigger tile slots one zoom level up keep the same view while drawing @2x tiles at full resolution.
    leaflet.tileLayer(urlTemplate, { tileSize: 256 * RENDER_SCALE, zoomOffset: -1 }).addTo(map);

    const bounds = leaflet.latLngBounds(points);
    const padding = getPadding(width, height) * RENDER_SCALE;
    // Map#getBoundsZoom always snaps to whole zoom levels without 3D support (as in jsdom), so fit it by hand.
    const currentZoom = map.getZoom();
    const boundsSize = leaflet
        .bounds(map.project(bounds.getSouthEast(), currentZoom), map.project(bounds.getNorthWest(), currentZoom))
        .getSize();
    const fitScale = Math.min((outputWidth - padding * 2) / boundsSize.x, (outputHeight - padding * 2) / boundsSize.y);
    const fittedZoom = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), map.getScaleZoom(fitScale, currentZoom)));
    const { factor, zoom } = getRenderPlan(fittedZoom);

    // Draw at a whole zoom on a canvas `factor` times bigger, centered on the route; it is scaled down afterwards.
    const scale = RENDER_SCALE * factor;
    setSize(Math.ceil(width * scale), Math.ceil(height * scale));
    resetView(bounds.getCenter(), zoom);

    const baseWeight = getRouteWeight(width);
    const lineStyle = { lineCap: 'round', lineJoin: 'round', smoothFactor: 1 } as const;

    leaflet
        .polyline(points, {
            ...lineStyle,
            color: CASING_COLOR,
            opacity: CASING_OPACITY,
            weight: getCasingWeight(baseWeight) * scale,
        })
        .addTo(map);

    leaflet.polyline(points, { ...lineStyle, color: ROUTE_COLOR, opacity: 1, weight: baseWeight * scale }).addTo(map);

    // Markers need pixel positions, so they are placed after the final view is set.
    addEndpointMarkers(leaflet, map, points, getMarkerRadius(baseWeight) * scale, scale);

    const response = await generateImageFromMap(map, { height: outputHeight, width: outputWidth });

    close();

    return response;
};
