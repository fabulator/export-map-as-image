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
    getRouteWeight,
    RENDER_SCALE,
    ROUTE_COLOR,
    shouldMergeEndpoints,
} from './routeStyle';

type Leaflet = Awaited<ReturnType<typeof importLeaflet>>['leaflet'];

const addEndpointMarkers = (leaflet: Leaflet, map: Map, points: [number, number][], radius: number) => {
    const endpoints = getEndpoints(points);
    if (!endpoints) {
        return;
    }

    const marker = { fillOpacity: 1, opacity: 1, radius, weight: 2 * RENDER_SCALE };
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

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    map._size = new leaflet.Point(width * RENDER_SCALE, height * RENDER_SCALE);

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    map._resetView(map.getCenter(), map.getZoom());

    // Bigger tile slots one zoom level up keep the same view while drawing @2x tiles at full resolution.
    leaflet.tileLayer(urlTemplate, { tileSize: 256 * RENDER_SCALE, zoomOffset: -1 }).addTo(map);

    const baseWeight = getRouteWeight(width);
    const weight = baseWeight * RENDER_SCALE;
    const lineStyle = { lineCap: 'round', lineJoin: 'round', smoothFactor: 1 } as const;

    leaflet
        .polyline(points, {
            ...lineStyle,
            color: CASING_COLOR,
            opacity: CASING_OPACITY,
            weight: getCasingWeight(baseWeight) * RENDER_SCALE,
        })
        .addTo(map);

    const route = leaflet.polyline(points, { ...lineStyle, color: ROUTE_COLOR, opacity: 1, weight }).addTo(map);

    const padding = getPadding(width, height) * RENDER_SCALE;
    map.fitBounds(route.getBounds(), { padding: [padding, padding] });

    // Markers need pixel positions, so they are placed after the final view is set.
    addEndpointMarkers(leaflet, map, points, getMarkerRadius(baseWeight) * RENDER_SCALE);

    const response = await generateImageFromMap(map);

    close();

    return response;
};
