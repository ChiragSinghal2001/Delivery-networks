import React, { useState, useEffect } from 'react';
import { Package, Clock, MapPin, Truck, CheckCircle2, Navigation, Users } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Custom Map Icons
const createDivIcon = (color) => new L.divIcon({
  html: `<div style="background-color: ${color}; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 6px rgba(0,0,0,0.3);"></div>`,
  className: '',
  iconSize: [24, 24],
  iconAnchor: [12, 12]
});

const agentIcon = createDivIcon('#3b82f6'); // Blue for active agents
const pickupIcon = createDivIcon('#10b981'); // Emerald for pickup
const dropIcon = createDivIcon('#a855f7'); // Purple for dropoff

const SOCKET_URL = 'http://localhost:8085';
const LocationInput = ({ placeholder, icon: Icon, value, onChange, onGeolocate, onSelectCoordinate }) => {
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    // Only search if user typed more than 3 characters AND it's not already a GPS autofill
    if (!value || value.length < 3 || value.startsWith('GPS:')) {
      setSuggestions([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(value)}`);
        const data = await res.json();
        setSuggestions(data.slice(0, 5)); // Keep top 5 concise results
        setShowDropdown(true);
      } catch (e) {
        console.error("Geocoding Error:", e);
      } finally {
        setIsSearching(false);
      }
    }, 500); // 500ms debounce to prevent API spam

    return () => clearTimeout(delayDebounceFn);
  }, [value]);

  return (
    <div className="relative">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        <Icon className="h-5 w-5 text-neutral-400" />
      </div>
      <input
        type="text"
        className="block w-full pl-10 pr-12 py-3 border border-neutral-700 bg-neutral-800 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all sm:text-sm text-white placeholder-neutral-500"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setShowDropdown(true);
        }}
        onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
      />
      {onGeolocate && (
        <button 
          type="button"
          onClick={onGeolocate} 
          className="absolute inset-y-0 right-0 pr-3 flex items-center text-emerald-400 hover:text-emerald-300 transition"
          title="Use Current Location"
        >
          <Navigation size={18} />
        </button>
      )}

      {/* Auto-suggest Dropdown */}
      {showDropdown && suggestions.length > 0 && (
        <ul className="absolute z-20 top-full mt-2 w-full bg-neutral-800 border border-neutral-700 rounded-xl shadow-2xl max-h-60 overflow-auto">
          {suggestions.map((s, i) => (
            <li 
              key={i}
              className="px-4 py-3 cursor-pointer text-sm text-neutral-300 hover:bg-neutral-700 border-b border-neutral-700/50 last:border-0 transition line-clamp-2"
              onClick={() => {
                 onChange(s.display_name);
                 if (onSelectCoordinate) onSelectCoordinate({ lat: parseFloat(s.lat), lng: parseFloat(s.lon) });
                 setShowDropdown(false);
              }}
            >
              {s.display_name}
            </li>
          ))}
          {isSearching && <li className="px-4 py-2 text-xs text-neutral-500">Searching...</li>}
        </ul>
      )}
    </div>
  );
};

const RadioCard = ({ title, options, selected, onChange, icon: Icon }) => (
  <div className="mt-4">
    <label className="text-sm font-medium text-neutral-400 flex items-center gap-2 mb-2">
      <Icon size={16} /> {title}
    </label>
    <div className="grid grid-cols-3 gap-3">
      {options.map((opt) => (
        <div
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`cursor-pointer rounded-xl border p-3 flex flex-col items-center justify-center transition-all ${
            selected === opt.value
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-neutral-700 bg-neutral-800 hover:border-neutral-500'
          }`}
        >
          <span className={`text-sm font-semibold mt-1 ${selected === opt.value ? 'text-emerald-400' : 'text-neutral-300'}`}>
            {opt.label}
          </span>
        </div>
      ))}
    </div>
  </div>
);

export default function OrderPlacementForm({ onOrderSubmitted }) {
  const [formData, setFormData] = useState({
    pickup: '',
    dropoff: '',
    size: 'MEDIUM',
    urgency: 'STANDARD',
    pickupLat: 37.7749, // Default SF values
    pickupLng: -122.4194, 
    dropLat: 37.8044, // Default East Bay values
    dropLng: -122.2712
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [activeAgents, setActiveAgents] = useState([]);
  const [isMapConnected, setIsMapConnected] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [myDeliveries, setMyDeliveries] = useState([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);

  // Socket connection for real-time agent locations
  useEffect(() => {
    if (showMap) {
      const socket = io(SOCKET_URL);

      socket.on('connect', () => {
        setIsMapConnected(true);
        socket.emit('request_nearby_agents');
      });

      socket.on('disconnect', () => setIsMapConnected(false));

      socket.on('nearby_agents', (agents) => {
        setActiveAgents(agents);
      });

      socket.on('active_agents_update', (agents) => {
        setActiveAgents(agents);
      });

      return () => {
        socket.disconnect();
      };
    }
  }, [showMap]);

  // Fetch user's deliveries on component mount
  useEffect(() => {
    const fetchDeliveries = async () => {
      try {
        setLoadingDeliveries(true);
        const response = await fetch('http://localhost:8085/api/deliveries', {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setMyDeliveries(data.deliveries || []);
        }
      } catch (err) {
        console.error('Error fetching deliveries:', err);
      } finally {
        setLoadingDeliveries(false);
      }
    };

    fetchDeliveries();
  }, [success]); // Refetch when a new order is submitted

  const handleGeolocate = (type) => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          if (type === 'pickup') {
            setFormData(prev => ({ 
              ...prev, 
              pickup: `GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
              pickupLat: latitude,
              pickupLng: longitude
            }));
          } else {
            setFormData(prev => ({ 
              ...prev, 
              dropoff: `GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
              dropLat: latitude,
              dropLng: longitude
            }));
          }
        },
        (error) => alert('Allow Location Services: ' + error.message)
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const response = await fetch('http://localhost:8085/api/deliveries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          pickupAddress: formData.pickup,
          dropAddress: formData.dropoff,
          packageSize: formData.size,
          urgency: formData.urgency,
          pickupLat: formData.pickupLat,
          pickupLng: formData.pickupLng,
          dropLat: formData.dropLat,
          dropLng: formData.dropLng,
        })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to place delivery');
      }

      const payload = await response.json();
      setPlacedOrder(payload.delivery);
      setSuccess(true);
      if (onOrderSubmitted) onOrderSubmitted(payload.delivery);
    } catch (err) {
      console.error(err);
      alert('Failed to place order: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto w-full">
      <AnimatePresence mode="wait">
        {!success ? (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden"
          >
            {/* Subtle Gradient background */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-blue-500"></div>

            <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
              <Truck className="text-emerald-400" /> Place a Delivery
            </h2>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <LocationInput
                  icon={MapPin}
                  placeholder="Enter Pickup Address (e.g., Hathras Bus Stand)"
                  value={formData.pickup}
                  onChange={(v) => setFormData({ ...formData, pickup: v })}
                  onGeolocate={() => handleGeolocate('pickup')}
                  onSelectCoordinate={(coords) => setFormData(prev => ({ ...prev, pickupLat: coords.lat, pickupLng: coords.lng }))}
                />
                
                {/* Connecting Line visually */}
                <div className="ml-5 w-px h-6 bg-neutral-700"></div>

                <LocationInput
                  icon={MapPin}
                  placeholder="Enter Dropoff Address (e.g., Agra Taj Mahal)"
                  value={formData.dropoff}
                  onChange={(v) => setFormData({ ...formData, dropoff: v })}
                  onGeolocate={() => handleGeolocate('dropoff')}
                  onSelectCoordinate={(coords) => setFormData(prev => ({ ...prev, dropLat: coords.lat, dropLng: coords.lng }))}
                />
              </div>

              <RadioCard
                icon={Package}
                title="Package Size"
                selected={formData.size}
                onChange={(v) => setFormData({ ...formData, size: v })}
                options={[
                  { value: 'SMALL', label: 'Small' },
                  { value: 'MEDIUM', label: 'Medium' },
                  { value: 'LARGE', label: 'Large' },
                ]}
              />

              <RadioCard
                icon={Clock}
                title="Delivery Urgency"
                selected={formData.urgency}
                onChange={(v) => setFormData({ ...formData, urgency: v })}
                options={[
                  { value: 'STANDARD', label: 'Standard' },
                  { value: 'EXPRESS', label: 'Express' },
                  { value: 'RUSH', label: 'Rush' },
                ]}
              />

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting || !formData.pickup || !formData.dropoff}
                  className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-4 px-8 rounded-xl transition duration-200 shadow-lg shadow-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
                >
                  {isSubmitting ? (
                    <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>Find Nearest Driver <NavigationIcon className="rotate-90 inline ml-1" /></>
                  )}
                </button>
              </div>
            </form>

            {/* Agent Location Map Toggle */}
            <div className="mt-6 pt-6 border-t border-neutral-800">
              <button
                onClick={() => setShowMap(!showMap)}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white rounded-xl transition-all"
              >
                <Users size={18} />
                {showMap ? 'Hide' : 'Show'} Active Agents Map
                <span className={`w-2 h-2 rounded-full ${isMapConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
              </button>
            </div>

            {/* Agent Location Map */}
            <AnimatePresence>
              {showMap && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 overflow-hidden"
                >
                  <div className="bg-neutral-800 border border-neutral-700 rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                        <MapPin size={20} className="text-blue-400" />
                        Active Agents ({activeAgents.length})
                      </h3>
                      <div className="flex items-center gap-2 text-sm text-neutral-400">
                        <span className={`w-2 h-2 rounded-full ${isMapConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                        {isMapConnected ? 'Live' : 'Connecting...'}
                      </div>
                    </div>
                    <div className="w-full h-64 bg-neutral-900 rounded-xl overflow-hidden">
                      <MapContainer
                        center={[formData.pickupLat, formData.pickupLng]}
                        zoom={12}
                        className="w-full h-full"
                        zoomControl={false}
                      >
                        <TileLayer
                          url="https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png"
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                        />

                        {/* Pickup Location */}
                        {formData.pickup && (
                          <Marker position={[formData.pickupLat, formData.pickupLng]} icon={pickupIcon}>
                            <Popup className="text-black font-semibold">Pickup: {formData.pickup}</Popup>
                          </Marker>
                        )}

                        {/* Dropoff Location */}
                        {formData.dropoff && (
                          <Marker position={[formData.dropLat, formData.dropLng]} icon={dropIcon}>
                            <Popup className="text-black font-semibold">Dropoff: {formData.dropoff}</Popup>
                          </Marker>
                        )}

                        {/* Active Agents */}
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
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-neutral-900 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6"
          >
            {/* Success Header */}
            <div className="flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center">
                <CheckCircle2 size={40} className="text-emerald-400" />
              </div>
              <h3 className="text-2xl font-bold text-white">Order Confirmed!</h3>
              <p className="text-neutral-400 max-w-xs">
                We are connecting you with the nearest available agent.
              </p>
            </div>

            {/* Order Details */}
            {placedOrder && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-neutral-800 border border-neutral-700 rounded-2xl p-5 space-y-4"
              >
                <h4 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Package size={18} className="text-emerald-400" />
                  Order Details
                </h4>

                {/* Order ID */}
                <div className="flex items-center justify-between pb-3 border-b border-neutral-700">
                  <p className="text-sm text-neutral-400">Order ID</p>
                  <p className="text-sm font-mono font-semibold text-white">{placedOrder.id?.substring(0, 12)}...</p>
                </div>

                {/* Pickup Location */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-blue-400 text-sm font-medium">
                    <MapPin size={14} />
                    Pickup Location
                  </div>
                  <p className="text-sm text-neutral-300 ml-6 line-clamp-2">{placedOrder.pickupAddress || formData.pickup}</p>
                </div>

                {/* Dropoff Location */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-purple-400 text-sm font-medium">
                    <MapPin size={14} />
                    Dropoff Location
                  </div>
                  <p className="text-sm text-neutral-300 ml-6 line-clamp-2">{placedOrder.dropAddress || formData.dropoff}</p>
                </div>

                {/* Package Details Grid */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-neutral-700">
                  {/* Package Size */}
                  <div className="bg-neutral-900 rounded-lg p-3">
                    <p className="text-xs text-neutral-400 mb-1">Package Size</p>
                    <p className="text-sm font-semibold text-white">{placedOrder.packageSize || formData.size}</p>
                  </div>

                  {/* Urgency */}
                  <div className="bg-neutral-900 rounded-lg p-3">
                    <p className="text-xs text-neutral-400 mb-1">Urgency</p>
                    <p className="text-sm font-semibold text-white">{placedOrder.urgency || formData.urgency}</p>
                  </div>
                </div>

                {/* Status */}
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 text-center">
                  <p className="text-xs text-emerald-400 font-medium">Status</p>
                  <p className="text-sm text-emerald-300 font-semibold">{placedOrder.status || 'Pending Agent Assignment'}</p>
                </div>
              </motion.div>
            )}

            {/* Action Button */}
            <button 
              onClick={() => {
                setSuccess(false);
                setPlacedOrder(null);
                setFormData({
                  pickup: '',
                  dropoff: '',
                  size: 'MEDIUM',
                  urgency: 'STANDARD',
                  pickupLat: 37.7749,
                  pickupLng: -122.4194, 
                  dropLat: 37.8044,
                  dropLng: -122.2712
                });
              }}
              className="w-full px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-xl transition shadow-lg shadow-emerald-500/20"
            >
              Place Another Order
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* My Deliveries Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="mt-8"
      >
        <h3 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
          <Package size={24} className="text-emerald-400" />
          My Deliveries
        </h3>

        {loadingDeliveries ? (
          <div className="flex justify-center items-center py-8">
            <div className="h-8 w-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : myDeliveries.length === 0 ? (
          <div className="bg-neutral-800 border border-neutral-700 rounded-2xl p-8 text-center">
            <Package size={32} className="text-neutral-500 mx-auto mb-3" />
            <p className="text-neutral-400">No deliveries yet. Place your first order!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myDeliveries.map((delivery, index) => (
              <motion.div
                key={delivery.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-neutral-800 border border-neutral-700 rounded-xl p-4 hover:border-neutral-600 transition-colors"
              >
                {/* Status Badge */}
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    delivery.status === 'Completed' ? 'bg-emerald-500/20 text-emerald-400' :
                    delivery.status === 'In Transit' ? 'bg-blue-500/20 text-blue-400' :
                    delivery.status === 'Assigned' ? 'bg-purple-500/20 text-purple-400' :
                    'bg-yellow-500/20 text-yellow-400'
                  }`}>
                    {delivery.status}
                  </span>
                  <p className="text-xs text-neutral-500 font-mono">{delivery.id?.substring(0, 8)}...</p>
                </div>

                {/* Locations */}
                <div className="space-y-2 mb-3">
                  <div className="flex gap-2 text-sm">
                    <MapPin size={14} className="text-blue-400 flex-shrink-0 mt-1" />
                    <div className="min-w-0">
                      <p className="text-xs text-neutral-400">From</p>
                      <p className="text-sm text-neutral-200 truncate">{delivery.pickupAddress}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 text-sm">
                    <MapPin size={14} className="text-red-400 flex-shrink-0 mt-1" />
                    <div className="min-w-0">
                      <p className="text-xs text-neutral-400">To</p>
                      <p className="text-sm text-neutral-200 truncate">{delivery.dropAddress}</p>
                    </div>
                  </div>
                </div>

                {/* Package & Priority */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-neutral-700">
                  <div>
                    <p className="text-xs text-neutral-400">Size</p>
                    <p className="text-sm font-semibold text-neutral-300">{delivery.packageSize}</p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-400">Priority</p>
                    <p className="text-sm font-semibold text-neutral-300">{delivery.urgency}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}

const NavigationIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <polygon points="3 11 22 2 13 21 11 13 3 11"/>
  </svg>
);
