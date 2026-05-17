import React, { useState, useEffect, useRef, Component } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInAnonymously,
  updateProfile, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  doc, 
  updateDoc,
  deleteDoc, 
  arrayUnion 
} from 'firebase/firestore';
import { 
  Car, 
  MapPin, 
  Calendar, 
  Clock, 
  CreditCard, 
  Shield, 
  User, 
  LogOut, 
  PlusCircle, 
  Search, 
  Navigation, 
  AlertCircle, 
  CheckCircle2, 
  ChevronRight, 
  X, 
  ArrowLeft, 
  Mail, 
  Lock, 
  Ghost, 
  Hourglass, 
  Repeat, 
  Key, 
  TrendingUp, 
  Globe, 
  Fuel, 
  Image as ImageIcon,
  Loader2,
  Trash2,
  FileText,
  Locate,
  Map as MapIcon 
} from 'lucide-react';

// --- Error Boundary Component ---
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("CorpRide Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '20px', color: 'red', backgroundColor: '#fff' }}>
          <h1>Something went wrong.</h1>
          <p>{this.state.error && this.state.error.toString()}</p>
          <button onClick={() => window.location.reload()} style={{ padding: '10px', marginTop: '10px' }}>
            Reload Application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Firebase Initialization ---
const firebaseConfig = {
  apiKey: "AIzaSyDNTgDQn4MRa1U1faig5j9pRQem5vjjQ1I",
  authDomain: "corpride-8f7b6.firebaseapp.com",
  projectId: "corpride-8f7b6",
  storageBucket: "corpride-8f7b6.firebasestorage.app",
  messagingSenderId: "909021598458",
  appId: "1:909021598458:web:8f62d63425ec34f52aaf43",
  measurementId: "G-CPZVWVQV12"
};

// Initialize Firebase safely
let app;
let auth;
let db;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'corpride-default';

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (e) {
  console.error("Firebase Initialization Error:", e);
}

// --- Helper: Get Future Date String (YYYY-MM-DD) ---
const getFutureDate = (daysToAdd = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + daysToAdd);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// --- Custom Hook: Load Leaflet for Interactive Maps dynamically ---
const useLeaflet = () => {
  const [loaded, setLoaded] = useState(!!window.L);
  useEffect(() => {
    if (window.L) return;
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(style);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => setLoaded(true);
    document.body.appendChild(script);
  }, []);
  return loaded;
};

// --- Inline Styles to prevent Map z-index bleeding ---
const LeafletStyles = () => (
  <style dangerouslySetInnerHTML={{__html: `
    .leaflet-container { z-index: 10 !important; font-family: inherit; border-radius: 0.5rem; }
    .leaflet-pane { z-index: 10 !important; }
    .leaflet-top, .leaflet-bottom { z-index: 20 !important; }
    .custom-map-marker { background-color: #06b6d4; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 5px rgba(0,0,0,0.5); }
    .custom-map-marker-end { background-color: #d946ef; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 5px rgba(0,0,0,0.5); }
  `}} />
);

// --- Component: Interactive Map Picker Modal ---
const MapPickerModal = ({ onClose, onConfirm, title }) => {
  const leafletLoaded = useLeaflet();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markerInstance = useRef(null);

  const [coords, setCoords] = useState(null);
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!leafletLoaded || !mapRef.current) return;
    if (mapInstance.current) return;

    // Default to New Delhi coordinates
    const map = window.L.map(mapRef.current).setView([28.6139, 77.2090], 12);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
       attribution: '© OpenStreetMap'
    }).addTo(map);

    map.on('click', async (e) => {
        const { lat, lng } = e.latlng;
        
        if (markerInstance.current) {
            markerInstance.current.setLatLng([lat, lng]);
        } else {
            const icon = window.L.divIcon({ className: 'custom-map-marker', iconSize: [14, 14], iconAnchor: [7, 7] });
            markerInstance.current = window.L.marker([lat, lng], { icon }).addTo(map);
        }
        
        setCoords({ lat, lon: lng });
        setLoading(true);

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
          const data = await res.json();
          if (data && data.display_name) {
            setAddress(data.display_name.split(',').slice(0, 3).join(','));
          } else {
            setAddress("Selected Coordinates");
          }
        } catch (err) {
          setAddress("Pinned Location");
        } finally {
          setLoading(false);
        }
    });
    mapInstance.current = map;

    return () => {
       map.remove();
       mapInstance.current = null;
    };
  }, [leafletLoaded]);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex flex-col items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col animate-in fade-in zoom-in-95">
        <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-800/50">
          <h3 className="text-xl font-bold text-white flex items-center">
            <MapIcon className="w-5 h-5 mr-2 text-cyan-400" /> {title}
          </h3>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>
        
        <div className="relative w-full h-80 sm:h-96 bg-slate-800">
           {!leafletLoaded && <div className="absolute inset-0 flex items-center justify-center text-cyan-400"><Loader2 className="w-8 h-8 animate-spin"/></div>}
           <div ref={mapRef} className="w-full h-full cursor-crosshair"></div>
           {!coords && leafletLoaded && (
            <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-[400] pointer-events-none">
              <span className="bg-black/80 text-white px-4 py-2 rounded-full text-sm font-medium backdrop-blur-md border border-slate-700 shadow-lg">
                Click anywhere to drop a pin
              </span>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-900 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex-1 flex items-center w-full">
            {loading ? (
              <div className="flex items-center text-cyan-400"><Loader2 className="w-5 h-5 animate-spin mr-2"/> Fetching address...</div>
            ) : address ? (
              <div className="flex items-start text-white text-sm">
                <MapPin className="w-5 h-5 text-cyan-500 mr-2 shrink-0" />
                <span className="font-medium">{address}</span>
              </div>
            ) : (
              <span className="text-slate-500 text-sm">No location selected</span>
            )}
          </div>
          
          <button 
            onClick={() => onConfirm(address, coords)}
            disabled={!coords || loading}
            className="w-full sm:w-auto bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold py-3 px-8 rounded-xl disabled:opacity-50 transition-transform hover:scale-[1.02]"
          >
            Confirm Location
          </button>
        </div>
      </div>
    </div>
  );
};

// --- Component: Interactive Route Preview ---
const RouteMapPreview = ({ sourceCoords, destCoords, routeGeoJSON }) => {
  const leafletLoaded = useLeaflet();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);

  useEffect(() => {
      if (!leafletLoaded || !mapRef.current || !sourceCoords || !destCoords || !routeGeoJSON) return;

      if (!mapInstance.current) {
          mapInstance.current = window.L.map(mapRef.current, { zoomControl: false });
          window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapInstance.current);
      }

      const map = mapInstance.current;
      
      // Clear existing layers safely
      map.eachLayer((layer) => {
         if (layer.options && (layer.options.color || layer.options.icon)) {
             map.removeLayer(layer);
         }
      });

      // Draw Path
      const latlngs = routeGeoJSON.coordinates.map(c => [c[1], c[0]]);
      const polyline = window.L.polyline(latlngs, { color: '#06b6d4', weight: 4, opacity: 0.8 }).addTo(map);
      
      // Draw Start/End Markers
      const startIcon = window.L.divIcon({ className: 'custom-map-marker', iconSize: [14, 14] });
      const endIcon = window.L.divIcon({ className: 'custom-map-marker-end', iconSize: [14, 14] });
      
      window.L.marker([sourceCoords.lat, sourceCoords.lon], { icon: startIcon }).addTo(map);
      window.L.marker([destCoords.lat, destCoords.lon], { icon: endIcon }).addTo(map);
      
      // Fit Bounds
      map.fitBounds(polyline.getBounds(), { padding: [30, 30] });

  }, [leafletLoaded, sourceCoords, destCoords, routeGeoJSON]);

  return (
      <div className="relative w-full h-48 bg-slate-800 rounded-xl overflow-hidden border border-slate-700 shadow-inner">
          {!routeGeoJSON && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="w-6 h-6 text-cyan-500 animate-spin" /></div>}
          <div ref={mapRef} className="w-full h-full"></div>
      </div>
  );
};


// --- Component: Location Autocomplete Input ---
const LocationInput = ({ label, placeholder, value, onChange, onSelect, onOpenMap }) => {
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  useEffect(() => {
    const fetchPlaces = async () => {
      if (!value || value.length < 3) { setResults([]); return; }
      setIsLoading(true);
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(value)}&limit=5&countrycodes=in`);
        if (!res.ok) throw new Error("API limits reached");
        const data = await res.json();
        setResults(data);
        if (data && data.length > 0) setIsOpen(true);
      } catch (e) { console.warn("Fetch places error"); } 
      finally { setIsLoading(false); }
    };
    const timeoutId = setTimeout(fetchPlaces, 800); 
    return () => clearTimeout(timeoutId);
  }, [value]);

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) return alert("Geolocation not supported");
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          const data = await res.json();
          if (data && data.display_name) {
            const shortName = data.display_name.split(',').slice(0, 3).join(',');
            onChange(shortName);
            onSelect({ lat: latitude, lon: longitude });
          }
        } catch (e) { alert("Could not fetch address for current location."); } 
        finally { setIsLocating(false); }
      },
      () => { alert("Failed to get location permissions."); setIsLocating(false); }
    );
  };

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <label className="block text-slate-400 text-sm mb-1">{label}</label>
      <div className="relative flex items-center">
        <input 
          type="text" placeholder={placeholder} value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => { if (results.length > 0) setIsOpen(true); }}
          className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 pr-20 text-white focus:border-cyan-400 focus:outline-none transition-colors" 
        />
        <div className="absolute right-3 flex items-center space-x-3">
          {isLoading || isLocating ? ( <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" /> ) : (
            <>
              {onOpenMap && (<button type="button" onClick={onOpenMap} className="text-slate-400 hover:text-fuchsia-400 transition-colors" title="Choose on Map"><MapIcon className="w-5 h-5" /></button>)}
              <button type="button" onClick={handleGetCurrentLocation} className="text-slate-400 hover:text-cyan-400 transition-colors" title="Use current location"><Locate className="w-5 h-5" /></button>
            </>
          )}
        </div>
      </div>
      {isOpen && results.length > 0 && (
        <ul className="absolute z-50 w-full mt-1 bg-slate-800 border border-slate-600 rounded-lg shadow-xl max-h-60 overflow-y-auto">
          {results.map((r) => (
            <li 
              key={r.place_id} 
              onClick={() => {
                const shortName = r.display_name.split(',').slice(0, 3).join(',');
                onChange(shortName);
                setIsOpen(false);
                onSelect({ lat: r.lat, lon: r.lon });
              }}
              className="p-3 border-b border-slate-700/50 hover:bg-slate-700 cursor-pointer flex items-start text-sm transition-colors"
            >
              <MapPin className="w-4 h-4 text-cyan-500 mr-2 shrink-0 mt-0.5" />
              <span className="text-slate-200">{r.display_name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};


// --- Google Logo Component ---
const GoogleLogo = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

const RULES = [
  "Corporate ID is mandatory for all passengers.",
  "Rides must be scheduled at least 12 hours in advance.",
  "No smoking or eating allowed inside the vehicle.",
  "Payment must be completed via the app gateway.",
  "Respect the pickup and drop-off timings strictly.",
  "Any misconduct will result in an immediate ban."
];

function CorpRideContent() {
  const [view, setView] = useState('login'); 
  const [user, setUser] = useState(null);
  
  const [rides, setRides] = useState([]); 
  const [rentals, setRentals] = useState([]);
  const [showRules, setShowRules] = useState(false);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false); 
  const [notification, setNotification] = useState(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false); 
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  // --- Dynamic Favicon & Title Update ---
  useEffect(() => {
    document.title = "CorpRide - Premium Commute";
    // Using a cyan-colored version of the Lucide Car icon as the favicon
    const svgFavicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="%2322d3ee" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`;
    
    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = `data:image/svg+xml,${svgFavicon}`;
  }, []);

  // --- Auth State Listener ---
  useEffect(() => {
    if (!auth) {
        setIsLoadingAuth(false);
        return;
    }
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser({
          name: currentUser.displayName || (currentUser.isAnonymous ? 'Guest User' : currentUser.email?.split('@')[0]),
          email: currentUser.email || 'guest@corpride.app',
          uid: currentUser.uid,
          photoURL: currentUser.photoURL,
          isAnonymous: currentUser.isAnonymous,
          isSubscribed: false
        });
        const savedRole = localStorage.getItem('corpRideRole') || 'seeker';
        setView(savedRole);
      } else {
        setUser(null);
        setView('login');
      }
      setIsLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []); 

  // --- Firestore Listener for Rides ---
  useEffect(() => {
    if (!db || !user) return; 
    
    const ridesCollection = collection(db, 'artifacts', appId, 'public', 'data', 'rides');
    const q = query(ridesCollection);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedRides = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      const now = new Date();
      const isFutureRide = (ride) => {
          if (!ride.date || !ride.time) return false;
          const rideDateTime = new Date(`${ride.date}T${ride.time}`);
          return rideDateTime > now;
      };

      const validFetchedRides = fetchedRides.filter(isFutureRide);
      setRides(validFetchedRides);
      
    }, (error) => console.warn("Firestore Rides error:", error.message));

    return () => unsubscribe();
  }, [user]); 

  // --- Firestore Listener for Rentals ---
  useEffect(() => {
    if (!db || !user) return; 
    
    const rentalsCollection = collection(db, 'artifacts', appId, 'public', 'data', 'rentals');
    const q = query(rentalsCollection);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedRentals = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      setRentals(fetchedRentals);
      
    }, (error) => {
       console.warn("Firestore Rentals error:", error.message);
    });

    return () => unsubscribe();
  }, [user]);

  const notify = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleLogout = async () => {
    try {
      if (auth) await signOut(auth);
      setUser(null);
      localStorage.removeItem('corpRideRole');
      setView('login');
      setShowProfileMenu(false); 
      notify("Logged out successfully");
    } catch (e) { console.error(e); }
  };

  const triggerTrialEnd = () => {
    notify("Simulating 3 days passed...", "error");
    setTimeout(() => setShowSubscriptionModal(true), 1500);
  };

  // --- Components ---
  const LoadingScreen = () => (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="flex flex-col items-center">
            <Loader2 className="w-12 h-12 text-cyan-500 animate-spin mb-4" />
            <h2 className="text-xl font-bold text-white tracking-tight">Corp<span className="text-cyan-400">Ride</span></h2>
            <p className="text-slate-500 text-sm mt-2">Connecting to Secure Network...</p>
        </div>
    </div>
  );

  const Login = () => {
    const [isSignUp, setIsSignUp] = useState(false);
    const [role, setRole] = useState('seeker'); 
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);

    const handleGoogleLogin = async () => {
      setLoading(true);
      localStorage.setItem('corpRideRole', role);
      try {
        if (auth) {
            const provider = new GoogleAuthProvider();
            await signInWithPopup(auth, provider);
        }
      } catch (e) {
        console.error("Google auth failed", e);
        setLoading(false);
      }
    };

    const handleEmailAuth = async (e) => {
      e.preventDefault();
      if (!email || !password) return notify("Please fill all fields", "error");
      setLoading(true);
      localStorage.setItem('corpRideRole', role);
      try {
        if (auth) {
            if (isSignUp) {
                await createUserWithEmailAndPassword(auth, email, password);
                if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: name });
            } else {
                await signInWithEmailAndPassword(auth, email, password);
            }
        }
      } catch (e) {
        console.error("Email auth error", e);
        notify(e.message, "error");
        setLoading(false);
      }
    };

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 relative overflow-hidden" style={{ backgroundColor: '#020617', minHeight: '100vh' }}>
        <div className="absolute top-0 left-0 w-96 h-96 bg-cyan-500/20 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-fuchsia-500/20 rounded-full blur-[100px] translate-x-1/2 translate-y-1/2"></div>

        <div className="bg-slate-900/80 backdrop-blur-md p-8 rounded-2xl border border-slate-700 w-full max-w-md shadow-2xl shadow-cyan-500/10 relative z-10" style={{ backgroundColor: 'rgba(15, 23, 42, 0.8)', borderColor: '#334155' }}>
          <div className="flex justify-center mb-6">
            <div className="bg-gradient-to-br from-cyan-400 to-blue-600 p-3 rounded-xl">
              <Car className="w-8 h-8 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-center text-white mb-2 tracking-tight">Corp<span className="text-cyan-400">Ride</span></h1>
          <p className="text-slate-400 text-center mb-6">
            {isSignUp ? "Create your corporate account" : "Premium Commute for Professionals"}
          </p>

          <div className="flex bg-slate-800 p-1 rounded-lg mb-6 border border-slate-700">
            <button 
              type="button"
              onClick={() => setRole('seeker')}
              className={`flex-1 flex items-center justify-center py-2 rounded-md text-sm font-medium transition-all ${
                role === 'seeker' 
                ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-500/20' 
                : 'text-slate-400 hover:text-white'
              }`}
            >
              <Search className="w-4 h-4 mr-2" /> Find Ride
            </button>
            <button 
              type="button"
              onClick={() => setRole('provider')}
              className={`flex-1 flex items-center justify-center py-2 rounded-md text-sm font-medium transition-all ${
                role === 'provider' 
                ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/20' 
                : 'text-slate-400 hover:text-white'
              }`}
            >
              <Car className="w-4 h-4 mr-2" /> Offer Ride
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {isSignUp && (
              <div className="relative">
                <User className="absolute left-3 top-3.5 text-slate-500 w-5 h-5" />
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white focus:outline-none focus:border-cyan-400 transition-colors"
                  placeholder="Full Name"
                />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute left-3 top-3.5 text-slate-500 w-5 h-5" />
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white focus:outline-none focus:border-cyan-400 transition-colors"
                placeholder="Corporate Email"
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-3.5 text-slate-500 w-5 h-5" />
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-3 pl-10 pr-4 text-white focus:outline-none focus:border-cyan-400 transition-colors"
                placeholder="Password"
              />
            </div>

            <button 
              disabled={loading}
              className={`w-full bg-gradient-to-r text-white font-semibold py-3 rounded-lg transition-all transform hover:scale-[1.02] shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${
                role === 'provider' ? 'from-cyan-500 to-blue-600 shadow-cyan-500/25' : 'from-fuchsia-500 to-purple-600 shadow-fuchsia-500/25'
              }`}
            >
              {loading ? "Processing..." : (isSignUp ? `Join as ${role === 'provider' ? 'Provider' : 'Seeker'}` : `Login as ${role === 'provider' ? 'Provider' : 'Seeker'}`)}
            </button>
          </form>

          <div className="flex items-center my-6">
            <div className="flex-grow border-t border-slate-700"></div>
            <span className="px-3 text-slate-500 text-sm">OR</span>
            <div className="flex-grow border-t border-slate-700"></div>
          </div>

          <div className="space-y-3">
            <button 
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white font-medium py-3 rounded-lg border border-slate-600 transition-all flex items-center justify-center space-x-3"
            >
              <GoogleLogo />
              <span>Continue with Google</span>
            </button>
          </div>

          <div className="mt-6 text-center">
            <p className="text-slate-400 text-sm">
              {isSignUp ? "Already have an account? " : "Don't have an account? "}
              <button 
                onClick={() => setIsSignUp(!isSignUp)}
                className="text-cyan-400 hover:text-cyan-300 font-semibold ml-1"
              >
                {isSignUp ? "Login" : "Sign Up"}
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  };

  const RoleSelection = () => (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 relative" style={{ backgroundColor: '#020617' }}>
      <button 
        onClick={handleLogout} 
        className="absolute top-6 left-6 flex items-center text-slate-400 hover:text-white transition-colors group"
      >
        <ArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform" /> Logout
      </button>

      <h2 className="text-3xl font-bold text-white mb-8">Welcome back, {user?.name}</h2>
      <p className="text-slate-400 mb-8">How will you commute today?</p>
      
      <div className="grid md:grid-cols-2 gap-8 w-full max-w-4xl">
        <div 
          onClick={() => setView('provider')}
          className="bg-slate-900 border border-slate-700 p-8 rounded-2xl flex flex-col items-center text-center cursor-pointer hover:border-cyan-400 hover:scale-105 transition-all group"
        >
          <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6 group-hover:bg-cyan-500/20 transition-colors">
            <Car className="w-10 h-10 text-cyan-400" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2">Offer a Ride</h3>
        </div>

        <div 
          onClick={() => setView('seeker')}
          className="bg-slate-900 border border-slate-700 p-8 rounded-2xl flex flex-col items-center text-center cursor-pointer hover:border-fuchsia-400 hover:scale-105 transition-all group"
        >
          <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6 group-hover:bg-fuchsia-500/20 transition-colors">
            <Search className="w-10 h-10 text-fuchsia-400" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-2">Find a Ride</h3>
        </div>
      </div>
    </div>
  );

  const SubscriptionModal = () => {
    const plans = [
      { id: 'monthly', name: 'Monthly Pass', price: '₹499', features: ['Unlimited Searches', 'Priority Support'] },
      { id: 'yearly', name: 'Annual Pro', price: '₹4999', features: ['All Monthly features', 'Gold Member Badge', '2 Free Rides'] },
    ];

    const handleSubscribe = () => {
      setUser({ ...user, isSubscribed: true });
      notify("Subscription Active! Thanks for paying.");
      setShowSubscriptionModal(false);
    };

    if (!showSubscriptionModal) return null;

    return (
      <div className="fixed inset-0 bg-black/95 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6 animate-in fade-in duration-300">
         <div className="text-center mb-8">
            <div className="inline-block p-4 rounded-full bg-red-500/20 mb-4 animate-bounce">
                <AlertCircle className="w-12 h-12 text-red-500" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">Free Trial Expired!</h2>
            <p className="text-slate-400">Your 3-day free access has ended. Please subscribe to continue using CorpRide.</p>
         </div>
         
         <div className="grid md:grid-cols-2 gap-6 max-w-4xl w-full">
           {plans.map((plan) => (
             <div key={plan.id} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 hover:border-cyan-400 transition-all cursor-pointer group hover:shadow-2xl hover:shadow-cyan-500/10">
               <h3 className="text-xl font-bold text-white mb-2">{plan.name}</h3>
               <div className="text-4xl font-bold text-cyan-400 mb-6">{plan.price}<span className="text-base font-normal text-slate-500">/{plan.id}</span></div>
               <ul className="space-y-3 mb-8">
                 {plan.features.map((f, i) => (
                   <li key={i} className="flex items-center text-slate-300">
                     <CheckCircle2 className="w-5 h-5 text-cyan-500 mr-2" /> {f}
                   </li>
                 ))}
               </ul>
               <button onClick={handleSubscribe} className="w-full py-3 rounded-lg border border-cyan-500 text-cyan-400 font-semibold group-hover:bg-cyan-500 group-hover:text-white transition-all">
                 Select Plan
               </button>
             </div>
           ))}
         </div>
         <p className="mt-8 text-xs text-slate-500">Secure Payment Gateway Secured by Stripe (Mock)</p>
      </div>
    );
  };

  const ProviderDashboard = () => {
    const [activeTab, setActiveTab] = useState('pool'); 
    
    // Core Form States
    const [formData, setFormData] = useState({
      source: '', destination: '', date: '', time: '09:00', seats: 3, distance: '', vehicle: ''
    });
    
    // Map Picker State
    const [showMapFor, setShowMapFor] = useState(null); // 'source' or 'destination'

    // GPS Coordinates & Routing State
    const [sourceCoords, setSourceCoords] = useState(null);
    const [destCoords, setDestCoords] = useState(null);
    const [isCalculatingDistance, setIsCalculatingDistance] = useState(false);
    const [routeGeoJSON, setRouteGeoJSON] = useState(null);

    const [rentData, setRentData] = useState({
      vehicle: '', rate: '', location: '', features: '', fuelType: 'Petrol', transmission: 'Manual'
    });
    
    const [rentImages, setRentImages] = useState([]);

    // Auto Calculate Distance and Fetch Path Route when both coords are available
    useEffect(() => {
        if (sourceCoords && destCoords) {
            const fetchDistanceAndRoute = async () => {
                setIsCalculatingDistance(true);
                try {
                    // OSRM Public API: Fetch driving distance and detailed path geometry
                    const url = `https://router.project-osrm.org/route/v1/driving/${sourceCoords.lon},${sourceCoords.lat};${destCoords.lon},${destCoords.lat}?overview=full&geometries=geojson`;
                    const res = await fetch(url);
                    if (!res.ok) throw new Error("OSRM API error");
                    const data = await res.json();
                    
                    if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
                        const route = data.routes[0];
                        const distanceKm = (route.distance / 1000).toFixed(1);
                        setFormData(prev => ({ ...prev, distance: distanceKm }));
                        setRouteGeoJSON(route.geometry);
                    }
                } catch (error) {
                    console.warn("Error fetching route from OSRM:", error);
                } finally {
                    setIsCalculatingDistance(false);
                }
            };
            fetchDistanceAndRoute();
        } else {
            setRouteGeoJSON(null); // Clear map if one coordinate is missing
        }
    }, [sourceCoords, destCoords]);


    const handleSubmit = async (e) => {
      e.preventDefault();
      const realUid = auth?.currentUser?.uid || user.uid;
      const newRide = {
        providerName: user.name,
        providerId: realUid,
        ...formData,
        sourceCoords,
        destCoords,
        bookedSeats: 0,
        costPerKm: 5,
        totalSeats: parseInt(formData.seats),
        distance: parseFloat(formData.distance) || 0,
        createdAt: new Date().toISOString()
      };
      try {
        if (db) {
           await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'rides'), newRide);
           notify("Ride Published to Cloud!");
        } else {
           throw new Error("No DB");
        }
      } catch (error) {
        console.warn("Using local storage fallback", error);
        setRides([...rides, { ...newRide, id: 'local-' + Date.now() }]);
        notify("Ride Published (Local Mode)");
      }
      
      // Reset
      setFormData({ source: '', destination: '', date: '', time: '09:00', seats: 3, distance: '', vehicle: '' });
      setSourceCoords(null);
      setDestCoords(null);
      setRouteGeoJSON(null);
    };

    const handleImageUpload = (e) => {
        const files = Array.from(e.target.files);
        if (files.length + rentImages.length > 5) {
            notify("Maximum 5 images allowed", "error");
            return;
        }

        const promises = files.map(file => {
          return new Promise((resolve) => {
             const reader = new FileReader();
             reader.onload = (event) => {
               const img = new Image();
               img.onload = () => {
                 const canvas = document.createElement('canvas');
                 const ctx = canvas.getContext('2d');
                 const MAX_SIZE = 600; 
                 let width = img.width;
                 let height = img.height;
                 
                 if (width > height) {
                    if (width > MAX_SIZE) {
                        height *= MAX_SIZE / width;
                        width = MAX_SIZE;
                    }
                 } else {
                    if (height > MAX_SIZE) {
                        width *= MAX_SIZE / height;
                        height = MAX_SIZE;
                    }
                 }
                 
                 canvas.width = width;
                 canvas.height = height;
                 ctx.drawImage(img, 0, 0, width, height);
                 resolve(canvas.toDataURL('image/jpeg', 0.7));
               };
               img.src = event.target.result;
             };
             reader.readAsDataURL(file);
          });
        });

        Promise.all(promises).then(base64Images => {
            setRentImages([...rentImages, ...base64Images]);
        });
    };

    const removeImage = (index) => {
        const updatedImages = rentImages.filter((_, i) => i !== index);
        setRentImages(updatedImages);
    };

    const handleRentListSubmit = async (e) => {
      e.preventDefault();
      const finalImages = rentImages.length > 0 ? rentImages : ["https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=800&auto=format&fit=crop&q=60"];
      const realUid = auth?.currentUser?.uid || user.uid;
      const newRental = {
        ownerName: user.name,
        ownerId: realUid,
        vehicle: rentData.vehicle,
        ratePerHour: parseInt(rentData.rate),
        location: rentData.location,
        images: finalImages, 
        fuelType: rentData.fuelType, 
        transmission: rentData.transmission,
        seats: 5,
        createdAt: new Date().toISOString(),
        bookedDates: [] 
      };
      try {
        if (db) {
            await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'rentals'), newRental);
            notify("Car Listed for Rent in Cloud!");
        } else {
            throw new Error("No DB");
        }
      } catch (error) {
        console.warn("Using local storage fallback", error);
        setRentals([...rentals, { ...newRental, id: 'rent-' + Date.now() }]);
        notify("Car Listed for Rent (Local Mode)");
      }
      setRentData({ vehicle: '', rate: '', location: '', features: '', fuelType: 'Petrol', transmission: 'Manual' });
      setRentImages([]); 
    };

    const handleDeleteRide = async (id) => {
        if (!confirm('Delete this ride?')) return;
        try {
            if (!id.startsWith('1') && !id.startsWith('2') && !id.startsWith('3')) { 
                await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'rides', id));
                notify("Ride deleted from Cloud");
            } else {
                notify("Cannot delete demo rides", "error");
            }
        } catch (e) {
            console.error("Delete failed", e);
        }
    };

    const handleDeleteRental = async (id) => {
        if (!confirm('Remove this car listing?')) return;
        try {
            if (!id.startsWith('r')) { 
                await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'rentals', id));
                notify("Listing removed from Cloud");
            } else {
                notify("Cannot remove demo listings", "error");
            }
        } catch (e) {
            console.error("Delete failed", e);
        }
    };

    const myRides = rides.filter(r => r.providerId === user.uid);
    const myRentals = rentals.filter(r => r.ownerId === user.uid);

    return (
      <DashboardLayout title="Provider Dashboard" color="cyan">
        <div className="max-w-4xl mx-auto">
          <div className="flex space-x-4 mb-8">
            <button 
              onClick={() => setActiveTab('pool')}
              className={`flex-1 py-3 rounded-xl font-bold transition-all ${
                activeTab === 'pool' ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/20' : 'bg-slate-900 border border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <Car className="w-5 h-5 inline-block mr-2" /> Offer Pool
            </button>
            <button 
              onClick={() => setActiveTab('list_rent')}
              className={`flex-1 py-3 rounded-xl font-bold transition-all ${
                activeTab === 'list_rent' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'bg-slate-900 border border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              <Key className="w-5 h-5 inline-block mr-2" /> List Car for Rent
            </button>
          </div>

          {activeTab === 'pool' && (
            <div className="space-y-8">
                <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-xl animate-in fade-in slide-in-from-bottom-4">
                  <h3 className="text-xl font-semibold text-white mb-6 flex items-center">
                    <PlusCircle className="mr-2 text-cyan-400" /> Publish a New Ride
                  </h3>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <LocationInput 
                         label="Source" 
                         placeholder="Start Location" 
                         value={formData.source}
                         onChange={(val) => {
                             setFormData(prev => ({ ...prev, source: val }));
                             setSourceCoords(null); 
                         }}
                         onSelect={(coords) => setSourceCoords(coords)}
                         onOpenMap={() => setShowMapFor('source')}
                      />
                      
                      <LocationInput 
                         label="Destination" 
                         placeholder="End Location" 
                         value={formData.destination}
                         onChange={(val) => {
                             setFormData(prev => ({ ...prev, destination: val }));
                             setDestCoords(null); 
                         }}
                         onSelect={(coords) => setDestCoords(coords)}
                         onOpenMap={() => setShowMapFor('destination')}
                      />
                    </div>

                    {/* Interactive Real Map Preview */}
                    {routeGeoJSON && (
                        <div className="mt-4 mb-4">
                            <label className="block text-slate-400 text-sm mb-2">Route Map</label>
                            <RouteMapPreview sourceCoords={sourceCoords} destCoords={destCoords} routeGeoJSON={routeGeoJSON} />
                        </div>
                    )}
                    
                    <div className="grid grid-cols-2 gap-4 mt-4">
                       <div>
                        <label className="block text-slate-400 text-sm mb-1">Date</label>
                        <input value={formData.date} required type="date" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-cyan-400 focus:outline-none" onChange={e => setFormData({...formData, date: e.target.value})} />
                      </div>
                      <div>
                        <label className="block text-slate-400 text-sm mb-1">Time</label>
                        <input value={formData.time} required type="time" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-cyan-400 focus:outline-none" onChange={e => setFormData({...formData, time: e.target.value})} />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="relative">
                        <label className="block text-slate-400 text-sm mb-1">Distance (km)</label>
                        <input 
                           value={formData.distance} 
                           required 
                           type="number" 
                           step="0.1"
                           placeholder="Est. Km" 
                           className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 pr-10 text-white focus:border-cyan-400 focus:outline-none transition-all" 
                           onChange={e => setFormData({...formData, distance: e.target.value})} 
                        />
                        {isCalculatingDistance && <Loader2 className="absolute right-3 top-9 w-4 h-4 text-cyan-400 animate-spin" />}
                      </div>
                       <div>
                        <label className="block text-slate-400 text-sm mb-1">Seats Available</label>
                        <input required type="number" min="1" max="6" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-cyan-400 focus:outline-none" value={formData.seats} onChange={e => setFormData({...formData, seats: e.target.value})} />
                      </div>
                       <div>
                        <label className="block text-slate-400 text-sm mb-1">Vehicle Model</label>
                        <input value={formData.vehicle} required type="text" placeholder="Car model" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-cyan-400 focus:outline-none" onChange={e => setFormData({...formData, vehicle: e.target.value})} />
                      </div>
                    </div>

                    <div className="bg-slate-800/50 p-4 rounded-lg flex justify-between items-center border border-slate-700">
                      <span className="text-slate-400">Estimated Fare per passenger:</span>
                      <span className="text-xl font-bold text-green-400">
                         ₹{formData.distance ? (formData.distance * formData.costPerKm || formData.distance * 5).toFixed(0) : 0}
                      </span>
                    </div>

                    <button className="w-full bg-cyan-500 hover:bg-cyan-600 text-white font-bold py-3 rounded-lg shadow-lg shadow-cyan-500/20 transition-all">
                      Post Ride
                    </button>
                  </form>
                </div>
                
                {/* My Active Rides List */}
                <div className="mt-8 border-t border-slate-800 pt-6">
                    <h3 className="text-xl font-bold text-white mb-4">My Active Rides</h3>
                    {myRides.length === 0 ? (
                        <p className="text-slate-500 text-sm">You haven't posted any rides yet.</p>
                    ) : (
                        <div className="space-y-3">
                            {myRides.map(ride => (
                                <div key={ride.id} className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex justify-between items-center">
                                    <div>
                                        <div className="text-white font-semibold">{ride.source} → {ride.destination}</div>
                                        <div className="text-slate-400 text-xs mt-1">{ride.date} at {ride.time} • {ride.vehicle}</div>
                                        <div className="text-cyan-400 text-xs mt-1">{ride.bookedSeats} / {ride.totalSeats} seats booked</div>
                                    </div>
                                    <button 
                                        onClick={() => handleDeleteRide(ride.id)} 
                                        className="text-slate-500 hover:text-red-500 transition-colors p-2"
                                        title="Delete Ride"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
          )}

          {activeTab === 'list_rent' && (
            <div className="space-y-8">
                <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-xl animate-in fade-in slide-in-from-bottom-4">
                   <h3 className="text-xl font-semibold text-white mb-6 flex items-center">
                    <Key className="mr-2 text-indigo-400" /> Put your Car on Rent
                  </h3>
                  <form onSubmit={handleRentListSubmit} className="space-y-4">
                     <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-slate-400 text-sm mb-1">Vehicle Model</label>
                          <input value={rentData.vehicle} required type="text" placeholder="e.g. Swift Dzire" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-400 focus:outline-none" onChange={e => setRentData({...rentData, vehicle: e.target.value})} />
                        </div>
                        <div>
                          <label className="block text-slate-400 text-sm mb-1">Location</label>
                          <input value={rentData.location} required type="text" placeholder="Pickup Location" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-400 focus:outline-none" onChange={e => setRentData({...rentData, location: e.target.value})} />
                        </div>
                     </div>
                     
                     <div className="grid grid-cols-2 gap-4">
                         <div>
                            <label className="block text-slate-400 text-sm mb-1">Transmission</label>
                            <select 
                                value={rentData.transmission}
                                onChange={e => setRentData({...rentData, transmission: e.target.value})}
                                className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-400 focus:outline-none"
                            >
                                <option value="Manual">Manual</option>
                                <option value="Automatic">Automatic</option>
                            </select>
                         </div>
                         <div>
                            <label className="block text-slate-400 text-sm mb-1">Fuel Type</label>
                            <select 
                                value={rentData.fuelType}
                                onChange={e => setRentData({...rentData, fuelType: e.target.value})}
                                className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-400 focus:outline-none"
                            >
                                <option value="Petrol">Petrol</option>
                                <option value="Diesel">Diesel</option>
                                <option value="CNG">CNG</option>
                                <option value="Electric">Electric</option>
                            </select>
                         </div>
                     </div>
                     
                     {/* Image Upload Section */}
                     <div>
                        <label className="block text-slate-400 text-sm mb-2">Car Photos (Max 5)</label>
                        <div className="flex flex-col space-y-3">
                            <label className="cursor-pointer bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus-within:border-indigo-400 hover:bg-slate-700 transition-colors flex items-center justify-center w-full dashed-border">
                                <span className="flex items-center"><ImageIcon className="w-5 h-5 mr-2 text-indigo-400"/> Click to Upload Images</span>
                                <input type="file" multiple accept="image/*" className="hidden" onChange={handleImageUpload} />
                            </label>
                            
                            {/* Image Previews */}
                            {rentImages.length > 0 && (
                                <div className="flex space-x-2 overflow-x-auto pb-2">
                                    {rentImages.map((src, idx) => (
                                        <div key={idx} className="relative w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden border border-slate-600 group">
                                            <img src={src} alt="Preview" className="w-full h-full object-cover" />
                                            <button 
                                                type="button" 
                                                onClick={() => removeImage(idx)} 
                                                className="absolute top-0 right-0 bg-black/70 text-white p-1 rounded-bl hover:bg-red-600 transition-colors"
                                            >
                                                <X className="w-3 h-3"/>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                     </div>

                     <div>
                        <label className="block text-slate-400 text-sm mb-1">Hourly Rate (₹)</label>
                        <input value={rentData.rate} required type="number" placeholder="e.g. 200" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-400 focus:outline-none" onChange={e => setRentData({...rentData, rate: e.target.value})} />
                     </div>
                     <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700">
                        <p className="text-sm text-slate-400">Note: Your car will be listed for rental seekers. Minimum booking duration is 5 hours.</p>
                     </div>
                     <button className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-bold py-3 rounded-lg shadow-lg shadow-indigo-500/20 transition-all">
                      List Vehicle
                    </button>
                  </form>
                </div>
                
                 {/* My Rentals List */}
                <div className="mt-8 border-t border-slate-800 pt-6">
                    <h3 className="text-xl font-bold text-white mb-4">My Listed Cars</h3>
                    {myRentals.length === 0 ? (
                        <p className="text-slate-500 text-sm">You haven't listed any cars for rent.</p>
                    ) : (
                        <div className="space-y-3">
                            {myRentals.map(car => (
                                <div key={car.id} className="bg-slate-900 border border-slate-700 rounded-lg p-4 flex justify-between items-center">
                                    <div className="flex items-center space-x-3">
                                        <div className="h-12 w-12 rounded bg-slate-800 overflow-hidden">
                                            {car.images && car.images[0] ? (
                                                <img src={car.images[0]} className="w-full h-full object-cover" alt={car.vehicle} />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-xl">🚗</div>
                                            )}
                                        </div>
                                        <div>
                                            <div className="text-white font-semibold">{car.vehicle}</div>
                                            <div className="text-slate-400 text-xs mt-1">₹{car.ratePerHour}/hr • {car.location}</div>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => handleDeleteRental(car.id)} 
                                        className="text-slate-500 hover:text-red-500 transition-colors p-2"
                                        title="Remove Listing"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
          )}

          {/* Render the Map Modal if triggered */}
          {showMapFor && (
            <MapPickerModal 
               title={`Select ${showMapFor === 'source' ? 'Source' : 'Destination'} Location`}
               onClose={() => setShowMapFor(null)}
               onConfirm={(address, coords) => {
                  setFormData(prev => ({ ...prev, [showMapFor]: address }));
                  if (showMapFor === 'source') setSourceCoords(coords);
                  if (showMapFor === 'destination') setDestCoords(coords);
                  setShowMapFor(null);
               }}
            />
          )}

        </div>
      </DashboardLayout>
    );
  };

  const BookingModal = ({ ride, onClose, onConfirm }) => {
    const [step, setStep] = useState('summary');
    const [isProcessing, setIsProcessing] = useState(false);
    const [routeGeoJSON, setRouteGeoJSON] = useState(null);

    const totalFare = ride.distance * ride.costPerKm;

    // Fetch Route Map specifically for the Seeker's Booking View
    useEffect(() => {
       if (ride && ride.sourceCoords && ride.destCoords) {
           const fetchRoute = async () => {
              try {
                  const url = `https://router.project-osrm.org/route/v1/driving/${ride.sourceCoords.lon},${ride.sourceCoords.lat};${ride.destCoords.lon},${ride.destCoords.lat}?overview=full&geometries=geojson`;
                  const res = await fetch(url);
                  const data = await res.json();
                  if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
                      setRouteGeoJSON(data.routes[0].geometry);
                  }
              } catch (e) {
                  console.warn("Failed to load map route in booking modal", e);
              }
           };
           fetchRoute();
       }
    }, [ride]);

    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl relative overflow-hidden">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-bold text-white">{step === 'summary' ? 'Ride Summary' : 'Payment'}</h3>
            <button onClick={onClose} className="text-slate-500 hover:text-white"><X className="w-5 h-5"/></button>
          </div>
          {step === 'summary' && (
            <div className="space-y-6">
               
               {/* Display Interactive Route Map if coords exist */}
               {ride.sourceCoords && ride.destCoords && (
                   <div className="w-full border border-slate-700 rounded-xl overflow-hidden shadow-inner">
                      <RouteMapPreview sourceCoords={ride.sourceCoords} destCoords={ride.destCoords} routeGeoJSON={routeGeoJSON} />
                   </div>
               )}

               <div className="bg-slate-800/50 p-4 rounded-xl space-y-3">
                  <div className="flex justify-between text-slate-300"><span>Source</span><span className="text-white text-right ml-4 truncate">{ride.source}</span></div>
                  <div className="flex justify-between text-slate-300"><span>Dest</span><span className="text-white text-right ml-4 truncate">{ride.destination}</span></div>
                  <div className="flex justify-between text-slate-300"><span>Date</span><span className="text-white">{ride.date}</span></div>
                  <div className="border-t border-slate-700 pt-2 flex justify-between text-white font-bold text-lg"><span>Total</span><span>₹{totalFare}</span></div>
               </div>
               <button onClick={() => setStep('payment')} className="w-full bg-fuchsia-600 hover:bg-fuchsia-700 text-white py-3 rounded-xl font-bold transition-all">Proceed to Payment</button>
            </div>
          )}
          {step === 'payment' && (
             <div className="space-y-4">
                <div className="bg-slate-800 p-4 rounded-lg text-center text-slate-400">Mock Card Payment<br/>**** **** **** 4242</div>
                <button 
                  onClick={() => { setIsProcessing(true); setTimeout(() => { onConfirm(ride.id); }, 1500); }} 
                  disabled={isProcessing}
                  className="w-full bg-green-600 text-white py-3 rounded-xl font-bold transition-all"
                >
                  {isProcessing ? "Processing..." : `Pay ₹${totalFare}`}
                </button>
             </div>
          )}
        </div>
      </div>
    );
  };

  const RentalModal = ({ car, onClose }) => {
    const [hours, setHours] = useState(5);
    const [isBooked, setIsBooked] = useState(false);
    
    // NEW: State for booking fields
    const [bookingDate, setBookingDate] = useState('');
    const [license, setLicense] = useState(null);

    const handleBook = async () => {
      // Validate inputs
      if (!bookingDate) {
         notify("Please select a date for your rental.", "error");
         return;
      }
      if (!license) {
         notify("Please upload your driver's license.", "error");
         return;
      }

      setIsBooked(true);
      
      // Use selected date instead of today
      const dateToBook = bookingDate; 

      if (car.id && !car.id.startsWith('r')) { 
          try {
             if (db) {
                const rentalRef = doc(db, 'artifacts', appId, 'public', 'data', 'rentals', car.id);
                await updateDoc(rentalRef, {
                    bookedDates: arrayUnion(dateToBook)
                });
             }
          } catch (e) {
             console.error("Booking error:", e);
          }
      }
      setTimeout(() => {
        notify(`Ride successfully booked! ${car.vehicle} reserved for ${hours} hours on ${dateToBook}.`, "success");
        onClose();
      }, 1000);
    };
    
    const handleLicenseUpload = (e) => {
        if (e.target.files && e.target.files[0]) {
            setLicense(e.target.files[0]);
        }
    };

    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
           <div className="flex justify-between items-center mb-4">
             <h3 className="text-xl font-bold text-white">Rent {car.vehicle}</h3>
             <button onClick={onClose}><X className="text-slate-500 hover:text-white" /></button>
           </div>
           <div className="space-y-4">
              <div className="bg-slate-800 p-4 rounded-lg">
                 <div className="h-40 w-full mb-4 overflow-hidden rounded-lg">
                    {car.images && car.images[0] ? (
                      <img src={car.images[0]} alt={car.vehicle} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-slate-700 flex items-center justify-center text-4xl">🚗</div>
                    )}
                 </div>
                 <div className="flex items-center justify-between">
                    <div>
                        <div className="text-white font-bold text-lg">{car.vehicle}</div>
                        <div className="text-slate-400 text-sm">₹{car.ratePerHour}/hr</div>
                    </div>
                 </div>
              </div>
              
              {/* NEW: Date Selection */}
              <div>
                 <label className="block text-slate-400 text-sm mb-2">Select Date</label>
                 <input 
                    type="date" 
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-400 focus:outline-none"
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    min={getFutureDate(0)}
                 />
              </div>

              {/* NEW: License Upload */}
              <div>
                  <label className="block text-slate-400 text-sm mb-2">Driver's License</label>
                  <label className="cursor-pointer bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus-within:border-indigo-400 hover:bg-slate-700 transition-colors flex items-center justify-center w-full dashed-border">
                    <span className="flex items-center">
                        <FileText className="w-4 h-4 mr-2 text-indigo-400"/> 
                        {license ? "License Uploaded" : "Upload License ID"}
                    </span>
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleLicenseUpload} />
                  </label>
                  {license && <p className="text-xs text-green-400 mt-1">File: {license.name}</p>}
              </div>

              <div>
                 <label className="block text-slate-400 text-sm mb-2">Duration (Min 5 hrs)</label>
                 <div className="flex items-center space-x-4">
                    <button onClick={() => setHours(Math.max(5, hours - 1))} className="bg-slate-800 p-2 rounded text-white">-</button>
                    <span className="text-white font-bold text-xl">{hours} hrs</span>
                    <button onClick={() => setHours(hours + 1)} className="bg-slate-800 p-2 rounded text-white">+</button>
                 </div>
              </div>
              <div className="flex justify-between items-center border-t border-slate-700 pt-4">
                 <span className="text-slate-400">Total Estimate</span>
                 <span className="text-2xl font-bold text-white">₹{hours * car.ratePerHour}</span>
              </div>
              <button onClick={handleBook} disabled={isBooked} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-bold">
                {isBooked ? "Confirming..." : "Confirm Rental"}
              </button>
           </div>
        </div>
      </div>
    );
  };

  const SeekerDashboard = () => {
    const [activeTab, setActiveTab] = useState('commute');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedRide, setSelectedRide] = useState(null); 
    const [selectedRental, setSelectedRental] = useState(null);

    const availableRides = rides.filter(ride => {
      const isNotFull = ride.bookedSeats < ride.totalSeats;
      const matchesSearch = 
        ride.source.toLowerCase().includes(searchTerm.toLowerCase()) || 
        ride.destination.toLowerCase().includes(searchTerm.toLowerCase());
      
      const todayStr = getFutureDate(0);
      const isDateValid = ride.date >= todayStr;

      return isNotFull && matchesSearch && isDateValid;
    });

    const availableRentals = rentals.filter(car => {
        const today = getFutureDate(0);
        return !car.bookedDates || !car.bookedDates.includes(today);
    });

    const handleConfirmBooking = async (rideId) => {
       const rideToBook = rides.find(r => r.id === rideId);
       if (!rideToBook) return;
       const updatedRides = rides.map(r => {
          if (r.id === rideId) return { ...r, bookedSeats: r.bookedSeats + 1 };
          return r;
       });
       setRides(updatedRides);
       try {
         if (db) {
            const rideRef = doc(db, 'artifacts', appId, 'public', 'data', 'rides', rideId);
            await updateDoc(rideRef, {
              bookedSeats: rideToBook.bookedSeats + 1
            });
          }
          notify("Ride successfully booked!", "success");
       } catch (error) {
         console.warn("Using local booking fallback", error);
         notify("Ride successfully booked! (Local mode)", "success");
       } finally {
         setSelectedRide(null); 
       }
    };

    return (
      <DashboardLayout title="Seeker Dashboard" color="fuchsia">
        <div className="max-w-4xl mx-auto">
          <div className="flex space-x-2 md:space-x-4 mb-8 overflow-x-auto pb-2">
            <button onClick={() => setActiveTab('commute')} className={`flex-1 min-w-[120px] py-3 rounded-xl font-bold transition-all whitespace-nowrap px-4 ${activeTab === 'commute' ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-500/20' : 'bg-slate-900 border border-slate-700 text-slate-400 hover:text-white'}`}><Car className="w-4 h-4 inline-block mr-2" /> Daily Pool</button>
            <button onClick={() => setActiveTab('rent')} className={`flex-1 min-w-[120px] py-3 rounded-xl font-bold transition-all whitespace-nowrap px-4 ${activeTab === 'rent' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'bg-slate-900 border border-slate-700 text-slate-400 hover:text-white'}`}><Key className="w-4 h-4 inline-block mr-2" /> Self Drive</button>
          </div>

          {activeTab === 'commute' && (
            <>
              <div className="relative mb-8">
                <Search className="absolute left-4 top-3.5 text-slate-500 w-5 h-5" />
                <input type="text" placeholder="Where are you going? (e.g. Gurgaon, Noida)" className="w-full bg-slate-900 border border-slate-700 rounded-full py-3 pl-12 pr-6 text-white focus:border-fuchsia-400 focus:outline-none shadow-lg" onChange={(e) => setSearchTerm(e.target.value)} />
              </div>
              <div className="space-y-4">
                {availableRides.length === 0 ? (
                  <div className="text-center py-10 text-slate-500">No rides found.</div>
                ) : (
                  availableRides.map(ride => (
                    <div key={ride.id} className="bg-slate-900 border border-slate-700 rounded-xl p-5 hover:border-fuchsia-500/50 transition-all shadow-lg flex flex-col md:flex-row justify-between items-center gap-4 animate-in fade-in slide-in-from-bottom-2">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 text-sm text-fuchsia-400 mb-1 font-semibold"><Clock className="w-4 h-4" /> <span>{ride.date} at {ride.time}</span></div>
                        <div className="flex items-center space-x-3 mb-2"><span className="text-lg font-bold text-white truncate max-w-[120px] sm:max-w-[200px]">{ride.source}</span><ChevronRight className="text-slate-500" /><span className="text-lg font-bold text-white truncate max-w-[120px] sm:max-w-[200px]">{ride.destination}</span></div>
                        <div className="flex items-center space-x-4 text-sm text-slate-400"><span className="flex items-center"><User className="w-4 h-4 mr-1" /> {ride.providerName}</span><span className="flex items-center"><Car className="w-4 h-4 mr-1" /> {ride.vehicle}</span></div>
                      </div>
                      <div className="flex flex-col items-end min-w-[120px]">
                        <div className="text-2xl font-bold text-white mb-1">₹{ride.distance * ride.costPerKm}</div>
                        <button onClick={() => setSelectedRide(ride)} className="bg-fuchsia-600 hover:bg-fuchsia-700 text-white px-6 py-2 rounded-full font-medium transition-colors shadow-lg">Book</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {activeTab === 'rent' && (
            <div className="grid md:grid-cols-2 gap-4 animate-in fade-in slide-in-from-right-4">
               {availableRentals.length === 0 ? (
                   <div className="text-slate-500 col-span-2 text-center py-10">No cars available for rent today.</div>
               ) : (
                   availableRentals.map(car => (
                     <div key={car.id} className="bg-slate-900 border border-slate-700 rounded-xl overflow-hidden hover:border-indigo-500 transition-all group">
                        <div className="h-48 overflow-hidden relative group">
                            {car.images && car.images.length > 0 ? (
                                <div className="flex overflow-x-auto snap-x snap-mandatory h-full hide-scrollbar">
                                    {car.images.map((img, i) => (
                                        <img key={i} src={img} className="w-full flex-shrink-0 object-cover snap-center" alt={car.vehicle} />
                                    ))}
                                </div>
                            ) : (
                                <div className="w-full h-full bg-slate-800 flex items-center justify-center text-4xl">🚗</div>
                            )}
                            <div className="absolute bottom-2 right-2 bg-black/50 backdrop-blur-sm px-2 py-1 rounded text-[10px] text-white flex items-center"><ImageIcon className="w-3 h-3 mr-1" /> {car.images ? car.images.length : 0}</div>
                        </div>
                        <div className="p-5">
                           <div className="flex justify-between items-start mb-2">
                              <div><h4 className="text-lg font-bold text-white">{car.vehicle}</h4><p className="text-xs text-slate-400">{car.ownerName}</p></div>
                              <div className="bg-indigo-500/20 text-indigo-300 px-2 py-1 rounded text-sm font-bold">₹{car.ratePerHour}/hr</div>
                           </div>
                           <div className="flex space-x-3 text-xs text-slate-400 mb-4">
                              <span className="flex items-center"><Fuel className="w-3 h-3 mr-1"/> {car.fuelType}</span>
                              <span className="flex items-center"><Car className="w-3 h-3 mr-1"/> {car.transmission}</span>
                              <span className="flex items-center"><User className="w-3 h-3 mr-1"/> {car.seats} Seats</span>
                           </div>
                           <div className="flex items-center text-xs text-slate-500 mb-4"><MapPin className="w-3 h-3 mr-1" /> {car.location}</div>
                           <button onClick={() => setSelectedRental(car)} className="w-full bg-slate-800 hover:bg-indigo-600 hover:text-white text-indigo-400 border border-indigo-500/30 py-2 rounded-lg transition-colors font-semibold">Rent Now</button>
                        </div>
                     </div>
                   ))
               )}
            </div>
          )}
          
          {selectedRide && <BookingModal ride={selectedRide} onClose={() => setSelectedRide(null)} onConfirm={handleConfirmBooking} />}
          {selectedRental && <RentalModal car={selectedRental} onClose={() => setSelectedRental(null)} />}
        </div>
      </DashboardLayout>
    );
  };

  // Shared Layout for Dashboards
  const DashboardLayout = ({ children, title, color }) => (
    <div className="min-h-screen bg-slate-950" style={{ backgroundColor: '#020617' }}>
      <nav className="bg-slate-900/50 backdrop-blur border-b border-slate-800 p-4 sticky top-0 z-10" style={{ backgroundColor: 'rgba(15, 23, 42, 0.8)' }}>
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-4">
             <div className="flex items-center space-x-2 cursor-pointer">
                <Car className={`w-6 h-6 text-${color}-400`} />
                <span className="text-xl font-bold text-white">Corp<span className={`text-${color}-400`}>Ride</span></span>
             </div>
          </div>
          <div className="flex items-center space-x-6">
             <button onClick={triggerTrialEnd} className="text-amber-400 hover:text-amber-300 flex items-center text-sm border border-amber-500/30 px-3 py-1 rounded-full bg-amber-500/10 hidden md:flex"><Hourglass className="w-4 h-4 mr-2"/> Simulate 3 Days Later</button>
             <button onClick={() => setView(view === 'provider' ? 'seeker' : 'provider')} className="text-slate-400 hover:text-white flex items-center text-sm" title="Quick Switch"><Repeat className="w-4 h-4 mr-1"/> Switch Mode</button>
             <button onClick={() => setShowRules(true)} className="text-slate-400 hover:text-white flex items-center text-sm"><Shield className="w-4 h-4 mr-1"/> Rules</button>
             <div className="relative">
              <button onClick={() => setShowProfileMenu(!showProfileMenu)} className="w-8 h-8 bg-gradient-to-tr from-slate-700 to-slate-600 rounded-full flex items-center justify-center text-white font-bold text-xs overflow-hidden ring-2 ring-transparent hover:ring-slate-500 transition-all focus:outline-none">
                {user?.photoURL ? <img src={user.photoURL} alt="User" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : (user?.name?.charAt(0) || 'U')}
              </button>
              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">
                  <div className="px-4 py-3 border-b border-slate-800">
                    <p className="text-sm text-white font-semibold truncate">{user?.name}</p>
                    <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <button onClick={() => { setShowProfileMenu(false); handleLogout(); }} className="w-full text-left px-4 py-3 text-sm text-red-400 hover:bg-slate-800 hover:text-red-300 flex items-center transition-colors"><LogOut className="w-4 h-4 mr-2" /> Sign Out</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
      <main className="p-6">
        <div className="max-w-6xl mx-auto"><h2 className={`text-2xl font-bold text-white mb-6 border-l-4 border-${color}-500 pl-4`}>{title}</h2>{children}</div>
      </main>
      {showRules && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6"><h3 className="text-xl font-bold text-white flex items-center"><AlertCircle className="text-red-500 mr-2" /> Strict Guidelines</h3><button onClick={() => setShowRules(false)} className="text-slate-500 hover:text-white">✕</button></div>
            <ul className="space-y-3 mb-6">{RULES.map((rule, idx) => (<li key={idx} className="flex items-start text-slate-300 text-sm"><span className="text-cyan-500 mr-2 font-bold">{idx + 1}.</span> {rule}</li>))}</ul>
            <button onClick={() => setShowRules(false)} className="w-full bg-slate-800 hover:bg-slate-700 text-white py-3 rounded-lg">I Understand</button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="font-sans text-slate-200" style={{ backgroundColor: '#020617', minHeight: '100vh', color: '#e2e8f0' }}>
      <LeafletStyles />
      {notification && (<div className={`fixed top-6 right-6 z-50 px-6 py-3 rounded-lg shadow-2xl flex items-center animate-bounce ${notification.type === 'error' ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>{notification.msg}</div>)}
      {isLoadingAuth ? <LoadingScreen /> : (
          <>
            <SubscriptionModal />
            {view === 'login' && <Login />}
            {/* Removed role_select since it's bypassed */}
            {view === 'provider' && <ProviderDashboard />}
            {view === 'seeker' && <SeekerDashboard />}
          </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CorpRideContent />
    </ErrorBoundary>
  );
}