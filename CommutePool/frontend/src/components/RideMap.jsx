import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import L from "leaflet";

const pickupIcon = new L.DivIcon({
  className: "custom-map-marker",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#3858d6;border:4px solid white;box-shadow:0 2px 8px #0004"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const destinationIcon = new L.DivIcon({
  className: "custom-map-marker",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#ed795f;border:4px solid white;box-shadow:0 2px 8px #0004"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function validCoordinates(value) {
  if (!value) return null;

  const latitude = Number(value.latitude);
  const longitude = Number(value.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return [latitude, longitude];
}

function FitRoute({ positions }) {
  const map = useMap();

  useEffect(() => {
    if (positions.length === 1) {
      map.setView(positions[0], 15);
    } else if (positions.length === 2) {
      map.fitBounds(positions, {
        padding: [45, 45],
        maxZoom: 15,
      });
    }
  }, [positions, map]);

  return null;
}

export default function RideMap({
  originCoordinates,
  destinationCoordinates,
  height = 340,
}) {
  // Use coordinates already selected by LocationAutocomplete.
  // Do not make another autocomplete/geocoding request here.
  const pickup = validCoordinates(originCoordinates);
  const drop = validCoordinates(destinationCoordinates);

  const positions = [pickup, drop].filter(Boolean);
  const center = pickup || drop || [12.9716, 77.5946];

  return (
    <div className="map-shell" style={{ height, width: "100%" }}>
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {pickup && (
          <Marker position={pickup} icon={pickupIcon}>
            <Popup>Pickup location</Popup>
          </Marker>
        )}

        {drop && (
          <Marker position={drop} icon={destinationIcon}>
            <Popup>Destination</Popup>
          </Marker>
        )}

        {pickup && drop && (
          <Polyline
            positions={[pickup, drop]}
            pathOptions={{
              color: "#3858d6",
              weight: 4,
              dashArray: "8 8",
            }}
          />
        )}

        <FitRoute positions={positions} />
      </MapContainer>
    </div>
  );
}
