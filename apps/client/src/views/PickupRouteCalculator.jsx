import React, { useEffect, useState } from 'react';

// Calculate distance between two coordinates using Haversine formula
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(2);
};

// Estimate time based on average speed of 40 km/h
const estimateTime = (distance) => {
  const avgSpeed = 40; // km/h
  return Math.round((distance / avgSpeed) * 60); // minutes
};

export default function PickupRouteCalculator({ delivery, agentLocation, onRouteUpdate }) {
  const [routeDistance, setRouteDistance] = useState(0);
  const [routeDuration, setRouteDuration] = useState(0);

  // Extract coordinates from delivery
  const pickupLat = delivery?.pickupLocation?.coordinates?.[1];
  const pickupLng = delivery?.pickupLocation?.coordinates?.[0];

  // Calculate and update distance immediately from lat/long
  useEffect(() => {
    if (!agentLocation || !pickupLat || !pickupLng) {
      return;
    }

    // Calculate straight-line distance immediately
    const distance = calculateDistance(agentLocation.lat, agentLocation.lng, pickupLat, pickupLng);
    const duration = estimateTime(distance);
    
    setRouteDistance(distance);
    setRouteDuration(duration);
    
    if (onRouteUpdate) {
      onRouteUpdate({ distance, duration });
    }
  }, [agentLocation, pickupLat, pickupLng, onRouteUpdate]);

  // Fetch actual route from OSRM in background and update if available
  useEffect(() => {
    const fetchRoute = async () => {
      if (!agentLocation || !pickupLat || !pickupLng) {
        return;
      }

      try {
        // Using OSRM public API - free routing service
        const url = `https://router.project-osrm.org/route/v1/driving/${agentLocation.lng},${agentLocation.lat};${pickupLng},${pickupLat}?overview=full&geometries=geojson`;

        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch route');

        const data = await response.json();

        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const distance = (route.distance / 1000).toFixed(2);
          const duration = Math.round(route.duration / 60);
          
          setRouteDistance(distance);
          setRouteDuration(duration);
          
          if (onRouteUpdate) {
            onRouteUpdate({ distance, duration });
          }
        }
      } catch (err) {
        console.error('Error fetching route:', err);
        // Keep using the estimated distance - no error display needed
      }
    };

    // Add a small delay to avoid excessive API calls
    const timer = setTimeout(fetchRoute, 500);
    return () => clearTimeout(timer);
  }, [agentLocation, pickupLat, pickupLng, onRouteUpdate]);

  // Return null - this is a headless calculator
  return null;
}
