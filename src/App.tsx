import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { supabase } from './supabaseClient'
import './App.css'
import { AdminPanel } from './AdminPanel'
import { UserMessages } from './UserMessages'
import { MyEvents } from './MyEvents'
import { AdminNotifications } from './AdminNotifications' // Al inicio, después de los otros imports
import { UserNotifications } from './UserNotifications'
import { VenueInfo } from './VenueInfo'
import { EventCreator } from './EventCreator' // Importar el nuevo componente

// Fix para los iconos de Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
})

// ==================== TYPES ====================
type UserType = 'spectator' | 'producer' | 'space' | null

type Event = {
  id: number
  title: string
  description: string
  date: string
  time: string
  location: string
  lat: number
  lng: number
  price: number
  genre: string
  genres?: string[]
  category: string
  is_free: boolean
  created_by?: string
  ticket_url?: string
  spotify_urls?: string[]
  instagram_urls?: string[]
}

// ==================== CONSTANTS ====================
const GENRES = [
  'Rock', 'Indie', 'Urbano', 'Cachengue', 'Milonga',
  'Latino/Salsa', 'Funk/Soul/R&B', 'Folclore', 'Brasil',
  'Pop', 'Electrónica/Techno/House'
]

const CATEGORIES = [
  'Música en vivo', 'DJs', 'Bailar', 'Teatro', 'Festivales'
]

const INTERESTS = [
  ...CATEGORIES,
  'Arte', 'Gastronomía', 'Deportes', 'Tecnología', 'Literatura'
]

const INITIAL_EVENT_FORM = {
  title: '',
  description: '',
  date: '',
  time: '',
  location: '',
  lat: -34.6037,
  lng: -58.3816,
  price: 0,
  genre: '',
  genres: [] as string[],
  category: 'Música en vivo',
  isFree: true,
  ticket_url: '',
  spotify_urls: [] as string[],
  instagram_urls: [] as string[]
}

const INITIAL_FILTERS = {
  dateFilter: 'week',
  category: '',
  genre: '',
  priceRange: 'all'
}

// ==================== STYLES ====================
const neonTitleStyle = {
  fontSize: '48px',
  marginBottom: '20px',
  color: '#FFF8DC',
  textShadow: '0 0 20px rgba(255, 140, 0, 0.8), 0 0 30px rgba(255, 69, 0, 0.6)',
  fontWeight: '900' as const,
  fontFamily: 'Impact, "Arial Black", sans-serif',
  letterSpacing: '3px',
  textTransform: 'uppercase' as const
}

const neonSubtitleStyle = {
  textShadow: '0 0 15px rgba(255, 140, 0, 0.6)',
  color: '#FFF8DC'
}

const containerBackgroundStyle = {
  position: 'fixed' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: '100vw',
  height: '100vh',
  background: `
    radial-gradient(ellipse 40% 50% at 50% 50%, transparent 0%, transparent 50%, #1a0a00 100%),
    repeating-radial-gradient(circle at 50% 50%, 
      #FF6B00 0px, 
      #FF6B00 8px, 
      #D35400 8px, 
      #D35400 16px
    )
  `,
  backgroundColor: '#1a0a00',
  margin: 0,
  padding: 0,
  overflow: 'auto'
}

const overlayStyle = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'radial-gradient(ellipse at center, transparent 0%, rgba(20, 10, 5, 0.7) 100%)',
  zIndex: 0
}

const contentStyle = {
  position: 'relative' as const,
  zIndex: 1,
  maxWidth: '1200px',
  margin: '0 auto',
  padding: '40px 20px',
  minHeight: '100vh'
}

// Paleta retro naranja-marrón
const RETRO_ORANGE = '#FF6B00'
const RETRO_DARK_ORANGE = '#D35400'
const DARK_BG = 'rgba(40, 20, 10, 0.92)'
const PRIMARY_COLOR = RETRO_ORANGE // AGREGADO: para compatibilidad

// Estilo de contenedor ondulado retro con círculos concéntricos
const wavyContainerStyle = {
  background: `
    radial-gradient(circle at 50% 50%, 
      transparent 0%,
      transparent 60%,
      rgba(0, 0, 0, 0.1) 70%,
      rgba(0, 0, 0, 0.2) 77%,
      rgba(0, 0, 0, 0.35) 83%,
      rgba(0, 0, 0, 0.5) 88%,
      rgba(0, 0, 0, 0.65) 92%,
      rgba(0, 0, 0, 0.78) 95%,
      rgba(0, 0, 0, 0.88) 97%,
      rgba(0, 0, 0, 0.95) 99%,
      rgba(0, 0, 0, 1) 100%
    ),
    radial-gradient(circle at 50% 50%, 
      rgba(40, 20, 10, 0.4) 0%,
      rgba(30, 15, 8, 0.6) 100%
    ),
    url(/luna-roja.png)
  `,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundBlendMode: 'overlay',
  padding: '35px 45px',
  borderRadius: '50%',
  border: 'none',
  backdropFilter: 'blur(10px)',
  boxShadow: `
    0 0 30px rgba(255, 107, 0, 0.4), 
    0 0 50px rgba(255, 107, 0, 0.2),
    inset 0 0 80px rgba(0, 0, 0, 0.4)
  `,
  position: 'relative' as const,
  overflow: 'visible',
  width: '480px',
  height: '480px',
  display: 'flex',
  flexDirection: 'column' as const,
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 1
}

// Variante más grande para el contenedor principal de bienvenida
const wavyContainerLargeStyle = {
  background: `
    radial-gradient(circle at 50% 50%, 
      transparent 0%,
      transparent 60%,
      rgba(0, 0, 0, 0.08) 68%,
      rgba(0, 0, 0, 0.15) 74%,
      rgba(0, 0, 0, 0.25) 79%,
      rgba(0, 0, 0, 0.38) 83%,
      rgba(0, 0, 0, 0.52) 87%,
      rgba(0, 0, 0, 0.65) 91%,
      rgba(0, 0, 0, 0.76) 94%,
      rgba(0, 0, 0, 0.85) 96%,
      rgba(0, 0, 0, 0.92) 98%,
      rgba(0, 0, 0, 0.97) 99%,
      rgba(0, 0, 0, 1) 100%
    ),
    radial-gradient(circle at 50% 50%, 
      rgba(30, 15, 8, 0.3) 0%,
      rgba(20, 10, 5, 0.55) 100%
    ),
    url(/luna-roja.png)
  `,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundBlendMode: 'overlay',
  padding: '40px 55px',
  borderRadius: '50%',
  border: 'none',
  backdropFilter: 'blur(10px)',
  boxShadow: `
    0 0 40px rgba(255, 107, 0, 0.5), 
    0 0 60px rgba(255, 107, 0, 0.3),
    inset 0 0 100px rgba(0, 0, 0, 0.5)
  `,
  position: 'relative' as const,
  overflow: 'visible',
  width: '550px',
  height: '550px',
  display: 'flex',
  flexDirection: 'column' as const,
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 1
}

// Variante pequeña para menú principal
const wavyContainerSmallStyle = {
  background: `
    radial-gradient(circle at 50% 50%, 
      transparent 0%,
      transparent 62%,
      rgba(0, 0, 0, 0.07) 69%,
      rgba(0, 0, 0, 0.14) 75%,
      rgba(0, 0, 0, 0.23) 80%,
      rgba(0, 0, 0, 0.34) 84%,
      rgba(0, 0, 0, 0.47) 87%,
      rgba(0, 0, 0, 0.6) 90%,
      rgba(0, 0, 0, 0.72) 93%,
      rgba(0, 0, 0, 0.82) 95%,
      rgba(0, 0, 0, 0.9) 97%,
      rgba(0, 0, 0, 0.96) 99%,
      rgba(0, 0, 0, 1) 100%
    ),
    radial-gradient(circle at 50% 50%, 
      rgba(30, 15, 8, 0.25) 0%,
      rgba(20, 10, 5, 0.5) 100%
    ),
    url(/luna-roja.png)
  `,
  backgroundSize: 'cover',
  backgroundPosition: 'center',
  backgroundBlendMode: 'overlay',
  padding: '30px 40px',
  borderRadius: '50%',
  border: 'none',
  backdropFilter: 'blur(10px)',
  boxShadow: `
    0 0 35px rgba(255, 107, 0, 0.45), 
    0 0 55px rgba(255, 107, 0, 0.25),
    inset 0 0 90px rgba(0, 0, 0, 0.45)
  `,
  position: 'relative' as const,
  overflow: 'visible',
  width: '380px',
  height: '380px',
  display: 'flex',
  flexDirection: 'column' as const,
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 1
}

// Estilo de botón ondulado retro
const wavyButtonStyle = (isHovered: boolean = false) => ({
  padding: '18px 45px',
  fontSize: '18px',
  cursor: 'pointer',
  borderRadius: '50px',
  background: isHovered ? RETRO_ORANGE : RETRO_DARK_ORANGE,
  color: '#FFF8DC',
  border: `3px solid ${isHovered ? '#FFD700' : RETRO_ORANGE}`,
  fontWeight: 'bold',
  backdropFilter: 'blur(5px)',
  boxShadow: isHovered 
    ? `0 0 30px rgba(255, 107, 0, 0.8), 0 8px 25px rgba(0, 0, 0, 0.5), inset 0 0 20px rgba(255, 215, 0, 0.3)`
    : `0 0 20px rgba(255, 107, 0, 0.5), 0 4px 15px rgba(0, 0, 0, 0.4)`,
  transition: 'all 0.3s ease',
  transform: isHovered ? 'translateY(-3px) scale(1.05)' : 'translateY(0) scale(1)',
  textShadow: isHovered ? '0 0 10px rgba(255, 215, 0, 0.8)' : 'none'
})

// ==================== COMPONENT ====================
function App() {
  // Estados principales
  const [userType, setUserType] = useState<UserType>(null)
  const [isRegistering, setIsRegistering] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [showEventForm, setShowEventForm] = useState(false)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [isModerator, setIsModerator] = useState(false)
  const [showAdminPanel, setShowAdminPanel] = useState(false)
  const [isGuestMode, setIsGuestMode] = useState(false)
  const [showMyEvents, setShowMyEvents] = useState(false)
  const [showUserMessages, setShowUserMessages] = useState(false)
  const [showUserNotifications, setShowUserNotifications] = useState(false)
  
  // Estados de datos
  const [events, setEvents] = useState<Event[]>([])
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [loginData, setLoginData] = useState({ email: '', password: '' })
  const [registerData, setRegisterData] = useState({
    email: '', password: '', confirmPassword: '', username: '', name: '',
    projectName: '', spaceName: '', age: '', socialMedia: '', gender: '',
    address: '', capacity: '', interests: [] as string[], contribution: '',
    eventTypes: '', services: '',
    venueLat: undefined as number | undefined,
    venueLng: undefined as number | undefined,
    venueWebsite: '',
    venueInstagram: ''
  })
  const [eventFormData, setEventFormData] = useState(INITIAL_EVENT_FORM)
  
  // Estados de búsqueda de ubicación
  const [locationSuggestions, setLocationSuggestions] = useState<any[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [isSearching, setIsSearching] = useState(false)

  // Estados para movimiento de luna
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 })

  // ==================== EFFECTS ====================
  useEffect(() => {
    loadEvents()
    checkUser()
  }, [])

  // Efecto para seguir el cursor
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 20 // Movimiento sutil de -10px a +10px
      const y = (e.clientY / window.innerHeight - 0.5) * 20
      setMousePosition({ x, y })
    }

    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  // ==================== AUTH FUNCTIONS ====================
  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: userData } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single()
      
      if (userData) {
        setCurrentUser(userData)
        setUserType(userData.user_type)
        setIsLoggedIn(true)
        setIsModerator(userData.is_moderator || false)
      }
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginData.email,
        password: loginData.password,
      })

      if (error) throw error

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single()

      if (userError || !userData) {
        console.error('Error obteniendo datos del usuario:', userError)
        alert('Tu usuario no tiene un perfil configurado. Por favor contacta al administrador.')
        await supabase.auth.signOut()
        return
      }

      setCurrentUser(userData)
      setUserType(userData.user_type)
      setIsLoggedIn(true)
      setIsModerator(userData.is_moderator || false)
      setIsGuestMode(false)
      loadEvents()
    } catch (error: any) {
      alert('Error en el login: ' + error.message)
    }
  }

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (registerData.password !== registerData.confirmPassword) {
      alert('Las contraseñas no coinciden')
      return
    }

    // Validar que espacios culturales tengan ubicación
    if (userType === 'space' && (!registerData.venueLat || !registerData.venueLng)) {
      alert('Debes seleccionar la ubicación de tu espacio en el mapa')
      return
    }

    // Validar que espacios culturales tengan Instagram
    if (userType === 'space' && !registerData.venueInstagram?.trim()) {
      alert('Debes ingresar el Instagram de tu espacio cultural')
      return
    }

    // Validar que espacios culturales tengan nombre del espacio
    if (userType === 'space' && !registerData.spaceName?.trim()) {
      alert('Debes ingresar el nombre de tu espacio cultural')
      return
    }

    try {
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: registerData.email,
        password: registerData.password,
        options: {
          emailRedirectTo: window.location.origin,
        }
      })

      if (authError) throw authError

      if (authData.user) {
        const { error: profileError } = await supabase
          .from('users')
          .insert([{
            id: authData.user.id,
            username: registerData.username,
            email: registerData.email,
            user_type: userType!,
            name: registerData.name,
            project_name: userType === 'producer' ? registerData.projectName : null,
            space_name: userType === 'space' ? registerData.spaceName : null,
            age: registerData.age ? parseInt(registerData.age) : null,
            social_media: registerData.socialMedia,
            gender: registerData.gender,
            address: registerData.address,
            capacity: registerData.capacity ? parseInt(registerData.capacity) : null,
            interests: registerData.interests,
            contribution: registerData.contribution,
            event_types: registerData.eventTypes,
            services: registerData.services,
            is_moderator: false,
            venue_lat: userType === 'space' ? registerData.venueLat : null,
            venue_lng: userType === 'space' ? registerData.venueLng : null,
            venue_website: userType === 'space' ? registerData.venueWebsite?.trim() || null : null,
            venue_instagram: userType === 'space' ? registerData.venueInstagram?.trim() || null : null
          }])

        if (profileError) throw profileError

        const { data: userData } = await supabase
          .from('users')
          .select('*')
          .eq('id', authData.user.id)
          .single()

        setCurrentUser(userData)
        setUserType(userData.user_type)
        setIsLoggedIn(true)
        setIsModerator(userData.is_moderator || false)
        setIsGuestMode(false)
        alert('¡Registro exitoso! Bienvenido a Salidas BA.')
        loadEvents()
      }
    } catch (error: any) {
      alert('Error en el registro: ' + error.message)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setIsLoggedIn(false)
    setUserType(null)
    setCurrentUser(null)
    setIsGuestMode(false)
  }

  const handleGuestMode = () => {
    setIsGuestMode(true)
    setUserType('spectator')
    loadEvents()
  }

  // ==================== EVENT FUNCTIONS ====================
  const cleanupPastEvents = async () => {
    try {
      await supabase.rpc('delete_past_events')
      console.log('Eventos pasados eliminados')
    } catch (error) {
      console.error('Error limpiando eventos:', error)
    }
  }

  const loadEvents = async () => {
    await cleanupPastEvents()
    
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('is_approved', true)
      .order('date', { ascending: true })

    if (error) {
      console.error('Error cargando eventos:', error)
    } else {
      // CAMBIO: Filtrar en el frontend solo para el mapa (próximos 7 días)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const weekEnd = new Date(today)
      weekEnd.setDate(today.getDate() + 7)
      weekEnd.setHours(23, 59, 59, 999)
      
      const eventsWithinWeek = (data || []).filter(event => {
        const eventDate = new Date(event.date + 'T00:00:00')
        return eventDate >= today && eventDate <= weekEnd
      })
      
      setEvents(eventsWithinWeek)
    }
  }

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!currentUser) {
      alert('Debes estar logueado para crear eventos')
      return
    }

    // Si es espacio cultural, usar su ubicación fija
    let eventLat = eventFormData.lat
    let eventLng = eventFormData.lng
    let eventLocation = eventFormData.location

    if (userType === 'space' && currentUser.venue_lat && currentUser.venue_lng) {
      eventLat = currentUser.venue_lat
      eventLng = currentUser.venue_lng
      eventLocation = currentUser.address || eventFormData.location
    }

    // Validar que tenga al menos un género seleccionado
    if (!eventFormData.genres || eventFormData.genres.length === 0) {
      alert('Debes seleccionar al menos un género musical')
      return
    }

    // Filtrar URLs vacías
    const spotify_urls = (eventFormData.spotify_urls || []).filter(url => url.trim() !== '')
    const instagram_urls = (eventFormData.instagram_urls || []).filter(url => url.trim() !== '')

    try {
      const { error } = await supabase
        .from('events')
        .insert([{
          title: eventFormData.title,
          description: eventFormData.description,
          date: eventFormData.date,
          time: eventFormData.time,
          location: eventLocation,
          lat: eventLat,
          lng: eventLng,
          price: eventFormData.isFree ? 0 : eventFormData.price,
          genre: eventFormData.genres[0],
          genres: eventFormData.genres,
          category: eventFormData.category,
          is_free: eventFormData.isFree,
          created_by: currentUser.id,
          is_approved: false,
          ticket_url: eventFormData.ticket_url?.trim() || null,
          spotify_urls: spotify_urls.length > 0 ? spotify_urls : null,
          instagram_urls: instagram_urls.length > 0 ? instagram_urls : null
        }])

      if (error) throw error

      alert('¡Evento creado! Será revisado por moderadores antes de publicarse.')
      setShowEventForm(false)
      setEventFormData(INITIAL_EVENT_FORM)
    } catch (error: any) {
      alert('Error creando evento: ' + error.message)
    }
  }

  // ==================== LOCATION SEARCH ====================
  const searchLocation = async (query: string) => {
    if (query.length < 3) {
      setLocationSuggestions([])
      setShowSuggestions(false)
      return
    }

    setIsSearching(true)
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + ', Buenos Aires, Argentina')}&limit=5&addressdetails=1`
      )
      const data = await response.json()
      setLocationSuggestions(data)
      setShowSuggestions(data.length > 0)
    } catch (error) {
      console.error('Error buscando ubicación:', error)
    } finally {
      setIsSearching(false)
    }
  }

  const selectLocation = (suggestion: any) => {
    setEventFormData({
      ...eventFormData,
      location: suggestion.display_name,
      lat: parseFloat(suggestion.lat),
      lng: parseFloat(suggestion.lon)
    })
    setShowSuggestions(false)
    setLocationSuggestions([])
  }

  // ==================== FILTER LOGIC ====================
  const filteredEvents = events.filter(event => {
    const eventDate = new Date(event.date + 'T00:00:00') // Asegura timezone correcto
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    let dateMatch = true
    if (filters.dateFilter === 'today') {
      const todayStr = today.toISOString().split('T')[0]
      const eventStr = event.date
      dateMatch = todayStr === eventStr
    } else if (filters.dateFilter === 'week') {
      const weekEnd = new Date(today)
      weekEnd.setDate(today.getDate() + 7)
      weekEnd.setHours(23, 59, 59, 999)
      // CORRECCIÓN: Incluir eventos desde hoy hasta 7 días después
      dateMatch = eventDate >= today && eventDate <= weekEnd
    }

    const categoryMatch = !filters.category || event.category === filters.category
    const genreMatch = !filters.genre || event.genre === filters.genre
    
    let priceMatch = true
    if (filters.priceRange === 'free') {
      priceMatch = event.is_free
    } else if (filters.priceRange === 'gorra') {
      priceMatch = !event.is_free && event.price === 0
    } else if (filters.priceRange === 'under10k') {
      priceMatch = !event.is_free && event.price > 0 && event.price < 10000
    } else if (filters.priceRange === '10k-25k') {
      priceMatch = !event.is_free && event.price >= 10000 && event.price <= 25000
    } else if (filters.priceRange === 'over25k') {
      priceMatch = !event.is_free && event.price > 25000
    }

    return dateMatch && categoryMatch && genreMatch && priceMatch
  })

  // ==================== RENDER FUNCTIONS ====================
  const renderWelcome = () => (
    <div style={{ textAlign: 'center', padding: '60px 20px' }}>
      <h1 style={neonTitleStyle}>
        🌙 Salidas en Buenos Aires
      </h1>
      <p style={{ 
        fontSize: '20px', 
        marginBottom: '40px', 
        color: '#FFF8DC',
        fontFamily: 'Georgia, serif',
        fontStyle: 'italic',
        textShadow: '0 2px 4px rgba(0,0,0,0.5)'
      }}>
        Descubrí los mejores eventos de música, baile y teatro
      </p>
      
      <div style={{ 
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: '60px'
      }}>
        <div style={{
          ...wavyContainerSmallStyle,
          transform: `translate(${mousePosition.x}px, ${mousePosition.y}px)`,
          transition: 'transform 0.3s ease-out'
        }}>
          <div style={{ textAlign: 'center', width: '100%', padding: '0 5px' }}>
            <h3 style={{ 
              marginBottom: '12px', 
              fontSize: '17px',
              fontWeight: 'bold',
              ...neonSubtitleStyle
            }}>
              👀 ¿Querés ver eventos sin registrarte?
            </h3>
            <button 
              onClick={handleGuestMode}
              style={{
                ...wavyButtonStyle(false),
                padding: '12px 28px',
                fontSize: '14px'
              }}
              onMouseEnter={(e) => {
                Object.assign(e.currentTarget.style, {
                  ...wavyButtonStyle(true),
                  padding: '12px 28px',
                  fontSize: '14px'
                })
              }}
              onMouseLeave={(e) => {
                Object.assign(e.currentTarget.style, {
                  ...wavyButtonStyle(false),
                  padding: '12px 28px',
                  fontSize: '14px'
                })
              }}
            >
              🗺️ Explorar eventos ahora
            </button>
            <p style={{ 
              marginTop: '12px', 
              fontSize: '11px', 
              color: 'rgba(255, 248, 220, 0.85)', 
              lineHeight: '1.4',
              maxWidth: '90%',
              margin: '12px auto 0'
            }}>
              Navegá sin registrarte. Creá una cuenta después para recibir sugerencias personalizadas.
            </p>
          </div>
        </div>
      </div>

      <div style={{ marginTop: '50px' }}>
        <h3 style={{ 
          marginBottom: '30px', 
          fontSize: '24px',
          fontWeight: 'bold',
          ...neonSubtitleStyle
        }}>
          O elegí tu perfil:
        </h3>
        <div style={{ display: 'flex', gap: '30px', justifyContent: 'center', flexWrap: 'wrap' }}>
          {[
            { type: 'spectator', icon: '👁️', label: 'Soy Espectador' },
            { type: 'producer', icon: '🎤', label: 'Soy Productor/Gestor' },
            { type: 'space', icon: '🏛️', label: 'Tengo un Espacio Cultural' }
          ].map(({ type, icon, label }) => (
            <button 
              key={type}
              onClick={() => setUserType(type as UserType)}
              style={wavyButtonStyle(false)}
              onMouseEnter={(e) => {
                Object.assign(e.currentTarget.style, wavyButtonStyle(true))
              }}
              onMouseLeave={(e) => {
                Object.assign(e.currentTarget.style, wavyButtonStyle(false))
              }}
            >
              {icon} {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )

  const renderLoginForm = () => (
    <div style={{ 
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '60vh',
      padding: '40px 20px'
    }}>
      <div style={{
        ...wavyContainerStyle,
        transform: `translate(${mousePosition.x}px, ${mousePosition.y}px)`,
        transition: 'transform 0.3s ease-out'
      }}>
        <div style={{ textAlign: 'center', width: '100%', padding: '0 15px' }}>
          <button 
            onClick={() => {
              setUserType(null)
              setIsGuestMode(false)
            }}
            style={{ 
              marginBottom: '18px', 
              padding: '8px 16px', 
              cursor: 'pointer', 
              borderRadius: '20px', 
              border: `2px solid ${RETRO_ORANGE}`,
              background: 'rgba(255, 107, 0, 0.2)',
              color: '#FFF8DC',
              fontWeight: 'bold',
              backdropFilter: 'blur(5px)',
              fontSize: '13px'
            }}
          >
            ← Volver
          </button>
          <h2 style={{ 
            marginBottom: '18px',
            fontWeight: 'bold',
            fontSize: '24px',
            ...neonSubtitleStyle
          }}>
            Iniciar Sesión
          </h2>
          <form onSubmit={handleLogin} style={{ width: '100%', maxWidth: '320px', margin: '0 auto' }}>
            <input 
              type="email" 
              placeholder="Email" 
              style={{ 
                width: '100%', 
                padding: '13px', 
                marginBottom: '14px', 
                borderRadius: '25px',
                border: `2px solid ${RETRO_ORANGE}`,
                background: 'rgba(255, 248, 220, 0.12)',
                color: '#FFF8DC',
                fontSize: '14px',
                backdropFilter: 'blur(5px)',
                outline: 'none'
              }}
              value={loginData.email}
              onChange={(e) => setLoginData({...loginData, email: e.target.value})}
              required
            />
            <input 
              type="password" 
              placeholder="Contraseña" 
              style={{ 
                width: '100%', 
                padding: '13px', 
                marginBottom: '18px', 
                borderRadius: '25px',
                border: `2px solid ${RETRO_ORANGE}`,
                background: 'rgba(255, 248, 220, 0.12)',
                color: '#FFF8DC',
                fontSize: '14px',
                backdropFilter: 'blur(5px)',
                outline: 'none'
              }}
              value={loginData.password}
              onChange={(e) => setLoginData({...loginData, password: e.target.value})}
              required
            />
            <button 
              type="submit" 
              style={{ 
                width: '100%',
                padding: '13px',
                fontSize: '15px',
                cursor: 'pointer',
                borderRadius: '50px',
                background: RETRO_DARK_ORANGE,
                color: '#FFF8DC',
                border: `3px solid ${RETRO_ORANGE}`,
                fontWeight: 'bold',
                backdropFilter: 'blur(5px)',
                boxShadow: `0 0 20px rgba(255, 107, 0, 0.5), 0 4px 15px rgba(0, 0, 0, 0.4)`,
                transition: 'all 0.3s ease'
              }}
            >
              Entrar
            </button>
          </form>
          <button 
            onClick={() => setIsRegistering(true)}
            style={{ 
              width: '100%', 
              maxWidth: '320px',
              padding: '11px', 
              marginTop: '14px', 
              cursor: 'pointer', 
              borderRadius: '25px',
              border: `2px solid ${RETRO_ORANGE}`, 
              background: 'rgba(255, 107, 0, 0.15)',
              color: '#FFF8DC',
              fontWeight: 'bold',
              backdropFilter: 'blur(5px)',
              fontSize: '13px'
            }}
          >
            ¿No tenés cuenta? Registrate
          </button>
        </div>
      </div>
    </div>
  )

  const renderRegistrationForm = () => {
    const inputStyle = { 
      padding: '10px', 
      fontSize: '14px', 
      width: '100%', 
      marginBottom: '10px', 
      borderRadius: '6px', 
      border: '1px solid #ddd',
      background: '#fff',
      color: '#333'
    }
    
    return (
      <div style={{ 
        maxWidth: '600px', 
        margin: '0 auto', 
        padding: '20px',
        background: 'rgba(255, 248, 220, 0.95)',
        borderRadius: '16px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
      }}>
        <button 
          onClick={() => setIsRegistering(false)} 
          style={{ 
            marginBottom: '20px', 
            padding: '10px 20px', 
            cursor: 'pointer', 
            borderRadius: '6px',
            border: '1px solid #ddd',
            background: '#fff',
            color: '#333'
          }}
        >
          ← Volver
        </button>
        <h2 style={{ color: '#333', marginBottom: '10px' }}>
          Registro - {userType === 'spectator' ? 'Espectador' : userType === 'producer' ? 'Productor/Gestor' : 'Espacio Cultural'}
        </h2>
        
        <form onSubmit={handleRegister}>
          <h3 style={{ color: '#555', marginTop: '20px', marginBottom: '15px' }}>Datos de acceso</h3>
          <input type="email" placeholder="Email *" style={inputStyle} value={registerData.email} onChange={(e) => setRegisterData({...registerData, email: e.target.value})} required />
          <input type="text" placeholder="Nombre de usuario *" style={inputStyle} value={registerData.username} onChange={(e) => setRegisterData({...registerData, username: e.target.value})} required />
          <input type="password" placeholder="Contraseña *" style={inputStyle} value={registerData.password} onChange={(e) => setRegisterData({...registerData, password: e.target.value})} required />
          <input type="password" placeholder="Confirmar contraseña *" style={inputStyle} value={registerData.confirmPassword} onChange={(e) => setRegisterData({...registerData, confirmPassword: e.target.value})} required />
          
          <h3 style={{ color: '#555', marginTop: '20px', marginBottom: '15px' }}>Información personal</h3>
          <input type="text" placeholder="Nombre completo *" style={inputStyle} value={registerData.name} onChange={(e) => setRegisterData({...registerData, name: e.target.value})} required />
          
          {userType === 'producer' && (
            <input type="text" placeholder="Nombre del proyecto" style={inputStyle} value={registerData.projectName} onChange={(e) => setRegisterData({...registerData, projectName: e.target.value})} />
          )}
          
          {userType === 'space' && (
            <>
              <input 
                type="text" 
                placeholder="Nombre del espacio *" 
                style={inputStyle} 
                value={registerData.spaceName} 
                onChange={(e) => setRegisterData({...registerData, spaceName: e.target.value})} 
                required
              />
              
              {/* Buscador de ubicación para espacios */}
              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>
                  📍 Ubicación del espacio en el mapa *:
                </label>
                <input
                  type="text"
                  placeholder="Buscar dirección exacta..."
                  style={inputStyle}
                  onChange={(e) => {
                    setRegisterData({...registerData, address: e.target.value})
                    searchLocation(e.target.value)
                  }}
                  value={registerData.address}
                  required
                />
                {showSuggestions && locationSuggestions.length > 0 && (
                  <div style={{
                    background: 'white',
                    border: '1px solid #ddd',
                    borderRadius: '6px',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    marginTop: '5px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                  }}>
                    {locationSuggestions.map((suggestion, index) => (
                      <div
                        key={index}
                        onClick={() => {
                          setRegisterData({
                            ...registerData,
                            address: suggestion.display_name,
                            venueLat: parseFloat(suggestion.lat),
                            venueLng: parseFloat(suggestion.lon)
                          })
                          setShowSuggestions(false)
                        }}
                        style={{
                          padding: '10px',
                          cursor: 'pointer',
                          borderBottom: '1px solid #eee',
                          transition: 'background 0.2s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#f5f5f5'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                      >
                        📍 {suggestion.display_name}
                      </div>
                    ))}
                  </div>
                )}
                {registerData.venueLat && registerData.venueLng && (
                  <p style={{ fontSize: '12px', color: '#10b981', marginTop: '5px', fontWeight: 'bold' }}>
                    ✅ Ubicación seleccionada: {registerData.venueLat.toFixed(4)}, {registerData.venueLng.toFixed(4)}
                  </p>
                )}
              </div>

              <input type="number" placeholder="Capacidad" style={inputStyle} value={registerData.capacity} onChange={(e) => setRegisterData({...registerData, capacity: e.target.value})} />
              
              {/* Sitio web y redes sociales del espacio */}
              <h3 style={{ color: '#555', marginTop: '20px', marginBottom: '15px' }}>🌐 Presencia digital del espacio</h3>
              
              <input 
                type="url" 
                placeholder="Instagram * (ej: https://instagram.com/miespacio)" 
                style={inputStyle} 
                value={registerData.venueInstagram || ''} 
                onChange={(e) => setRegisterData({...registerData, venueInstagram: e.target.value})} 
                required
              />
              
              <input 
                type="url" 
                placeholder="Sitio web (opcional: https://miespacio.com)" 
                style={inputStyle} 
                value={registerData.venueWebsite || ''} 
                onChange={(e) => setRegisterData({...registerData, venueWebsite: e.target.value})} 
              />
            </>
          )}
          
          {userType === 'spectator' && (
            <>
              <input type="number" placeholder="Edad" style={inputStyle} value={registerData.age} onChange={(e) => setRegisterData({...registerData, age: e.target.value})} />
              <select style={inputStyle} value={registerData.gender} onChange={(e) => setRegisterData({...registerData, gender: e.target.value})}>
                <option value="">Género (opcional)</option>
                <option value="Masculino">Masculino</option>
                <option value="Femenino">Femenino</option>
                <option value="Otro">Otro</option>
                <option value="Prefiero no decir">Prefiero no decir</option>
              </select>
              
              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', color: '#333' }}>
                  Tipos de eventos que te interesan:
                </label>
                {INTERESTS.map(interest => (
                  <label key={interest} style={{ display: 'inline-block', marginRight: '15px', marginBottom: '10px', color: '#333' }}>
                    <input 
                      type="checkbox"
                      checked={registerData.interests.includes(interest)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setRegisterData({...registerData, interests: [...registerData.interests, interest]})
                        } else {
                          setRegisterData({...registerData, interests: registerData.interests.filter(i => i !== interest)})
                        }
                      }}
                      style={{ marginRight: '5px' }}
                    />
                    {interest}
                  </label>
                ))}
              </div>

              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', color: '#333' }}>
                  Géneros musicales favoritos:
                </label>
                {GENRES.map(genre => (
                  <label key={genre} style={{ display: 'inline-block', marginRight: '15px', marginBottom: '10px', color: '#333' }}>
                    <input 
                      type="checkbox"
                      checked={registerData.interests.includes(genre)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setRegisterData({...registerData, interests: [...registerData.interests, genre]})
                        } else {
                          setRegisterData({...registerData, interests: registerData.interests.filter(i => i !== genre)})
                        }
                      }}
                      style={{ marginRight: '5px' }}
                    />
                    {genre}
                  </label>
                ))}
              </div>
            </>
          )}
          
          <button 
            type="submit" 
            style={{ 
              width: '100%', 
              padding: '12px', 
              cursor: 'pointer', 
              background: PRIMARY_COLOR, 
              color: 'white', 
              border: 'none', 
              borderRadius: '6px', 
              fontSize: '16px', 
              fontWeight: 'bold', 
              marginTop: '20px',
              boxShadow: '0 4px 15px rgba(16, 185, 129, 0.4)'
            }}
          >
            Registrarse
          </button>
        </form>
      </div>
    )
  }

  const renderMapView = () => {
    const buttonStyle = (isActive: boolean) => ({
      padding: '12px 24px',
      fontSize: '16px',
      cursor: 'pointer',
      border: `2px solid ${isActive ? '#FFD700' : RETRO_ORANGE}`,
      borderRadius: '30px',
      background: isActive ? RETRO_ORANGE : 'rgba(255, 255, 255, 0.95)',
      color: isActive ? '#FFF8DC' : '#333',
      fontWeight: 'bold' as const,
      transition: 'all 0.3s',
      boxShadow: isActive ? `0 0 20px rgba(255, 107, 0, 0.6), 0 4px 15px rgba(0,0,0,0.3)` : 'none',
      backdropFilter: isActive ? 'blur(5px)' : 'none',
      textShadow: isActive ? '0 0 10px rgba(255, 215, 0, 0.5)' : 'none'
    })

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <h1 style={{
            fontSize: '36px',
            marginBottom: 0,
            fontWeight: '900',
            fontFamily: 'Impact, "Arial Black", sans-serif',
            letterSpacing: '2px',
            textTransform: 'uppercase' as const,
            ...neonSubtitleStyle,
            textShadow: '0 0 15px rgba(255, 140, 0, 0.8), 0 0 25px rgba(255, 69, 0, 0.6)'
          }}>
            🌙 Eventos en Buenos Aires
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {isGuestMode && (
              <div style={{ 
                background: DARK_BG,
                padding: '8px 15px', 
                borderRadius: '30px',
                fontSize: '14px',
                fontWeight: 'bold',
                color: '#FFF8DC',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                border: `2px solid ${RETRO_ORANGE}`,
                backdropFilter: 'blur(5px)',
                boxShadow: `0 0 15px rgba(255, 107, 0, 0.4)`
              }}>
                👋 Modo invitado
                <button 
                  onClick={() => setIsRegistering(true)}
                  style={{
                    padding: '6px 12px',
                    background: RETRO_ORANGE,
                    color: '#FFF8DC',
                    border: `2px solid #FFD700`,
                    borderRadius: '20px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 'bold',
                    backdropFilter: 'blur(5px)'
                  }}
                >
                  Crear cuenta
                </button>
              </div>
            )}
            {isModerator && (
              <button 
                onClick={() => setShowAdminPanel(!showAdminPanel)} 
                style={{ 
                  padding: '8px 16px', 
                  cursor: 'pointer', 
                  borderRadius: '25px',
                  background: RETRO_ORANGE,
                  color: '#FFF8DC',
                  border: `2px solid #FFD700`,
                  fontWeight: 'bold',
                  backdropFilter: 'blur(5px)',
                  boxShadow: `0 0 15px rgba(255, 107, 0, 0.5)`
                }}
              >
                {showAdminPanel ? '🗺️ Ver Mapa' : '🔒 Panel Admin'}
              </button>
            )}
            {isLoggedIn && (
              <>
                <span style={{ marginRight: '5px', color: '#FFF8DC', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
                  Hola, {currentUser?.name}!
                </span>
                <button 
                  onClick={handleLogout} 
                  style={{ 
                    padding: '8px 16px', 
                    cursor: 'pointer', 
                    borderRadius: '25px',
                    background: '#8B4513',
                    color: '#FFF8DC',
                    border: '2px solid #D2691E',
                    fontWeight: 'bold',
                    backdropFilter: 'blur(5px)'
                  }}
                >
                  Cerrar sesión
                </button>
              </>
            )}
            {isGuestMode && (
              <button 
                onClick={() => {
                  setIsGuestMode(false)
                  setUserType(null)
                }}
                style={{ 
                  padding: '8px 16px', 
                  cursor: 'pointer', 
                  borderRadius: '25px', 
                  border: `2px solid ${RETRO_ORANGE}`,
                  background: 'rgba(255, 107, 0, 0.2)',
                  color: '#FFF8DC',
                  fontWeight: 'bold',
                  backdropFilter: 'blur(5px)'
                }}
              >
                ← Volver
              </button>
            )}
          </div>
        </div>

        {showAdminPanel ? (
          <AdminPanel onEventApproved={loadEvents} />
        ) : (
          <>
            {isGuestMode && (
              <div style={{ 
                display: 'flex',
                justifyContent: 'center',
                marginBottom: '30px',
                position: 'relative',
                zIndex: 1
              }}>
                <div style={{
                  ...wavyContainerLargeStyle,
                  transform: `translate(${mousePosition.x}px, ${mousePosition.y}px)`,
                  transition: 'transform 0.3s ease-out'
                }}>
                  <div style={{ textAlign: 'center', width: '100%', padding: '0 15px' }}>
                    <h3 style={{ 
                      marginBottom: '15px', 
                      fontSize: '20px', 
                      fontWeight: 'bold', 
                      ...neonSubtitleStyle 
                    }}>
                      ✨ ¿Te gusta lo que ves?
                    </h3>
                    <p style={{ 
                      marginBottom: '15px', 
                      fontSize: '14px', 
                      lineHeight: '1.6', 
                      color: 'rgba(255, 248, 220, 0.9)' 
                    }}>
                      Creá una cuenta gratis para:
                    </p>
                    <ul style={{ 
                      marginBottom: '18px', 
                      fontSize: '13px', 
                      lineHeight: '1.7', 
                      color: 'rgba(255, 248, 220, 0.9)',
                      textAlign: 'left',
                      listStyle: 'none',
                      padding: 0,
                      maxWidth: '90%',
                      margin: '0 auto 18px'
                    }}>
                      <li>🎯 Recibir sugerencias personalizadas</li>
                      <li>🔔 Obtener notificaciones de eventos</li>
                      <li>📅 Guardar tus eventos favoritos</li>
                      <li>🎤 Cargar eventos si sos productor</li>
                    </ul>
                    <button 
                      onClick={() => setIsRegistering(true)}
                      style={{
                        ...wavyButtonStyle(false),
                        padding: '12px 28px',
                        fontSize: '14px'
                      }}
                      onMouseEnter={(e) => {
                        Object.assign(e.currentTarget.style, {
                          ...wavyButtonStyle(true),
                          padding: '12px 28px',
                          fontSize: '14px'
                        })
                      }}
                      onMouseLeave={(e) => {
                        Object.assign(e.currentTarget.style, {
                          ...wavyButtonStyle(false),
                          padding: '12px 28px',
                          fontSize: '14px'
                        })
                      }}
                    >
                      🚀 Crear cuenta ahora
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div style={{ 
              background: 'rgba(255, 248, 220, 0.97)', 
              padding: '25px', 
              borderRadius: '30px', 
              marginBottom: '20px',
              boxShadow: `0 4px 20px rgba(0,0,0,0.3), 0 0 30px rgba(255, 107, 0, 0.2)`,
              border: `3px solid ${RETRO_ORANGE}`,
              position: 'relative',
              zIndex: 10
            }}>
              <h3 style={{ marginBottom: '15px', color: '#4A2C18', fontSize: '20px' }}>📅 ¿Cuándo?</h3>
              <div style={{ display: 'flex', gap: '15px', marginBottom: '25px', flexWrap: 'wrap' }}>
                <button onClick={() => setFilters({...filters, dateFilter: 'today'})} style={buttonStyle(filters.dateFilter === 'today')}>🌟 Hoy</button>
                <button onClick={() => setFilters({...filters, dateFilter: 'week'})} style={buttonStyle(filters.dateFilter === 'week')}>📅 Esta semana</button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#4A2C18' }}>🎪 Tipo de evento</label>
                  <select 
                    style={{ 
                      padding: '12px', 
                      width: '100%', 
                      borderRadius: '25px',
                      border: `2px solid ${RETRO_ORANGE}`,
                      background: '#fff',
                      color: '#4A2C18',
                      fontSize: '15px'
                    }} 
                    value={filters.category} 
                    onChange={(e) => setFilters({...filters, category: e.target.value})}
                  >
                    <option value="">Todos</option>
                    {CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#4A2C18' }}>🎵 Género</label>
                  <select 
                    style={{ 
                      padding: '12px', 
                      width: '100%', 
                      borderRadius: '25px',
                      border: `2px solid ${RETRO_ORANGE}`,
                      background: '#fff',
                      color: '#4A2C18',
                      fontSize: '15px'
                    }} 
                    value={filters.genre} 
                    onChange={(e) => setFilters({...filters, genre: e.target.value})}
                  >
                    <option value="">Todos</option>
                    {GENRES.map(genre => (
                      <option key={genre} value={genre}>{genre}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#4A2C18' }}>💰 Entrada</label>
                  <select 
                    style={{ 
                      padding: '12px', 
                      width: '100%', 
                      borderRadius: '25px',
                      border: `2px solid ${RETRO_ORANGE}`,
                      background: '#fff',
                      color: '#4A2C18',
                      fontSize: '15px'
                    }} 
                    value={filters.priceRange} 
                    onChange={(e) => setFilters({...filters, priceRange: e.target.value})}
                  >
                    <option value="all">Todos</option>
                    <option value="free">🎁 Gratis</option>
                    <option value="gorra">🎩 A la gorra</option>
                    <option value="under10k">💵 Menos de $10.000</option>
                    <option value="10k-25k">💳 Entre $10.000 y $25.000</option>
                    <option value="over25k">💎 Más de $25.000</option>
                  </select>
                </div>
              </div>
              
              <button 
                onClick={() => setFilters(INITIAL_FILTERS)} 
                style={{ 
                  marginTop: '15px', 
                  padding: '10px 20px', 
                  cursor: 'pointer', 
                  borderRadius: '25px',
                  border: `2px solid ${PRIMARY_COLOR}`,
                  background: 'transparent',
                  color: PRIMARY_COLOR,
                  fontWeight: 'bold'
                }}
              >
                ✨ Limpiar filtros
              </button>

              {/* Botón para ver mis eventos (solo usuarios comunes) */}
              {currentUser && !isModerator && (
                <>
                  <button 
                    onClick={() => setShowMyEvents(true)}
                    style={{ 
                      marginTop: '15px',
                      padding: '12px 24px', 
                      cursor: 'pointer', 
                      borderRadius: '25px',
                      border: `2px solid ${PRIMARY_COLOR}`,
                      background: PRIMARY_COLOR,
                      color: 'white',
                      fontWeight: 'bold',
                      fontSize: '14px',
                      width: '100%'
                    }}
                  >
                    🎫 Mis Eventos
                  </button>
                  
                  <button 
                    onClick={() => setShowUserMessages(true)}
                    style={{ 
                      marginTop: '10px',
                      padding: '12px 24px', 
                      cursor: 'pointer', 
                      borderRadius: '25px',
                      border: `2px solid #2196F3`,
                      background: '#2196F3',
                      color: 'white',
                      fontWeight: 'bold',
                      fontSize: '14px',
                      width: '100%'
                    }}
                  >
                    📬 Buzón de Entrada
                  </button>

                  {userType === 'spectator' && (
                    <button 
                      onClick={() => setShowUserNotifications(true)}
                      style={{ 
                        marginTop: '10px',
                        padding: '12px 24px', 
                        cursor: 'pointer', 
                        borderRadius: '25px',
                        border: `2px solid #FF9800`,
                        background: '#FF9800',
                        color: 'white',
                        fontWeight: 'bold',
                        fontSize: '14px',
                        width: '100%'
                      }}
                    >
                      🔔 Notificaciones
                    </button>
                  )}
                </>
              )}
            </div>

            <div style={{ textAlign: 'center', marginBottom: '20px', fontSize: '18px', fontWeight: 'bold', ...neonSubtitleStyle }}>
              {filteredEvents.length === 0 ? (
                <p>😔 No hay eventos con estos filtros. ¡Probá con otros!</p>
              ) : (
                <p>🎉 Encontramos {filteredEvents.length} evento{filteredEvents.length !== 1 ? 's' : ''} para vos</p>
              )}
            </div>

            <div style={{ 
              height: '500px', 
              borderRadius: '30px', 
              overflow: 'hidden', 
              marginBottom: '20px', 
              boxShadow: `0 0 40px rgba(255, 107, 0, 0.4), 0 8px 30px rgba(0,0,0,0.4)`,
              border: `3px solid ${RETRO_ORANGE}`
            }}>
              <MapContainer center={[-34.6037, -58.3816]} zoom={12} style={{ height: '100%', width: '100%' }}>
                <TileLayer 
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; OpenStreetMap contributors'
                />
                {filteredEvents.map(event => (
                  <Marker key={event.id} position={[event.lat, event.lng]}>
                    <Popup maxHeight={400}>
                      <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '5px' }}>
                        <h3 style={{ margin: '0 0 12px 0', color: '#333', fontSize: '18px', fontWeight: 'bold' }}>
                          {event.title}
                        </h3>
                        
                        <p style={{ margin: '0 0 10px 0', color: '#666', fontSize: '14px', lineHeight: '1.5' }}>
                          {event.description}
                        </p>
                        
                        <div style={{ 
                          background: '#f5f5f5', 
                          padding: '12px', 
                          borderRadius: '8px', 
                          marginBottom: '12px' 
                        }}>
                          <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}>
                            <strong>📅 Fecha:</strong> {event.date}
                          </p>
                          <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}>
                            <strong>🕐 Hora:</strong> {event.time}hs
                          </p>
                          <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}>
                            <strong>📍 Lugar:</strong> {event.location}
                          </p>
                          <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}>
                            <strong>🎭 Categoría:</strong> {event.category}
                          </p>
                          {event.genres && event.genres.length > 0 && (
                            <p style={{ margin: '0 0 6px 0', fontSize: '14px' }}>
                              <strong>🎵 Géneros:</strong> {event.genres.join(', ')}
                            </p>
                          )}
                          <p style={{ margin: '0', fontSize: '14px' }}>
                            <strong>💰 Entrada:</strong> {event.is_free ? 'Gratis' : event.price === 0 ? 'A la gorra' : `$${event.price}`}
                          </p>
                        </div>

                        {/* URL de entrada */}
                        {event.ticket_url && (
                          <a 
                            href={event.ticket_url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            style={{
                              display: 'block',
                              marginBottom: '10px',
                              padding: '10px 16px',
                              background: '#4CAF50',
                              color: 'white',
                              textDecoration: 'none',
                              borderRadius: '8px',
                              textAlign: 'center',
                              fontWeight: 'bold',
                              fontSize: '14px'
                            }}
                          >
                            🎟️ Comprar Entrada
                          </a>
                        )}

                        {/* URLs de Spotify */}
                        {event.spotify_urls?.length && event.spotify_urls.length > 0 && (
                          <div style={{ marginBottom: '12px' }}>
                            <p style={{ margin: '0 0 8px 0', fontWeight: 'bold', fontSize: '14px', color: '#333' }}>
                              🎧 Escuchá la música:
                            </p>
                            {event.spotify_urls.map((url, index) => (
                              <a 
                                key={index}
                                href={url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                style={{
                                  display: 'block',
                                  marginBottom: '6px',
                                  padding: '8px 12px',
                                  background: '#1DB954',
                                  color: 'white',
                                  textDecoration: 'none',
                                  borderRadius: '6px',
                                  fontSize: '13px',
                                  fontWeight: 'bold',
                                  textAlign: 'center'
                                }}
                              >
                                🎧 Escuchar {(event.spotify_urls?.length ?? 0) > 1 ? `(${index + 1})` : ''}
                              </a>
                            ))}
                          </div>
                        )}

                        {/* URLs de Instagram */}
                        {event.instagram_urls?.length && event.instagram_urls.length > 0 && (
                          <div style={{ marginBottom: '12px' }}>
                            <p style={{ margin: '0 0 8px 0', fontWeight: 'bold', fontSize: '14px', color: '#333' }}>
                              📸 Seguí en Instagram:
                            </p>
                            {event.instagram_urls.map((url, index) => (
                              <a 
                                key={index}
                                href={url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                style={{
                                  display: 'block',
                                  marginBottom: '6px',
                                  padding: '8px 12px',
                                  background: '#E1306C',
                                  color: 'white',
                                  textDecoration: 'none',
                                  borderRadius: '6px',
                                  fontSize: '13px',
                                  fontWeight: 'bold',
                                  textAlign: 'center'
                                }}
                              >
                                👤 Ver perfil {(event.instagram_urls?.length ?? 0) > 1 ? `(${index + 1})` : ''}
                              </a>
                            ))}
                          </div>
                        )}

                        {/* Mostrar info del espacio si fue creado por uno */}
                        {event.created_by && (
                          <VenueInfo createdBy={event.created_by} />
                        )}

                        {/* Mostrar quién subió el evento AL FINAL */}
                        <div style={{ 
                          marginTop: '15px', 
                          paddingTop: '12px', 
                          borderTop: '1px solid #e0e0e0' 
                        }}>
                          <EventCreator createdBy={event.created_by} />
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            {isLoggedIn && (userType === 'producer' || userType === 'space') && (
              <button 
                onClick={() => setShowEventForm(true)} 
                style={wavyButtonStyle(false)}
                onMouseEnter={(e) => {
                  Object.assign(e.currentTarget.style, wavyButtonStyle(true))
                }}
                onMouseLeave={(e) => {
                  Object.assign(e.currentTarget.style, wavyButtonStyle(false))
                }}
              >
                ➕ Cargar nuevo evento
              </button>
            )}
          </>
        )}
      </div>
    )
  }

  const renderEventForm = () => {
    const inputStyle = { 
      padding: '12px', 
      fontSize: '16px', 
      width: '100%', 
      marginBottom: '15px',
      borderRadius: '8px',
      border: '1px solid #ddd',
      fontFamily: 'inherit',
      background: '#fff',
      color: '#333'
    }
    const labelStyle = { 
      display: 'block', 
      marginBottom: '8px', 
      fontWeight: 'bold',
      fontSize: '16px',
      color: '#333'
    }

    return (
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <button 
          onClick={() => setShowEventForm(false)} 
          style={{ 
            marginBottom: '20px', 
            padding: '10px 20px',
            borderRadius: '6px',
            border: '1px solid #ddd',
            background: 'rgba(255, 255, 255, 0.9)',
            cursor: 'pointer',
            color: '#333'
          }}
        >
          ← Volver al mapa
        </button>
        
        <div style={{ 
          background: 'rgba(255, 255, 255, 0.95)', 
          padding: '30px', 
          borderRadius: '12px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
        }}>
          <h2 style={{ marginBottom: '10px', color: '#333' }}>✨ Cargar Nuevo Evento</h2>
          <p style={{ color: '#666', marginBottom: '30px' }}>
            Completá los datos de tu evento. Los campos marcados con * son obligatorios.
          </p>
          
          <form onSubmit={handleCreateEvent}>
            <div style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
              <h3 style={{ marginBottom: '20px', color: '#555', fontSize: '18px' }}>📝 Información Básica</h3>
              
              <div>
                <label style={labelStyle}>Nombre del Evento *</label>
                <input 
                  type="text" 
                  style={inputStyle}
                  value={eventFormData.title}
                  onChange={(e) => setEventFormData({...eventFormData, title: e.target.value})}
                  placeholder="Ej: Noche de Rock Indie"
                  required
                />
              </div>

              <div>
                <label style={labelStyle}>Descripción *</label>
                <textarea 
                  style={{...inputStyle, minHeight: '120px', resize: 'vertical'}}
                  value={eventFormData.description}
                  onChange={(e) => setEventFormData({...eventFormData, description: e.target.value})}
                  placeholder="Contanos de qué se trata el evento..."
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={labelStyle}>Tipo de Evento *</label>
                  <select style={inputStyle} value={eventFormData.category} onChange={(e) => setEventFormData({...eventFormData, category: e.target.value})}>
                    {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Género *</label>
                  <select style={inputStyle} value={eventFormData.genre} onChange={(e) => setEventFormData({...eventFormData, genre: e.target.value})} required>
                    <option value="">Seleccionar género</option>
                    {GENRES.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              </div>

              {/* Géneros múltiples */}
              <div>
                <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', color: '#333' }}>
                  Géneros musicales (selecciona todos los que apliquen):
                </label>
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', 
                  gap: '10px',
                  padding: '15px',
                  background: '#f5f5f5',
                  borderRadius: '8px'
                }}>
                  {GENRES.map(genre => (
                    <label 
                      key={genre}
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '8px',
                        cursor: 'pointer',
                        padding: '10px',
                        background: (eventFormData.genres || []).includes(genre) ? '#4CAF50' : 'white',
                        color: (eventFormData.genres || []).includes(genre) ? 'white' : '#333',
                        borderRadius: '6px',
                        transition: 'all 0.3s',
                        fontSize: '14px',
                        fontWeight: (eventFormData.genres || []).includes(genre) ? 'bold' : 'normal'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={(eventFormData.genres || []).includes(genre)}
                        onChange={(e) => {
                          const currentGenres = eventFormData.genres || []
                          const newGenres = e.target.checked
                            ? [...currentGenres, genre]
                            : currentGenres.filter(g => g !== genre)
                          setEventFormData({ ...eventFormData, genres: newGenres, genre: newGenres[0] || '' })
                        }}
                        style={{ cursor: 'pointer' }}
                      />
                      {genre}
                    </label>
                  ))}
                </div>
              </div>

              {/* URL de entrada */}
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>
                  🎟️ Link para comprar entrada (opcional):
                </label>
                <input
                  type="url"
                  style={inputStyle}
                  value={eventFormData.ticket_url || ''}
                  onChange={(e) => setEventFormData({ ...eventFormData, ticket_url: e.target.value })}
                  placeholder="https://passline.com/mi-evento"
                />
              </div>

              {/* URLs de Spotify */}
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>
                  🎵 Links de Spotify (bandas/artistas):
                </label>
                {(eventFormData.spotify_urls || []).map((url, index) => (
                  <div key={index} style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                    <input
                      type="url"
                      style={{ ...inputStyle, flex: 1 }}
                      value={url}
                      onChange={(e) => {
                        const newUrls = [...(eventFormData.spotify_urls || [])]
                        newUrls[index] = e.target.value
                        setEventFormData({ ...eventFormData, spotify_urls: newUrls })
                      }}
                      placeholder="https://open.spotify.com/..."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const newUrls = (eventFormData.spotify_urls || []).filter((_, i) => i !== index)
                        setEventFormData({ ...eventFormData, spotify_urls: newUrls })
                      }}
                      style={{
                        padding: '10px 15px',
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEventFormData({ 
                      ...eventFormData, 
                      spotify_urls: [...(eventFormData.spotify_urls || []), ''] 
                    })
                  }}
                  style={{
                    padding: '10px 20px',
                    background: '#1DB954',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  + Agregar Spotify
                </button>
              </div>

              {/* URLs de Instagram */}
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>
                  📸 Links de Instagram (evento/artistas):
                </label>
                {(eventFormData.instagram_urls || []).map((url, index) => (
                  <div key={index} style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                    <input
                      type="url"
                      style={{ ...inputStyle, flex: 1 }}
                      value={url}
                      onChange={(e) => {
                        const newUrls = [...(eventFormData.instagram_urls || [])]
                        newUrls[index] = e.target.value
                        setEventFormData({ ...eventFormData, instagram_urls: newUrls })
                      }}
                      placeholder="https://instagram.com/..."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const newUrls = (eventFormData.instagram_urls || []).filter((_, i) => i !== index)
                        setEventFormData({ ...eventFormData, instagram_urls: newUrls })
                      }}
                      style={{
                        padding: '10px 15px',
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold'
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setEventFormData({ 
                      ...eventFormData, 
                      instagram_urls: [...(eventFormData.instagram_urls || []), ''] 
                    })
                  }}
                  style={{
                    padding: '10px 20px',
                    background: '#E1306C',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 'bold'
                  }}
                >
                  + Agregar Instagram
                </button>
              </div>
            </div>

            <div style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
              <h3 style={{ marginBottom: '20px', color: '#555', fontSize: '18px' }}>⏰ Fecha y Hora</h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={labelStyle}>Fecha *</label>
                  <input 
                    type="date" 
                    style={inputStyle}
                    value={eventFormData.date}
                    onChange={(e) => setEventFormData({...eventFormData, date: e.target.value})}
                    min={new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>

                <div>
                  <label style={labelStyle}>Hora *</label>
                  <input 
                    type="time" 
                    style={inputStyle}
                    value={eventFormData.time}
                    onChange={(e) => setEventFormData({...eventFormData, time: e.target.value})}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Solo mostrar ubicación si NO es espacio cultural */}
            {userType !== 'space' ? (
              <div style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
                <h3 style={{ marginBottom: '20px', color: '#555', fontSize: '18px' }}>📍 Ubicación</h3>
                
                <div>
                  <label style={labelStyle}>Buscar ubicación *</label>
                  <input
                    type="text"
                    style={inputStyle}
                    placeholder="Escribí la dirección del evento..."
                    onChange={(e) => {
                      searchLocation(e.target.value)
                    }}
                  />
                  
                  {isSearching && (
                    <p style={{ color: '#666', fontSize: '14px', marginTop: '-10px', marginBottom: '10px' }}>
                      🔍 Buscando...
                    </p>
                  )}

                  {showSuggestions && locationSuggestions.length > 0 && (
                    <div style={{
                      background: 'white',
                      border: '1px solid #ddd',
                      borderRadius: '6px',
                      maxHeight: '200px',
                      overflowY: 'auto',
                      marginBottom: '15px',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                    }}>
                      {locationSuggestions.map((suggestion, index) => (
                        <div
                          key={index}
                          onClick={() => selectLocation(suggestion)}
                          style={{
                            padding: '12px',
                            cursor: 'pointer',
                            borderBottom: index < locationSuggestions.length - 1 ? '1px solid #eee' : 'none',
                            transition: 'background 0.2s'
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.background = '#f5f5f5'}
                          onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                        >
                          📍 {suggestion.display_name}
                        </div>
                      ))}
                    </div>
                  )}

                  <input 
                    type="text" 
                    style={inputStyle}
                    value={eventFormData.location}
                    onChange={(e) => setEventFormData({...eventFormData, location: e.target.value})}
                    placeholder="Dirección seleccionada"
                    required
                    readOnly
                  />
                  
                  {eventFormData.lat && eventFormData.lng && (
                    <p style={{ fontSize: '14px', color: '#10b981', marginTop: '-10px', fontWeight: 'bold' }}>
                      ✅ Ubicación confirmada: {eventFormData.lat.toFixed(4)}, {eventFormData.lng.toFixed(4)}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              /* Mostrar mensaje para espacios culturales */
              <div style={{ 
                background: '#e3f2fd', 
                padding: '20px', 
                borderRadius: '8px', 
                marginBottom: '20px',
                border: '2px solid #2196F3'
              }}>
                <h3 style={{ marginBottom: '10px', color: '#1565C0', fontSize: '18px' }}>
                  📍 Ubicación del Evento
                </h3>
                <p style={{ margin: 0, color: '#1565C0', fontSize: '16px', lineHeight: '1.6' }}>
                  ✅ Tu evento se ubicará automáticamente en: <br />
                  <strong>{currentUser?.address}</strong>
                </p>
                <p style={{ margin: '10px 0 0 0', color: '#1565C0', fontSize: '14px', fontStyle: 'italic' }}>
                  Esta es la ubicación que registraste para tu espacio cultural.
                </p>
              </div>
            )}

            <div style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px' }}>
              <h3 style={{ marginBottom: '20px', color: '#555', fontSize: '18px' }}>💰 Precio</h3>
              
              <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: '16px', color: '#333' }}>
                  <input 
                    type="checkbox"
                    checked={eventFormData.isFree}
                    onChange={(e) => setEventFormData({...eventFormData, isFree: e.target.checked, price: e.target.checked ? 0 : eventFormData.price})}
                    style={{ marginRight: '10px', width: '20px', height: '20px', cursor: 'pointer' }}
                  />
                  🎁 Evento gratuito
                </label>
              </div>

              {!eventFormData.isFree && (
                <div>
                  <label style={labelStyle}>Precio de entrada *</label>
                  <input 
                    type="number" 
                    style={inputStyle}
                    value={eventFormData.price}
                    onChange={(e) => setEventFormData({...eventFormData, price: Number(e.target.value)})}
                    placeholder="0 = A la gorra"
                    min="0"
                    required
                  />
                  <p style={{ fontSize: '14px', color: '#666', marginTop: '-10px' }}>
                    💡 Ingresá 0 si es "a la gorra"
                  </p>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '15px' }}>
              <button 
                type="button"
                onClick={() => setShowEventForm(false)}
                style={{ 
                  flex: 1,
                  padding: '15px', 
                  fontSize: '16px', 
                  cursor: 'pointer', 
                  borderRadius: '8px',
                  border: '2px solid #ddd',
                  background: 'white',
                  color: '#333',
                  fontWeight: 'bold'
                }}
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                style={{ 
                  flex: 2,
                  padding: '15px', 
                  fontSize: '18px', 
                  cursor: 'pointer', 
                  borderRadius: '8px',
                  background: PRIMARY_COLOR,
                  color: 'white',
                  border: 'none',
                  fontWeight: 'bold',
                  boxShadow: '0 4px 15px rgba(16, 185, 129, 0.4)'
                }}
              >
                ✅ Publicar Evento
              </button>
            </div>

            <p style={{ 
              textAlign: 'center', 
              marginTop: '20px', 
              fontSize: '14px', 
              color: '#666',
              background: '#fff3cd',
              padding: '12px',
              borderRadius: '6px'
            }}>
              ℹ️ Tu evento será revisado por moderadores antes de ser publicado
            </p>
          </form>
        </div>
      </div>
    )
  }

  // ==================== MAIN RENDER ====================
  return (
    <div style={containerBackgroundStyle}>
      <div style={overlayStyle}></div>
      <div style={contentStyle}>
        {!isLoggedIn && !userType && !isGuestMode && renderWelcome()}
        {!isLoggedIn && userType && !isRegistering && !isGuestMode && renderLoginForm()}
        {!isLoggedIn && userType && isRegistering && renderRegistrationForm()}
        {(isLoggedIn || isGuestMode) && !showEventForm && renderMapView()}
        {isLoggedIn && showEventForm && renderEventForm()}

        {/* Componente de mensajes para usuarios logueados */}
        {currentUser && !isModerator && showUserMessages && (
          <UserMessages 
            userId={currentUser.id} 
            onClose={() => setShowUserMessages(false)}
          />
        )}

        {/* Modal de mis eventos */}
        {showMyEvents && currentUser && (
          <MyEvents 
            userId={currentUser.id} 
            onClose={() => setShowMyEvents(false)} 
          />
        )}

        {/* Notificaciones para administradores */}
        {isModerator && <AdminNotifications />}

        {/* Componente de notificaciones para espectadores */}
        {currentUser && userType === 'spectator' && showUserNotifications && (
          <UserNotifications 
            userId={currentUser.id} 
            onClose={() => setShowUserNotifications(false)}
          />
        )}
      </div>
    </div>
  )
}

export default App
