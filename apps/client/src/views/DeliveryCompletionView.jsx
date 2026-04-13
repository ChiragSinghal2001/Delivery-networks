import React, { useState, useEffect } from 'react';
import { MapPin, Navigation, ArrowLeft, CheckCircle, Map } from 'lucide-react';
import { motion } from 'framer-motion';
import DeliveryRouteMap from './DeliveryRouteMap';

// Haversine formula to calculate distance between two coordinates
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(2);
};

export default function DeliveryCompletionView({ delivery, agentLocation, onComplete, onBack }) {
  const [currentLocation, setCurrentLocation] = useState(agentLocation);
  const [deliveryDistance, setDeliveryDistance] = useState(0);

  // Update location periodically
  useEffect(() => {
    // Calculate distance between pickup and dropoff
    if (delivery?.pickupLocation?.coordinates && delivery?.dropLocation?.coordinates) {
      const pickupLat = delivery.pickupLocation.coordinates[1];
      const pickupLng = delivery.pickupLocation.coordinates[0];
      const dropoffLat = delivery.dropLocation.coordinates[1];
      const dropoffLng = delivery.dropLocation.coordinates[0];
      
      const distance = calculateDistance(pickupLat, pickupLng, dropoffLat, dropoffLng);
      setDeliveryDistance(distance);
    }
  }, [delivery]);

  // Update location periodically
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
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
        );
      }
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleComplete = async () => {
    try {
      // Call API to mark delivery as completed
      const response = await fetch(`http://localhost:8085/api/deliveries/${delivery.id}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (response.ok) {
        onComplete();
      } else {
        console.error('Failed to complete delivery');
      }
    } catch (error) {
      console.error('Error completing delivery:', error);
    }
  };

  return (
    <div className="w-full h-screen flex flex-col">
      {/* Map Container */}
      <div className="flex-1 relative">
        <DeliveryRouteMap
          delivery={delivery}
          agentLocation={currentLocation}
        />
      </div>

      {/* Bottom Panel */}
      <div className="bg-neutral-900 border-t border-neutral-700 p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="p-2 rounded-full bg-neutral-700 hover:bg-neutral-600 text-white transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="text-xl font-bold text-white">Complete Delivery</h2>
            <div className="w-10" /> {/* Spacer for centering */}
          </div>

          {/* Location Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Pickup Location */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-neutral-800 rounded-lg p-3 border border-neutral-700"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 bg-blue-500/20 rounded-full">
                  <MapPin className="text-blue-400" size={14} />
                </div>
                <div>
                  <p className="text-xs text-neutral-400">Pickup</p>
                  <p className="text-sm text-white font-medium truncate">{delivery.pickupLocation?.address || 'N/A'}</p>
                </div>
              </div>
            </motion.div>

            {/* Dropoff Location */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-neutral-800 rounded-lg p-3 border border-neutral-700"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 bg-red-500/20 rounded-full">
                  <MapPin className="text-red-400" size={14} />
                </div>
                <div>
                  <p className="text-xs text-neutral-400">Dropoff</p>
                  <p className="text-sm text-white font-medium truncate">{delivery.dropLocation?.address || 'N/A'}</p>
                </div>
              </div>
            </motion.div>

            {/* Agent Location */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-neutral-800 rounded-lg p-3 border border-neutral-700"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="p-1.5 bg-green-500/20 rounded-full">
                  <Navigation className="text-green-400" size={14} />
                </div>
                <div>
                  <p className="text-xs text-neutral-400">Your Location</p>
                  <p className="text-sm text-white font-medium">Live GPS</p>
                </div>
              </div>
              <p className="text-xs text-neutral-500">
                {currentLocation?.lat?.toFixed(4)}, {currentLocation?.lng?.toFixed(4)}
              </p>
            </motion.div>
          </div>

          {/* Delivery Distance Summary */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-lg p-4 border border-purple-500/30"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Map className="text-purple-400" size={18} />
                <div>
                  <p className="text-xs text-neutral-400">Total Distance</p>
                  <p className="text-lg font-bold text-white">{deliveryDistance} km</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-neutral-400">Estimated Time</p>
                <p className="text-lg font-bold text-white">{Math.round((parseFloat(deliveryDistance) / 40) * 60)} min</p>
              </div>
            </div>
          </motion.div>

          {/* Complete Button */}
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            onClick={handleComplete}
            className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-colors"
          >
            <CheckCircle size={18} />
            Confirm Delivery Completed
          </motion.button>
        </div>
      </div>
    </div>
  );
}