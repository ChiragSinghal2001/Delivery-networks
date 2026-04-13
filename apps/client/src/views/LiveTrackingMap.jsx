import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Package, Clock } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Replace with your actual backend URL when deployed
const SOCKET_URL = 'http://localhost:8085';

// Custom Map Icons
const createDivIcon = (color) => new L.divIcon({
  html: `<div style="background-color: ${color}; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.3);"></div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const dropIcon = createDivIcon('#10b981'); // Emerald
const pickupIcon = createDivIcon('#a855f7'); // Purple
const driverIcon = createDivIcon('#3b82f6'); // Blue

const agentIcon = createDivIcon('#9ca3af'); // Gray for idle agents

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    0.5 - Math.cos(dLat)/2 + 
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    (1 - Math.cos(dLon))/2;
  return R * 2 * Math.asin(Math.sqrt(a));
};

const LiveTrackingMap = ({ delivery, senderId }) => {
  const [driverLoc, setDriverLoc] = useState(null); // Assigned driver
  const [nearbyAgents, setNearbyAgents] = useState([]);
  const [isConnected, setIsConnected] = useState(false);

  // Safely extract dynamically sent MongoDB Coordinates
  // Note: MongoDB format is [lng, lat]
  const pickupLng = delivery?.pickupLocation?.coordinates?.[0] || -122.4194;
  const pickupLat = delivery?.pickupLocation?.coordinates?.[1] || 37.7749;
  
  const dropLng = delivery?.dropLocation?.coordinates?.[0] || -122.2712;
  const dropLat = delivery?.dropLocation?.coordinates?.[1] || 37.8044;
  
  const pickupLoc = { lat: pickupLat, lng: pickupLng };
  const dropLoc = { lat: dropLat, lng: dropLng };
  
  const tripDistance = calculateDistance(pickupLoc.lat, pickupLoc.lng, dropLoc.lat, dropLoc.lng).toFixed(2);

  useEffect(() => {
    // 1. Initialize Socket Connection
    const socket = io(SOCKET_URL);

    // 2. Authenticate and join the specific sender room to listen for driver updates
    socket.emit('join', { userId: senderId, role: 'BUSINESS' });

    socket.on('connect', () => {
       setIsConnected(true);
       // Immediately fetch all nearby agents
       socket.emit('request_nearby_agents');
    });
    
    socket.on('disconnect', () => setIsConnected(false));

    // 3. Listen for specific assigned driver updates
    socket.on('driver_location', (data) => {
      if (data.deliveryId === delivery?._id) {
        setDriverLoc({ lat: data.lat, lng: data.lng });
      }
    });

    // 4. Listen for nearby agents list
    socket.on('nearby_agents', (agents) => {
      setNearbyAgents(agents);
    });

    // Cleanup on unmount
    return () => {
      socket.disconnect();
    };
  }, [delivery, senderId]);

  return (
    <div className="w-full max-w-4xl mx-auto rounded-3xl overflow-hidden bg-neutral-800 border border-neutral-700 shadow-2xl">
      {/* Header Info */}
      <div className="p-6 bg-neutral-800 flex items-center justify-between border-b border-neutral-700">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Package className="text-blue-400" /> Delivery #{delivery?._id?.substring(0, 8) || 'Mock'}
          </h2>
          <p className="text-neutral-400 text-sm mt-1 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
            {isConnected ? 'Live Tracking Active' : 'Connecting to Server...'}
          </p>
        </div>
        <div className="flex bg-neutral-700 rounded-xl p-3 gap-6">
          <div className="flex flex-col">
            <span className="text-xs text-neutral-400 uppercase tracking-wider">Distance</span>
            <span className="font-semibold text-emerald-400">{tripDistance} km</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-neutral-400 uppercase tracking-wider">Agents Nearby</span>
            <span className="font-semibold flex items-center gap-1">{nearbyAgents.length} Active</span>
          </div>
        </div>
      </div>

      {/* Real Leaflet Map */}
      <div className="w-full h-[500px] bg-neutral-900 relative z-0">
         <MapContainer center={[pickupLoc.lat, pickupLoc.lng]} zoom={11} className="w-full h-full" zoomControl={false}>
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            />
            
            {/* Real Pickup Marker */}
            <Marker position={[pickupLoc.lat, pickupLoc.lng]} icon={pickupIcon}>
              <Popup className="text-black font-semibold">Pickup Location</Popup>
            </Marker>
            
            {/* Real Dropoff Marker */}
            <Marker position={[dropLoc.lat, dropLoc.lng]} icon={dropIcon}>
              <Popup className="text-black font-semibold">Dropoff Location</Popup>
            </Marker>

            {/* In-Transit Driver Marker */}
            {driverLoc && (
              <Marker position={[driverLoc.lat, driverLoc.lng]} icon={driverIcon}>
                <Popup className="text-black font-semibold">Live Assigned Agent</Popup>
              </Marker>
            )}

            {/* Active Idle/Nearby Agents Fleet */}
            {nearbyAgents.map(ag => (
               <Marker key={ag.id} position={[ag.lat, ag.lng]} icon={agentIcon}>
                 <Popup className="text-black text-xs">Agent {ag.id.substring(0, 5)}</Popup>
               </Marker>
            ))}
         </MapContainer>
      </div>
    </div>
  );
};

export default LiveTrackingMap;
