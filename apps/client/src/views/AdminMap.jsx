import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Users, MapPin } from 'lucide-react';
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

const agentIcon = createDivIcon('#3b82f6'); // Blue for active agents

const AdminMap = () => {
  const [activeAgents, setActiveAgents] = useState([]);
  const [isConnected, setIsConnected] = useState(false);

  // Default center, perhaps business location
  const centerLat = 37.7749;
  const centerLng = -122.4194;

  useEffect(() => {
    // 1. Initialize Socket Connection
    const socket = io(SOCKET_URL);

    // 2. Join as ADMIN
    socket.emit('join', { role: 'ADMIN' });

    socket.on('connect', () => {
       setIsConnected(true);
       // Immediately fetch all active agents
       socket.emit('request_nearby_agents');
    });
    
    socket.on('disconnect', () => setIsConnected(false));

    // 3. Listen for active agents updates
    socket.on('active_agents_update', (agents) => {
      setActiveAgents(agents);
    });

    // 4. Initial nearby_agents response
    socket.on('nearby_agents', (agents) => {
      setActiveAgents(agents);
    });

    // Cleanup on unmount
    return () => {
      socket.disconnect();
    };
  }, []);

  return (
    <div className="w-full max-w-6xl mx-auto rounded-3xl overflow-hidden bg-neutral-800 border border-neutral-700 shadow-2xl">
      {/* Header Info */}
      <div className="p-6 bg-neutral-800 flex items-center justify-between border-b border-neutral-700">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <MapPin className="text-blue-400" /> Live Agent Tracking
          </h2>
          <p className="text-neutral-400 text-sm mt-1 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
            {isConnected ? 'Real-time Updates Active' : 'Connecting to Server...'}
          </p>
        </div>
        <div className="flex bg-neutral-700 rounded-xl p-3 gap-6">
          <div className="flex flex-col">
            <span className="text-xs text-neutral-400 uppercase tracking-wider">Active Agents</span>
            <span className="font-semibold text-blue-400 flex items-center gap-1">{activeAgents.length}</span>
          </div>
        </div>
      </div>

      {/* Real Leaflet Map */}
      <div className="w-full h-[500px] bg-neutral-900 relative z-0">
         <MapContainer center={[centerLat, centerLng]} zoom={11} className="w-full h-full" zoomControl={false}>
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            />
            
            {/* Active Agents Markers */}
            {activeAgents.map(agent => (
               <Marker key={agent.id} position={[agent.lat, agent.lng]} icon={agentIcon}>
                 <Popup className="text-black text-xs">
                   Agent {agent.id.substring(0, 8)}<br/>
                   Last updated: {new Date(agent.timestamp).toLocaleTimeString()}
                 </Popup>
               </Marker>
            ))}
         </MapContainer>
      </div>
    </div>
  );
};

export default AdminMap;