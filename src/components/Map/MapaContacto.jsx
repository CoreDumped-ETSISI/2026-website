
import { useEffect, useMemo, useRef, useState } from 'react';
import { useComputedColorScheme } from '@mantine/core';
import {
    MapContainer,
    TileLayer,
    Marker,
    Popup
} from 'react-leaflet';

import L from 'leaflet';

import {
    IconMapPin,
    IconExternalLink
} from '@tabler/icons-react';

import {
    Stack,
    Text,
    Anchor,
    Group
} from '@mantine/core';

import { CoreSkeleton, getDevSlowDelay, useDelayedLoading } from "../../common/Loading/Loading";
import { msg, useT } from "../../i18n/lang";
import "leaflet/dist/leaflet.css";
import "./MapaContacto.css";
// Marcador personalizado
const createMarkerIcon = () => {
    return L.divIcon({
        className: 'custom-map-marker-wrapper',
        html: `
      <div class="custom-map-marker">
        <span class="custom-map-marker-dot"></span>
      </div>
    `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -20]
    });
};

function ContactMap({
                                       position = [40.390390, -3.628412],
                                       name = msg('Nuestra ubicación'),
                                       address = msg('Madrid, España'),
                                       description = msg('Ven a conocernos.'),
                                       zoom = 16,
                                       height = 420
                                   }) {
    const t = useT();
    const colorScheme = useComputedColorScheme('light');

    const markerIcon = useMemo(
        () => createMarkerIcon(),
        []
    );

    const isDark = colorScheme === 'dark';
    const style = isDark ? 'dark_all' : 'light_all';
    const cartoKey = (import.meta.env.VITE_CARTO_KEY || '').trim();
    const tileUrl = `https://{s}.basemaps.cartocdn.com/${style}/{z}/{x}/{y}{r}.png${cartoKey ? `?key=${encodeURIComponent(cartoKey)}` : ''}`;


    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${position[0]},${position[1]}`;

    const [tilesReady, setTilesReady] = useState(false);
    const tileErrorCountRef = useRef(0);
    const delayTimerRef = useRef(null);
    const { showSkeleton } = useDelayedLoading(!tilesReady, 150);

    useEffect(() => {
        clearTimeout(delayTimerRef.current);
        tileErrorCountRef.current = 0;
        setTilesReady(false);
        return () => clearTimeout(delayTimerRef.current);
    }, [tileUrl]);

    const tileEventHandlers = useMemo(
        () => ({
            load: () => {
                const devDelay = getDevSlowDelay('media');
                if (devDelay > 0) {
                    clearTimeout(delayTimerRef.current);
                    delayTimerRef.current = setTimeout(() => setTilesReady(true), devDelay);
                } else {
                    setTilesReady(true);
                }
            },
            tileerror: () => {
                tileErrorCountRef.current += 1;
                if (tileErrorCountRef.current >= 4) {
                    setTilesReady(true);
                }
            },
        }),
        []
    );

    return (
        <div
            className={`contact-map ${isDark ? 'dark' : 'light'}`}
            style={{ height }}
            aria-busy={!tilesReady}
        >
            {!tilesReady && showSkeleton && (
                <CoreSkeleton
                    className="contact-map-skeleton"
                    h="100%"
                    w="100%"
                    radius={0}
                    aria-hidden="true"
                />
            )}
            <MapContainer
                center={position}
                zoom={zoom}
                scrollWheelZoom={false}
                zoomControl={true}
                className="contact-map-container"
            >
                <TileLayer
                    key={tileUrl}
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
                    url={tileUrl}
                    subdomains="abcd"
                    maxZoom={20}
                    eventHandlers={tileEventHandlers}
                />

                <Marker
                    position={position}
                    icon={markerIcon}
                >
                    <Popup>
                        <Stack gap={6} className="contact-map-popup">
                            <Text fw={700} size="sm">
                                {t(name)}
                            </Text>

                            <Group gap={5} wrap="nowrap">
                                <IconMapPin size={15} />

                                <Text size="xs">
                                    {t(address)}
                                </Text>
                            </Group>

                            <Text size="xs" c="dimmed">
                                {t(description)}
                            </Text>

                            <Anchor
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                size="xs"
                            >
                                {t("Cómo llegar")}

                                <IconExternalLink
                                    size={13}
                                    style={{ verticalAlign: 'middle', marginLeft: 4 }}
                                />
                            </Anchor>
                        </Stack>
                    </Popup>
                </Marker>
            </MapContainer>
        </div>
    );
}
export default ContactMap;