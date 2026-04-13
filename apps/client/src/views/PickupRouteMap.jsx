import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { AlertCircle, Navigation } from 'lucide-react';

// Custom Map Icons
const createDivIcon = (color, label) => new L.divIcon({
  html: `<div style="background-color: ${color}; width: 32px; height: 32px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; color: white; font-size: 12px; font-weight: bold;">${label}</div>`,
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 16]
});

const pickupIcon = createDivIcon('#3b82f6', 'P'); // Blue for Pickup
const agentIcon = createDivIcon('#10b981', 'A'); // Green for Agent

export default function PickupRouteMap({ delivery, agentLocation, onRouteUpdate }) {
  const [route, setRoute] = useState([]);
  const [routeDistance, setRouteDistance] = useState(0);
  const [routeDuration, setRouteDuration] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(agentLocation);

  // Notify parent when route updates
  useEffect(() => {
    if (onRouteUpdate && routeDistance && routeDuration) {
      onRouteUpdate({ distance: routeDistance, duration: routeDuration });
    }
  }, [routeDistance, routeDuration, onRouteUpdate]);

  // Extract coordinates from delivery
  const pickupLat = delivery?.pickupLocation?.coordinates?.[1] || 37.7749;
  const pickupLng = delivery?.pickupLocation?.coordinates?.[0] || -122.4194;

  const pickupCoords = [pickupLat, pickupLng];
  const agentCoords = currentLocation ? [currentLocation.lat, currentLocation.lng] : null;

  // Fetch route from OSRM (Open Source Routing Machine)
  useEffect(() => {
    const fetchRoute = async () => {
      if (!agentCoords) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Using OSRM public API - free routing service
        const url = `https://router.project-osrm.org/route/v1/driving/${agentCoords[1]},${agentCoords[0]};${pickupLng},${pickupLat}?overview=full&geometries=geojson`;

        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch route');

        const data = await response.json();

        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const coordinates = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          const distance = (route.distance / 1000).toFixed(2);
          const duration = Math.round(route.duration / 60);
          setRoute(coordinates);
          setRouteDistance(distance);
          setRouteDuration(duration);
          if (onRouteUpdate) {
            onRouteUpdate({ distance, duration });
          }
        } else {
          setError('No route found');
        }
      } catch (err) {
        console.error('Error fetching route:', err);
        setError(err.message);
        // Fallback: draw straight line
        if (agentCoords) {
          setRoute([agentCoords, pickupCoords]);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchRoute();
  }, [delivery, pickupLat, pickupLng, agentCoords, onRouteUpdate]);

  // Update agent location in real-time
  useEffect(() => {
    const interval = setInterval(() => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            setCurrentLocation({ lat: latitude, lng: longitude });
          },
          (error) => {
            console.error('Error getting location:', error);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
        );
      }
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  // Calculate center point between agent and pickup
  const centerLat = agentCoords ? (agentCoords[0] + pickupLat) / 2 : pickupLat;
  const centerLng = agentCoords ? (agentCoords[1] + pickupLng) / 2 : pickupLng;

  return (
    <div className="w-full h-full relative">
      {error && (
        <div className="absolute top-4 left-4 bg-red-500/20 border border-red-500 text-red-400 px-4 py-2 rounded-lg flex items-center gap-2 z-50">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      <MapContainer
        center={[centerLat, centerLng]}
        zoom={14}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; OpenStreetMap contributors'
        />

        {/* Route Path */}
        {route.length > 0 && (
          <Polyline
            positions={route}
            color="#3b82f6"
            weight={3}
            opacity={0.7}
            dashArray="5, 5"
          />
        )}

        {/* Pickup Location */}
        <Marker position={pickupCoords} icon={pickupIcon}>
          <Popup>
            <div className="text-sm">
              <p className="font-bold">Pickup Location</p>
              <p>{delivery?.pickupLocation?.address || 'Pickup'}</p>
              <p className="text-xs text-gray-600">
                {pickupLat.toFixed(4)}, {pickupLng.toFixed(4)}
              </p>
            </div>
          </Popup>
        </Marker>

        {/* Agent Current Location */}
        {currentLocation && agentCoords && (
          <>
            <Circle
              center={agentCoords}
              radius={50}
              color="#10b981"
              fill={true}
              fillColor="#10b981"
              fillOpacity={0.2}
            />
            <Marker position={agentCoords} icon={agentIcon}>
              <Popup>
                <div className="text-sm">
                  <p className="font-bold flex items-center gap-2">
                    <Navigation size={14} /> Your Location (Live)
                  </p>
                  <p className="text-xs text-gray-600">
                    {currentLocation.lat.toFixed(4)}, {currentLocation.lng.toFixed(4)}
                  </p>
                </div>
              </Popup>
            </Marker>
          </>
        )}
      </MapContainer>

      {/* Route Info */}
      {!loading && route.length > 0 && (
        <div className="absolute bottom-4 left-4 bg-neutral-900 border border-neutral-700 rounded-lg p-3 text-sm text-white z-50">
          <div className="space-y-1">
            <p className="flex justify-between gap-8">
              <span className="text-neutral-400">Distance:</span>
              <span className="font-bold">{routeDistance} km</span>
            </p>
            <p className="flex justify-between gap-8">
              <span className="text-neutral-400">Est. Time:</span>
              <span className="font-bold">{routeDuration} min</span>
            </p>
          </div>
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="bg-neutral-900 border border-neutral-700 rounded-lg p-4 text-white">
            <p>Loading route...</p>
          </div>
        </div>
      )}
    </div>
  );
}
