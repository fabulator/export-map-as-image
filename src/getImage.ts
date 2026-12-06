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
    ROUTE_COLOR,
    shouldMergeEndpoints,
} from './routeStyle';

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
    map._size = new leaflet.Point(width, height);

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    map._resetView(map.getCenter(), map.getZoom());

    leaflet.tileLayer(urlTemplate).addTo(map);

    const weight = getRouteWeight(width);
    const lineStyle = { lineCap: 'round', lineJoin: 'round', smoothFactor: 1 } as const;

    leaflet.polyline(points, { ...lineStyle, color: CASING_COLOR, opacity: CASING_OPACITY, weight: getCasingWeight(weight) }).addTo(map);

    const route = leaflet.polyline(points, { ...lineStyle, color: ROUTE_COLOR, opacity: 1, weight }).addTo(map);

    const padding = getPadding(width, height);
    map.fitBounds(route.getBounds(), { padding: [padding, padding] });

    // Markers need pixel positions, so they are placed after the final view is set.
    const endpoints = getEndpoints(points);
    if (endpoints) {
        const radius = getMarkerRadius(weight);
        const marker = { fillOpacity: 1, opacity: 1, radius, weight: 2 };
        const start = map.latLngToContainerPoint(endpoints.start);
        const finish = map.latLngToContainerPoint(endpoints.finish);

        if (!shouldMergeEndpoints(start, finish, radius)) {
            leaflet.circleMarker(endpoints.start, { ...marker, color: ROUTE_COLOR, fillColor: '#ffffff' }).addTo(map);
        }

        leaflet.circleMarker(endpoints.finish, { ...marker, color: '#ffffff', fillColor: ROUTE_COLOR }).addTo(map);
    }

    const response = await generateImageFromMap(map);

    close();

    return response;
};
