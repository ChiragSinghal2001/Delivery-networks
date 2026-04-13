import React, { useEffect, useState } from 'react';
import { Activity, ShieldCheck, Map, Users } from 'lucide-react';
import AdminMap from './AdminMap';

export default function AdminView() {
  const [deliveries, setDeliveries] = useState([]);
  
  // Simulated fetch of all items
  useEffect(() => {
    const fetchDeliveries = async () => {
      try {
        const response = await fetch('http://localhost:8085/api/deliveries', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        if (response.ok) {
          const data = await response.json();
          setDeliveries(data.deliveries.map(d => ({
            id: d.id,
            status: d.status,
            driver: d.agentId || 'Unassigned',
            type: d.urgency,
            payout: d.price || 0
          })));
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchDeliveries();
  }, []);

  return (
    <div className="max-w-6xl mx-auto w-full">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
         <div className="p-6 bg-neutral-800 border border-neutral-700 rounded-3xl flex items-center justify-between">
           <div><p className="text-neutral-400 text-sm">Active Drivers</p><p className="text-2xl text-white font-bold">24</p></div>
           <Users className="text-blue-400" size={32} />
         </div>
         <div className="p-6 bg-neutral-800 border border-neutral-700 rounded-3xl flex items-center justify-between">
           <div><p className="text-neutral-400 text-sm">In Transit</p><p className="text-2xl text-white font-bold">12</p></div>
           <Activity className="text-emerald-400" size={32} />
         </div>
         <div className="p-6 bg-neutral-800 border border-neutral-700 rounded-3xl flex items-center justify-between">
           <div><p className="text-neutral-400 text-sm">Total Revenue</p><p className="text-2xl text-white font-bold">$1,204.50</p></div>
           <ShieldCheck className="text-purple-400" size={32} />
         </div>
      </div>

      <div className="bg-neutral-800 border border-neutral-700 rounded-3xl p-6">
        <AdminMap />
      </div>
    </div>
  );
}
