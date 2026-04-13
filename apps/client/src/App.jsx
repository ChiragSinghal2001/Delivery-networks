import React, { useState, useEffect } from 'react';
import LiveTrackingMap from './views/LiveTrackingMap';
import OrderPlacementForm from './views/OrderPlacementForm';
import LoginView from './views/LoginView';
import AgentView from './views/AgentView';
import AdminView from './views/AdminView';
import DeliveryCompletionView from './views/DeliveryCompletionView';
import { LogOut } from 'lucide-react';

function App() {
  const [auth, setAuth] = useState(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    // Decode token to get userId if token exists
    let userId = null;
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.id;
      } catch (e) {
        console.error('Failed to decode token:', e);
      }
    }
    return token && role ? { token, role, userId } : null;
  }); // { token: string, role: 'BUSINESS' | 'AGENT' | 'ADMIN', userId: string }
  
  const [activeDelivery, setActiveDelivery] = useState(null);
  const [completingDelivery, setCompletingDelivery] = useState(null); // For delivery completion page

  const handleLogout = () => {
    // Clear agent online status for current user
    if (auth && auth.userId) {
      localStorage.removeItem(`agentOnline_${auth.userId}`);
    }
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setAuth(null);
  };

  if (!auth) {
    return <LoginView onLogin={setAuth} />;
  }

  return (
    <div className="min-h-screen bg-neutral-900 text-white font-sans">
      <header className="p-4 px-6 border-b border-neutral-800 flex justify-between items-center bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <h1 className="text-xl font-bold bg-gradient-to-r from-emerald-400 to-blue-500 bg-clip-text text-transparent">Nexus Delivery</h1>
        
        <div className="flex items-center gap-6">
          <span className="text-sm text-neutral-400">Logged in as: <b className="text-white">{auth.role}</b></span>
          <button 
            onClick={handleLogout}
            className="text-neutral-400 hover:text-red-400 transition flex items-center gap-1"
          >
            <LogOut size={16}/> Logout
          </button>
        </div>
      </header>
      
      <main className="p-6 md:p-12 flex justify-center items-start">
        
        {/* SENDER DASHBOARD */}
        {auth.role === 'BUSINESS' && (
          <div className="w-full">
            {!activeDelivery ? (
               <OrderPlacementForm onOrderSubmitted={(del) => setActiveDelivery(del)} />
            ) : (
               <div className="flex flex-col items-center gap-6 w-full">
                 <button 
                  onClick={() => setActiveDelivery(null)}
                  className="text-emerald-400 text-sm hover:underline"
                 >
                   ← Place another order
                 </button>
                 <LiveTrackingMap delivery={activeDelivery} senderId={auth.id} />
               </div>
            )}
          </div>
        )}

        {/* AGENT DASHBOARD */}
        {auth.role === 'AGENT' && (
          <div className="w-full">
            {completingDelivery ? (
              <DeliveryCompletionView
                delivery={completingDelivery}
                agentLocation={null} // Will be set by the component
                onComplete={() => {
                  setCompletingDelivery(null);
                  setActiveDelivery(null);
                }}
                onBack={() => setCompletingDelivery(null)}
              />
            ) : (
              <AgentView
                auth={auth}
                onCompleteDelivery={(delivery) => setCompletingDelivery(delivery)}
              />
            )}
          </div>
        )}

        {/* ADMIN DASHBOARD */}
        {auth.role === 'ADMIN' && (
           <AdminView />
        )}

      </main>
    </div>
  );
}

export default App;
