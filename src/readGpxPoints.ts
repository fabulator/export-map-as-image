import { _experimentalParseGpx } from 'gpx-builder';

export const readGpxPoints = (xml: string): [number, number][] => {
    const gpx = _experimentalParseGpx(xml);

    return gpx.toObject().trk?.[0]?.trkseg?.[0]?.trkpt.map((pt) => [pt.attributes.lat, pt.attributes.lon] as [number, number]) || [];
};
