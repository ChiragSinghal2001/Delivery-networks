import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Navigation, BellRing, Check, X, MapPin, Map, ChevronDown, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import PickupRouteMap from './PickupRouteMap';
import PickupRouteCalculator from './PickupRouteCalculator';

export default function AgentView({ auth, onCompleteDelivery }) {
  const [isOnline, setIsOnline] = useState(() => {
    // Persist online status in localStorage per agent
    const agentId = auth.userId || 'mock-agent-1';
    return localStorage.getItem(`agentOnline_${agentId}`) === 'true';
  });
  const [socket, setSocket] = useState(null);
  const [incomingBid, setIncomingBid] = useState(null);
  const [activeDelivery, setActiveDelivery] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [pendingDeliveries, setPendingDeliveries] = useState([]);
  const [showPickupMap, setShowPickupMap] = useState(false);
  const [pickupRouteInfo, setPickupRouteInfo] = useState({ distance: 0, duration: 0 });

  // Function to get current location
  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const newLocation = { lat: latitude, lng: longitude };
          setCurrentLocation(newLocation);
          setLocationError(null);
          
          // If online, emit location update immediately
          if (isOnline && socket) {
            socket.emit('update_location', {
              agentId: auth.userId || 'mock-agent-1',
              lat: newLocation.lat,
              lng: newLocation.lng,
              activeDeliveryId: activeDelivery?.id,
              senderId: activeDelivery?.senderId
            });
          }
        },
        (error) => {
          console.error('Error getting location:', error);
          setLocationError('Unable to get location. Please enable location services.');
          // Fallback to mock location
          const fallbackLocation = { lat: 37.7749, lng: -122.4194 };
          setCurrentLocation(fallbackLocation);
          
          if (isOnline && socket) {
            socket.emit('update_location', {
              agentId: auth.userId || 'mock-agent-1',
              lat: fallbackLocation.lat,
              lng: fallbackLocation.lng,
              activeDeliveryId: activeDelivery?.id,
              senderId: activeDelivery?.senderId
            });
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
      );
    } else {
      setLocationError('Geolocation is not supported by this browser.');
      const fallbackLocation = { lat: 37.7749, lng: -122.4194 };
      setCurrentLocation(fallbackLocation);
      
      if (isOnline && socket) {
        socket.emit('update_location', {
          agentId: auth.userId || 'mock-agent-1',
          lat: fallbackLocation.lat,
          lng: fallbackLocation.lng,
          activeDeliveryId: activeDelivery?.id,
          senderId: activeDelivery?.senderId
        });
      }
    }
  };

  // Get location on component mount
  useEffect(() => {
    getCurrentLocation();
  }, []);

  // Persist online status to localStorage
  useEffect(() => {
    const agentId = auth.userId || 'mock-agent-1';
    localStorage.setItem(`agentOnline_${agentId}`, isOnline.toString());
  }, [isOnline, auth.userId]);

  // Function to fetch pending deliveries
  const fetchPendingDeliveries = async () => {
    if (!currentLocation) return;

    try {
      const response = await fetch(`http://localhost:8085/api/dispatch/nearby-pending?lat=${currentLocation.lat}&lng=${currentLocation.lng}&radius=50`);
      const data = await response.json();
      if (data.deliveries) {
        setPendingDeliveries(data.deliveries);
      }
    } catch (error) {
      console.error('Error fetching pending deliveries:', error);
    }
  };

  // Handle accepting a delivery
  const handleAcceptDelivery = async (delivery) => {
    try {
      const response = await fetch(`http://localhost:8085/api/deliveries/${delivery.id}/accept`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${auth.token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setActiveDelivery(data.delivery);
        setPendingDeliveries(prev => prev.filter(d => d.id !== delivery.id));
        setShowPickupMap(false); // Reset map view
        setPickupRouteInfo({ distance: 0, duration: 0 }); // Reset route info
      } else {
        console.error('Failed to accept delivery');
      }
    } catch (error) {
      console.error('Error accepting delivery:', error);
    }
  };

  // Handle rejecting a delivery (just remove from list)
  const handleRejectDelivery = (delivery) => {
    setPendingDeliveries(prev => prev.filter(d => d.id !== delivery.id));
  };

  // Fetch pending deliveries when online and location changes
  useEffect(() => {
    if (isOnline && currentLocation) {
      fetchPendingDeliveries();
      // Refresh every 30 seconds
      const interval = setInterval(fetchPendingDeliveries, 30000);
      return () => clearInterval(interval);
    }
  }, [isOnline, currentLocation]);

  useEffect(() => {
    if (isOnline && currentLocation) {
      const newSocket = io('http://localhost:8085');

      newSocket.on('connect', () => {
        // Authenticate the agent socket room
        newSocket.emit('join', { userId: auth.userId || 'mock-agent-1', role: 'AGENT' });
      });

      // Background interval pinging GPS
      const interval = setInterval(() => {
        if (currentLocation) {
          newSocket.emit('update_location', {
            agentId: auth.userId || 'mock-agent-1',
            lat: currentLocation.lat,
            lng: currentLocation.lng,
            activeDeliveryId: activeDelivery?.id,
            senderId: activeDelivery?.senderId
          });
        }
      }, 5000); // Update every 5 seconds instead of 2

      // Listen for dispatch engine pings
      newSocket.on('new_delivery', (deliveryPayload) => {
        setIncomingBid(deliveryPayload);
      });

      setSocket(newSocket);
      return () => {
        clearInterval(interval);
        newSocket.disconnect();
      };
    } else if (socket) {
      socket.disconnect();
    }
  }, [isOnline, currentLocation, activeDelivery, auth.userId]);

  const handleAccept = () => {
    // Usually call API to confirm assignment...
    setActiveDelivery(incomingBid);
    setIncomingBid(null);
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="bg-neutral-800 rounded-3xl p-6 border border-neutral-700 shadow-xl mb-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-xl font-bold text-white">Agent Terminal</h2>
            <p className="text-sm text-neutral-400">Status: {isOnline ? <span className="text-emerald-400 font-medium">Online (Broadcasting GPS)</span> : <span className="text-red-400 font-medium">Offline</span>}</p>
            {currentLocation && (
              <p className="text-xs text-neutral-500 mt-1">
                Location: {currentLocation.lat.toFixed(4)}, {currentLocation.lng.toFixed(4)}
              </p>
            )}
            {locationError && (
              <p className="text-xs text-red-400 mt-1">{locationError}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={getCurrentLocation}
              className="p-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              title="Update Location"
            >
              <MapPin size={16} />
            </button>
            <div className="flex flex-col items-center">
              <span className="text-xs text-neutral-400 mb-1">{isOnline ? 'Online' : 'Offline'}</span>
              <button
                onClick={() => setIsOnline(!isOnline)}
                className={`w-14 h-8 rounded-full flex items-center transition-colors p-1 ${isOnline ? 'bg-emerald-500' : 'bg-neutral-700'}`}
              >
                <div className={`bg-white w-6 h-6 rounded-full shadow-md transform transition-transform ${isOnline ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isOnline && !activeDelivery && !incomingBid && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            {pendingDeliveries.length === 0 ? (
              <div className="text-center p-12 border border-dashed border-neutral-700 rounded-3xl bg-neutral-800/50">
                <div className="w-16 h-16 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-neutral-400">Waiting for dispatch requests...</p>
              </div>
            ) : (
              <div className="space-y-4">
                <h3 className="text-white font-bold text-lg mb-4">Available Deliveries (within 50km)</h3>
                {pendingDeliveries.map((delivery) => (
                  <motion.div
                    key={delivery.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-neutral-900 border border-neutral-700 rounded-3xl p-4"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <p className="text-white font-medium">{delivery.packageSize || 'Package'}</p>
                        <p className="text-neutral-400 text-sm">{delivery.distance} km away</p>
                      </div>
                      <div className="text-right">
                        <p className="text-emerald-400 font-bold">${delivery.price}</p>
                        <p className="text-neutral-400 text-xs">{delivery.urgency}</p>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-start gap-2">
                        <MapPin size={14} className="text-blue-400 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-neutral-300">Pickup: {delivery.pickupLocation.address}</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin size={14} className="text-red-400 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-neutral-300">Dropoff: {delivery.dropLocation.address}</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-3 mt-4">
                      <button 
                        onClick={() => handleAcceptDelivery(delivery)}
                        className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium transition-colors flex items-center justify-center gap-2"
                      >
                        <Check size={16} /> Accept
                      </button>
                      <button 
                        onClick={() => handleRejectDelivery(delivery)}
                        className="flex-1 py-2 rounded-xl bg-neutral-700 hover:bg-neutral-600 text-white font-medium transition-colors flex items-center justify-center gap-2"
                      >
                        <X size={16} /> Reject
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {incomingBid && (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-neutral-900 border border-blue-500/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full p-2 bg-blue-500/10 text-blue-400 text-xs font-bold text-center flex justify-center items-center gap-2"><BellRing size={14} /> NEW DELIVERY REQUEST</div>
            <div className="mt-8 space-y-4 text-sm text-neutral-300">
              <div className="flex justify-between border-b border-neutral-800 pb-2"><span>Pickup</span> <span><b className="text-white">123 Store St.</b> (2.1 km away)</span></div>
              <div className="flex justify-between border-b border-neutral-800 pb-2"><span>Dropoff</span> <span><b className="text-white">456 Client Ave.</b> (5.3 km trip)</span></div>
              <div className="flex justify-between font-bold text-emerald-400 text-lg"><span>Estimated Payout</span> <span>$14.50</span></div>
            </div>
            <div className="flex gap-4 mt-6">
              <button onClick={() => setIncomingBid(null)} className="flex-1 py-3 rounded-xl bg-neutral-800 text-white font-medium hover:bg-neutral-700 flex items-center justify-center gap-2"><X size={18} /> Reject</button>
              <button onClick={handleAccept} className="flex-1 py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-500 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"><Check size={18} /> Accept</button>
            </div>
          </motion.div>
        )}

        {activeDelivery && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-emerald-900/20 border border-emerald-500/30 rounded-3xl relative overflow-hidden">
            <div className="flex items-center gap-3 p-6 pb-0">
              <div className="p-3 bg-emerald-500/20 rounded-full animate-pulse"><Navigation className="text-emerald-400" /></div>
              <div className="flex-1">
                <h3 className="text-white font-bold text-lg">In Transit</h3>
                <p className="text-xs text-neutral-400 font-mono">Sharing live location...</p>
              </div>
            </div>

            {/* Route Info Summary */}
            <div className="px-6 py-3 border-t border-neutral-700/50 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-400">To Pickup:</span>
                <span className="text-white font-semibold flex items-center gap-1">
                  <Zap size={14} className="text-blue-400" />
                  {pickupRouteInfo.distance} km · {pickupRouteInfo.duration} min
                </span>
              </div>
              
              {/* Map Toggle Button */}
              <button
                onClick={() => setShowPickupMap(!showPickupMap)}
                className="w-full px-3 py-2 flex items-center justify-between text-sm text-neutral-300 hover:text-white transition-colors bg-neutral-800/50 hover:bg-neutral-800 rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <Map size={14} />
                  {showPickupMap ? 'Hide Route' : 'View Route'}
                </div>
                <ChevronDown size={14} className={`transition-transform ${showPickupMap ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {/* Hidden route calculator - Always calculates route in background */}
            <PickupRouteCalculator
              delivery={activeDelivery}
              agentLocation={currentLocation}
              onRouteUpdate={setPickupRouteInfo}
            />

            {/* Map Container */}
            {showPickupMap && (
              <div className="h-96 mx-6 mt-4 rounded-xl overflow-hidden border border-neutral-700">
                <PickupRouteMap
                  delivery={activeDelivery}
                  agentLocation={currentLocation}
                  onRouteUpdate={setPickupRouteInfo}
                />
              </div>
            )}

            <div className="bg-neutral-900 rounded-b-2xl p-4 border-t border-neutral-800 text-sm space-y-3">
              <div>
                <p className="text-neutral-400 text-xs mb-1">Head to Dropoff:</p>
                <p className="text-white font-medium text-lg">{activeDelivery.dropLocation?.address || '456 Client Ave.'}</p>
              </div>
              <button onClick={() => onCompleteDelivery(activeDelivery)} className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-lg transition-colors">
                Swipe to Complete Delivery
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
