import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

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
  created_by: string
  ticket_url?: string
  spotify_urls?: string[]
  instagram_urls?: string[]
  is_approved?: boolean
}

type EventCreatorInfo = {
  id: string
  username: string
  email: string
  user_type: string
  name: string
  space_name?: string
  project_name?: string
  address?: string
  capacity?: number
  social_media?: string
  venue_website?: string
  venue_instagram?: string
}

type DeletionRequest = {
  id: number
  event_id: number
  user_id: string
  reason: string
  status: string
  created_at: string
  event?: Event
  user?: {
    username: string
    email: string
  }
}

const GENRES = [
  'Rock', 'Indie', 'Urbano', 'Cachengue', 'Milonga',
  'Latino/Salsa', 'Funk/Soul/R&B', 'Folclore', 'Brasil',
  'Pop', 'Electrónica/Techno/House'
]

const CATEGORIES = [
  'Música en vivo', 'DJs', 'Bailar', 'Teatro', 'Festivales'
]

type AdminPanelProps = {
  onEventApproved: () => void
}

export function AdminPanel({ onEventApproved }: AdminPanelProps) {
  const [pendingEvents, setPendingEvents] = useState<Event[]>([])
  const [approvedEvents, setApprovedEvents] = useState<Event[]>([])
  const [deletionRequests, setDeletionRequests] = useState<DeletionRequest[]>([])
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'deletions'>('pending')
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [editForm, setEditForm] = useState<Partial<Event>>({})
  const [rejectingEvent, setRejectingEvent] = useState<Event | null>(null)
  const [rejectionMessage, setRejectionMessage] = useState('')
  const [requestingChanges, setRequestingChanges] = useState<Event | null>(null)
  const [changesMessage, setChangesMessage] = useState('')
  const [messagingUser, setMessagingUser] = useState<Event | null>(null)
  const [directMessage, setDirectMessage] = useState('')
  const [currentAdminId, setCurrentAdminId] = useState<string>('')
  const [creatorInfo, setCreatorInfo] = useState<{ [key: number]: EventCreatorInfo }>({})
  const [expandedCreatorInfo, setExpandedCreatorInfo] = useState<{ [key: number]: boolean }>({})

  useEffect(() => {
    console.log('🔒 AdminPanel montado')
    
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      console.log('👤 Usuario actual:', user?.id)
      
      if (user) {
        setCurrentAdminId(user.id)
        const { data: userData } = await supabase
          .from('users')
          .select('is_moderator, username')
          .eq('id', user.id)
          .single()
        
        console.log('👤 Datos del usuario:', userData)
      }
    }
    
    checkAuth()
    loadPendingEvents()
    loadApprovedEvents()
    loadDeletionRequests()
  }, [])

  const loadPendingEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('is_approved', false)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error cargando eventos:', error)
    } else {
      setPendingEvents(data || [])
      // Cargar info de cada creador inmediatamente
      if (data) {
        for (const event of data) {
          await loadCreatorInfo(event.id, event.created_by)
        }
      }
    }
  }

  const loadApprovedEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('is_approved', true)
      .order('date', { ascending: true })

    if (error) {
      console.error('Error cargando eventos aprobados:', error)
    } else {
      setApprovedEvents(data || [])
    }
  }

  const loadDeletionRequests = async () => {
    console.log('🔍 === INICIO CARGA DE SOLICITUDES DE BAJA ===')
    
    try {
      // Cargar solicitudes sin joins primero
      const { data: requests, error: requestsError } = await supabase
        .from('event_deletion_requests')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })

      console.log('📊 Solicitudes sin joins:', { requests, requestsError })

      if (requestsError) throw requestsError

      // Ahora cargar los eventos y usuarios manualmente
      const enrichedRequests = await Promise.all(
        (requests || []).map(async (request) => {
          // Cargar evento
          const { data: event } = await supabase
            .from('events')
            .select('*')
            .eq('id', request.event_id)
            .single()

          // Cargar usuario
          const { data: user } = await supabase
            .from('users')
            .select('username, email')
            .eq('id', request.user_id)
            .single()

          return {
            ...request,
            event,
            user
          }
        })
      )

      console.log('✅ Solicitudes enriquecidas:', enrichedRequests)
      setDeletionRequests(enrichedRequests)

    } catch (error: any) {
      console.error('❌ Error:', error)
      alert('Error cargando solicitudes: ' + error.message)
    }
    
    console.log('🔍 === FIN CARGA DE SOLICITUDES DE BAJA ===')
  }

  const loadCreatorInfo = async (eventId: number, createdBy: string) => {
    console.log('🔍 Cargando info del creador:', { eventId, createdBy })
    
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', createdBy)
        .single()

      console.log('📊 Resultado de la query:', { data, error })

      if (error) {
        console.error('❌ Error cargando creador:', error)
        // Intentar con auth.users si falla
        const { data: { user } } = await supabase.auth.admin.getUserById(createdBy)
        console.log('🔐 Intentando con auth.users:', user)
      }

      if (data) {
        setCreatorInfo(prev => {
          const updated = { ...prev, [eventId]: data }
          console.log('✅ CreatorInfo actualizado:', updated)
          return updated
        })
      }
    } catch (err) {
      console.error('💥 Error inesperado:', err)
    }
  }

  const handleApprove = async (eventId: number) => {
    const { error } = await supabase
      .from('events')
      .update({ 
        is_approved: true,
        is_resubmitted: false  // Limpiar flag de reeditado
      })
      .eq('id', eventId)

    if (error) {
      alert('Error al aprobar evento: ' + error.message)
    } else {
      alert('✅ Evento aprobado!')
      loadPendingEvents()
      loadApprovedEvents()
      onEventApproved()
    }
  }

  const handleRejectWithMessage = async () => {
    if (!rejectingEvent || !rejectionMessage.trim()) {
      alert('Por favor escribe un mensaje explicando el rechazo')
      return
    }

    try {
      // Enviar mensaje al usuario
      const { error: messageError } = await supabase
        .from('admin_messages')
        .insert([{
          event_id: rejectingEvent.id,
          user_id: rejectingEvent.created_by,
          message: rejectionMessage,
          message_type: 'rejection'
        }])

      if (messageError) throw messageError

      // Eliminar el evento
      const { error: deleteError } = await supabase
        .from('events')
        .delete()
        .eq('id', rejectingEvent.id)

      if (deleteError) throw deleteError

      alert('❌ Evento rechazado y notificación enviada al usuario')
      setRejectingEvent(null)
      setRejectionMessage('')
      loadPendingEvents()
    } catch (error: any) {
      alert('Error: ' + error.message)
    }
  }

  const handleRequestChanges = async () => {
    if (!requestingChanges || !changesMessage.trim()) {
      alert('Por favor escribe qué cambios necesitas')
      return
    }

    try {
      const { error } = await supabase
        .from('admin_messages')
        .insert([{
          event_id: requestingChanges.id,
          user_id: requestingChanges.created_by,
          message: changesMessage,
          message_type: 'warning'
        }])

      if (error) throw error

      alert('✅ Mensaje enviado al usuario. El evento permanece pendiente.')
      setRequestingChanges(null)
      setChangesMessage('')
    } catch (error: any) {
      alert('Error enviando mensaje: ' + error.message)
    }
  }

  const handleSendDirectMessage = async () => {
    if (!messagingUser || !directMessage.trim()) {
      alert('Por favor escribe un mensaje')
      return
    }

    try {
      const { error } = await supabase
        .from('admin_messages')
        .insert([{
          event_id: messagingUser.id,
          user_id: messagingUser.created_by,
          message: directMessage,
          message_type: 'info'
        }])

      if (error) throw error

      alert('✅ Mensaje enviado al usuario')
      setMessagingUser(null)
      setDirectMessage('')
    } catch (error: any) {
      alert('Error enviando mensaje: ' + error.message)
    }
  }

  const handleDelete = async (eventId: number) => {
    if (!confirm('¿Estás seguro de eliminar este evento?')) {
      return
    }

    const { error } = await supabase
      .from('events')
      .delete()
      .eq('id', eventId)

    if (error) {
      alert('Error eliminando evento: ' + error.message)
    } else {
      alert('🗑️ Evento eliminado')
      loadApprovedEvents()
      onEventApproved()
    }
  }

  const handleDeletionRequest = async (requestId: number, eventId: number, approve: boolean) => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      // Actualizar estado de la solicitud
      const { error: updateError } = await supabase
        .from('event_deletion_requests')
        .update({
          status: approve ? 'approved' : 'rejected',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id
        })
        .eq('id', requestId)

      if (updateError) throw updateError

      // Marcar la notificación como leída
      const { error: notifError } = await supabase
        .from('admin_notifications')
        .update({ is_read: true })
        .eq('event_deletion_request_id', requestId)

      if (notifError) console.error('Error marcando notificación:', notifError)

      if (approve) {
        // Eliminar el evento
        const { error: deleteError } = await supabase
          .from('events')
          .delete()
          .eq('id', eventId)

        if (deleteError) throw deleteError

        alert('✅ Solicitud aprobada y evento eliminado')
      } else {
        alert('❌ Solicitud rechazada')
      }

      loadDeletionRequests()
      loadApprovedEvents()
      onEventApproved()
    } catch (error: any) {
      alert('Error: ' + error.message)
    }
  }

  const startEditing = (event: Event) => {
    setEditingEvent(event)
    setEditForm({
      title: event.title,
      description: event.description,
      date: event.date,
      time: event.time,
      location: event.location,
      lat: event.lat,
      lng: event.lng,
      price: event.price,
      genre: event.genre,
      category: event.category,
      is_free: event.is_free
    })
  }

  const cancelEditing = () => {
    setEditingEvent(null)
    setEditForm({})
  }

  const handleSaveEdit = async () => {
    if (!editingEvent) return

    const { error } = await supabase
      .from('events')
      .update(editForm)
      .eq('id', editingEvent.id)

    if (error) {
      alert('Error actualizando evento: ' + error.message)
    } else {
      alert('✅ Evento actualizado!')
      setEditingEvent(null)
      setEditForm({})
      if (editingEvent.is_approved) {
        loadApprovedEvents()
      } else {
        loadPendingEvents()
      }
      onEventApproved()
    }
  }

  const isEventWithinNextWeek = (eventDate: string) => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const weekEnd = new Date(today)
    weekEnd.setDate(today.getDate() + 7)
    weekEnd.setHours(23, 59, 59, 999)
    const eventDateObj = new Date(eventDate + 'T00:00:00')
    
    return eventDateObj >= today && eventDateObj <= weekEnd
  }

  const tabStyle = (isActive: boolean) => ({
    padding: '12px 24px',
    cursor: 'pointer',
    border: 'none',
    borderBottom: isActive ? '3px solid #FF6B00' : '3px solid transparent',
    background: isActive ? 'rgba(255, 107, 0, 0.1)' : 'transparent',
    color: isActive ? '#FF6B00' : '#666',
    fontWeight: 'bold' as const,
    fontSize: '16px',
    transition: 'all 0.3s'
  })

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
      background: 'rgba(255, 248, 220, 0.97)', 
      padding: '30px', 
      borderRadius: '16px',
      boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
    }}>
      <h2 style={{ marginBottom: '20px', color: '#4A2C18' }}>🔒 Panel de Administración</h2>
      
      <div style={{ 
        display: 'flex', 
        gap: '10px', 
        marginBottom: '30px',
        borderBottom: '2px solid #ddd',
        flexWrap: 'wrap'
      }}>
        <button 
          onClick={() => setActiveTab('pending')}
          style={tabStyle(activeTab === 'pending')}
        >
          ⏳ Pendientes ({pendingEvents.length})
        </button>
        <button 
          onClick={() => setActiveTab('approved')}
          style={tabStyle(activeTab === 'approved')}
        >
          ✅ Aprobados ({approvedEvents.length})
        </button>
        <button 
          onClick={() => setActiveTab('deletions')}
          style={tabStyle(activeTab === 'deletions')}
        >
          🗑️ Solicitudes de Baja ({deletionRequests.length})
        </button>
      </div>

      {/* Modal para mensaje directo */}
      {messagingUser && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1003,
          padding: '20px'
        }}>
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '12px',
            maxWidth: '500px',
            width: '100%'
          }}>
            <h3 style={{ marginBottom: '15px', color: '#333' }}>💬 Mensaje al Usuario</h3>
            <p style={{ marginBottom: '15px', color: '#666' }}>
              <strong>{messagingUser.title}</strong>
            </p>
            <p style={{ marginBottom: '15px', fontSize: '14px', color: '#666' }}>
              Enviar un mensaje informativo al usuario que creó este evento:
            </p>
            <textarea 
              style={{
                ...inputStyle,
                minHeight: '120px',
                resize: 'vertical'
              }}
              value={directMessage}
              onChange={(e) => setDirectMessage(e.target.value)}
              placeholder="Ej: Hola! Te escribo para consultarte sobre..."
            />
            <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
              <button 
                onClick={() => {
                  setMessagingUser(null)
                  setDirectMessage('')
                }}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#999',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                Cancelar
              </button>
              <button 
                onClick={handleSendDirectMessage}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#2196F3',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                Enviar Mensaje
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para solicitar cambios */}
      {requestingChanges && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1002,
          padding: '20px'
        }}>
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '12px',
            maxWidth: '500px',
            width: '100%'
          }}>
            <h3 style={{ marginBottom: '15px', color: '#333' }}>⚠️ Solicitar Cambios</h3>
            <p style={{ marginBottom: '15px', color: '#666' }}>
              <strong>{requestingChanges.title}</strong>
            </p>
            <p style={{ marginBottom: '15px', fontSize: '14px', color: '#666' }}>
              Escribe qué cambios o información adicional necesitas. El usuario recibirá este mensaje:
            </p>
            <textarea 
              style={{
                ...inputStyle,
                minHeight: '120px',
                resize: 'vertical'
              }}
              value={changesMessage}
              onChange={(e) => setChangesMessage(e.target.value)}
              placeholder="Ej: Por favor especifica la dirección exacta del lugar, falta información sobre el precio de las entradas..."
            />
            <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
              <button 
                onClick={() => {
                  setRequestingChanges(null)
                  setChangesMessage('')
                }}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#999',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                Cancelar
              </button>
              <button 
                onClick={handleRequestChanges}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#FF9800',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                Enviar Mensaje
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de rechazo */}
      {rejectingEvent && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1001,
          padding: '20px'
        }}>
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '12px',
            maxWidth: '500px',
            width: '100%'
          }}>
            <h3 style={{ marginBottom: '15px', color: '#333' }}>❌ Rechazar Evento</h3>
            <p style={{ marginBottom: '15px', color: '#666' }}>
              <strong>{rejectingEvent.title}</strong>
            </p>
            <p style={{ marginBottom: '15px', fontSize: '14px', color: '#666' }}>
              Escribe el motivo del rechazo. El usuario recibirá este mensaje:
            </p>
            <textarea 
              style={{
                ...inputStyle,
                minHeight: '120px',
                resize: 'vertical'
              }}
              value={rejectionMessage}
              onChange={(e) => setRejectionMessage(e.target.value)}
              placeholder="Ej: El evento no cumple con las normas de la comunidad porque..."
            />
            <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
              <button 
                onClick={() => {
                  setRejectingEvent(null)
                  setRejectionMessage('')
                }}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#999',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                Cancelar
              </button>
              <button 
                onClick={handleRejectWithMessage}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#f44336',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                Rechazar y Notificar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de edición */}
      {editingEvent && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
          padding: '20px',
          overflow: 'auto'
        }}>
          <div style={{
            background: 'white',
            padding: '30px',
            borderRadius: '12px',
            maxWidth: '600px',
            width: '100%',
            maxHeight: '90vh',
            overflow: 'auto'
          }}>
            <h3 style={{ marginBottom: '20px', color: '#333' }}>✏️ Editar Evento</h3>
            
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Título</label>
            <input 
              type="text"
              style={inputStyle}
              value={editForm.title || ''}
              onChange={(e) => setEditForm({...editForm, title: e.target.value})}
            />

            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Descripción</label>
            <textarea 
              style={{...inputStyle, minHeight: '100px', resize: 'vertical'}}
              value={editForm.description || ''}
              onChange={(e) => setEditForm({...editForm, description: e.target.value})}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Fecha</label>
                <input 
                  type="date"
                  style={inputStyle}
                  value={editForm.date || ''}
                  onChange={(e) => setEditForm({...editForm, date: e.target.value})}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Hora</label>
                <input 
                  type="time"
                  style={inputStyle}
                  value={editForm.time || ''}
                  onChange={(e) => setEditForm({...editForm, time: e.target.value})}
                />
              </div>
            </div>

            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Ubicación</label>
            <input 
              type="text"
              style={inputStyle}
              value={editForm.location || ''}
              onChange={(e) => setEditForm({...editForm, location: e.target.value})}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Categoría</label>
                <select 
                  style={inputStyle}
                  value={editForm.category || ''}
                  onChange={(e) => setEditForm({...editForm, category: e.target.value})}
                >
                  {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Género</label>
                <select 
                  style={inputStyle}
                  value={editForm.genre || ''}
                  onChange={(e) => setEditForm({...editForm, genre: e.target.value})}
                >
                  {GENRES.map(genre => <option key={genre} value={genre}>{genre}</option>)}
                </select>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', marginBottom: '10px', cursor: 'pointer' }}>
              <input 
                type="checkbox"
                checked={editForm.is_free || false}
                onChange={(e) => setEditForm({...editForm, is_free: e.target.checked, price: e.target.checked ? 0 : editForm.price})}
                style={{ marginRight: '10px' }}
              />
              <span style={{ fontWeight: 'bold', color: '#333' }}>Evento gratuito</span>
            </label>

            {!editForm.is_free && (
              <>
                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Precio</label>
                <input 
                  type="number"
                  style={inputStyle}
                  value={editForm.price || 0}
                  onChange={(e) => setEditForm({...editForm, price: Number(e.target.value)})}
                  min="0"
                />
              </>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
              <button 
                onClick={cancelEditing}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#999',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                Cancelar
              </button>
              <button 
                onClick={handleSaveEdit}
                style={{ 
                  flex: 1,
                  padding: '12px', 
                  cursor: 'pointer', 
                  background: '#4CAF50',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontWeight: 'bold'
                }}
              >
                💾 Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contenido de las pestañas */}
      {activeTab === 'pending' && (
        <div>
          {pendingEvents.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#666', fontSize: '16px' }}>
              ✨ No hay eventos pendientes de aprobación
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '20px' }}>
              {pendingEvents.map(event => (
                <div key={event.id} style={{
                  padding: '20px',
                  background: '#f5f5f5',
                  borderRadius: '8px',
                  marginBottom: '15px',
                  border: '2px solid #ffc107'
                }}>
                  <h3 style={{ marginBottom: '10px', color: '#333' }}>{event.title}</h3>
                  <p style={{ marginBottom: '8px', color: '#666' }}>{event.description}</p>
                  <p style={{ marginBottom: '5px', color: '#333' }}><strong>📅 Fecha:</strong> {event.date} - {event.time}hs</p>
                  <p style={{ marginBottom: '5px', color: '#333' }}><strong>📍 Ubicación:</strong> {event.location}</p>
                  <p style={{ marginBottom: '5px', color: '#333' }}><strong>🎭 Categoría:</strong> {event.category}</p>
                  
                  {/* Mostrar géneros múltiples */}
                  {event.genres && event.genres.length > 0 && (
                    <p style={{ marginBottom: '5px', color: '#333' }}>
                      <strong>🎵 Géneros:</strong> {event.genres.join(', ')}
                    </p>
                  )}
                  
                  <p style={{ marginBottom: '10px', color: '#333' }}>
                    <strong>💰 Precio:</strong> {event.is_free ? 'Gratis' : event.price === 0 ? 'A la gorra' : `$${event.price}`}
                  </p>

                  {/* URL de entrada */}
                  {event.ticket_url && (
                    <p style={{ marginBottom: '5px', color: '#333' }}>
                      <strong>🎟️ Entrada:</strong>{' '}
                      <a href={event.ticket_url} target="_blank" rel="noopener noreferrer" style={{ color: '#2196F3' }}>
                        {event.ticket_url}
                      </a>
                    </p>
                  )}

                  {/* URLs de Spotify */}
                  {event.spotify_urls && event.spotify_urls.length > 0 && (
                    <div style={{ marginBottom: '10px' }}>
                      <strong style={{ color: '#333' }}>🎵 Spotify:</strong>
                      <ul style={{ marginTop: '5px', marginLeft: '20px' }}>
                        {event.spotify_urls.map((url, index) => (
                          <li key={index}>
                            <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: '#1DB954' }}>
                              {url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* URLs de Instagram */}
                  {event.instagram_urls && event.instagram_urls.length > 0 && (
                    <div style={{ marginBottom: '10px' }}>
                      <strong style={{ color: '#333' }}>📸 Instagram:</strong>
                      <ul style={{ marginTop: '5px', marginLeft: '20px' }}>
                        {event.instagram_urls.map((url, index) => (
                          <li key={index}>
                            <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: '#E1306C' }}>
                              {url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Información del creador - SIEMPRE MOSTRAR */}
                  <div style={{
                    marginTop: '15px',
                    padding: '15px',
                    background: '#e3f2fd',
                    borderRadius: '8px',
                    border: '2px solid #2196F3'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <h4 style={{ margin: 0, color: '#1565C0' }}>
                        {creatorInfo[event.id]?.user_type === 'space' ? '🏛️' : '🎪'} Información del Organizador
                      </h4>
                      <button
                        onClick={() => {
                          console.log('Click en botón, eventId:', event.id)
                          console.log('creatorInfo actual:', creatorInfo[event.id])
                          if (!creatorInfo[event.id]) {
                            loadCreatorInfo(event.id, event.created_by)
                          }
                          setExpandedCreatorInfo(prev => ({ ...prev, [event.id]: !prev[event.id] }))
                        }}
                        style={{
                          padding: '8px 16px',
                          background: '#2196F3',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontWeight: 'bold',
                          fontSize: '13px'
                        }}
                      >
                        {expandedCreatorInfo[event.id] ? '▲ Ocultar Info' : '▼ Ver Info Completa'}
                      </button>
                    </div>

                    {expandedCreatorInfo[event.id] && (
                      <div style={{ display: 'grid', gap: '10px', fontSize: '14px', color: '#333', paddingTop: '10px', borderTop: '1px solid #90CAF9' }}>
                        {!creatorInfo[event.id] ? (
                          <p style={{ margin: 0, color: '#666', fontStyle: 'italic' }}>
                            🔄 Cargando información del organizador...
                          </p>
                        ) : (
                          <>
                            <p style={{ margin: 0 }}>
                              <strong>Tipo de Usuario:</strong>{' '}
                              {creatorInfo[event.id].user_type === 'space' ? '🏛️ Espacio Cultural' :
                               creatorInfo[event.id].user_type === 'producer' ? '🎪 Productor/Gestor' : '👤 Usuario Común'}
                            </p>
                            
                            {creatorInfo[event.id].space_name && (
                              <p style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#1565C0' }}>
                                📍 {creatorInfo[event.id].space_name}
                              </p>
                            )}
                            
                            {creatorInfo[event.id].project_name && (
                              <p style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#1565C0' }}>
                                🎭 {creatorInfo[event.id].project_name}
                              </p>
                            )}
                            
                            <p style={{ margin: 0 }}>
                              <strong>Nombre completo:</strong> {creatorInfo[event.id].name}
                            </p>
                            
                            <p style={{ margin: 0 }}>
                              <strong>Nombre de usuario:</strong> @{creatorInfo[event.id].username}
                            </p>
                            
                            <p style={{ margin: 0 }}>
                              <strong>📧 Email de contacto:</strong>{' '}
                              <a href={`mailto:${creatorInfo[event.id].email}`} style={{ color: '#2196F3', fontWeight: 'bold' }}>
                                {creatorInfo[event.id].email}
                              </a>
                            </p>
                            
                            {creatorInfo[event.id].address && (
                              <p style={{ margin: 0 }}>
                                <strong>📍 Dirección:</strong> {creatorInfo[event.id].address}
                              </p>
                            )}
                            
                            {creatorInfo[event.id].capacity && (
                              <p style={{ margin: 0 }}>
                                <strong>👥 Capacidad:</strong> {creatorInfo[event.id].capacity} personas
                              </p>
                            )}
                            
                            {creatorInfo[event.id].venue_instagram && (
                              <p style={{ margin: 0 }}>
                                <strong>📸 Instagram del espacio:</strong>{' '}
                                <a href={creatorInfo[event.id].venue_instagram} target="_blank" rel="noopener noreferrer" style={{ color: '#E1306C', fontWeight: 'bold' }}>
                                  {creatorInfo[event.id].venue_instagram}
                                </a>
                              </p>
                            )}
                            
                            {creatorInfo[event.id].venue_website && (
                              <p style={{ margin: 0 }}>
                                <strong>🌐 Sitio Web:</strong>{' '}
                                <a href={creatorInfo[event.id].venue_website} target="_blank" rel="noopener noreferrer" style={{ color: '#2196F3', fontWeight: 'bold' }}>
                                  {creatorInfo[event.id].venue_website}
                                </a>
                              </p>
                            )}
                            
                            {creatorInfo[event.id].social_media && (
                              <p style={{ margin: 0 }}>
                                <strong>📱 Otras redes sociales:</strong> {creatorInfo[event.id].social_media}
                              </p>
                            )}

                            <div style={{
                              marginTop: '10px',
                              padding: '10px',
                              background: 'rgba(33, 150, 243, 0.1)',
                              borderRadius: '6px',
                              fontSize: '13px'
                            }}>
                              <strong>💡 Tip:</strong> Puedes contactar directamente al organizador por email o a través de sus redes sociales si necesitas aclarar algo sobre el evento.
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: '15px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button 
                      onClick={() => handleApprove(event.id)}
                      style={{
                        padding: '10px 20px',
                        background: '#4CAF50',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}
                    >
                      ✅ Aprobar
                    </button>
                    <button 
                      onClick={() => setRejectingEvent(event)}
                      style={{
                        padding: '10px 20px',
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}
                    >
                      ❌ Rechazar
                    </button>
                    <button 
                      onClick={() => setRequestingChanges(event)}
                      style={{
                        padding: '10px 20px',
                        background: '#FF9800',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}
                    >
                      ⚠️ Solicitar Cambios
                    </button>
                    <button 
                      onClick={() => startEditing(event)}
                      style={{
                        padding: '10px 20px',
                        background: '#2196F3',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}
                    >
                      ✏️ Editar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'approved' && (
        <div>
          {approvedEvents.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#666', fontSize: '16px' }}>
              📭 No hay eventos aprobados
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '20px' }}>
              {approvedEvents.map(event => (
                <div key={event.id} style={{ 
                  background: 'white', 
                  padding: '20px', 
                  borderRadius: '12px',
                  border: '2px solid #4CAF50',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                    <h3 style={{ margin: 0, color: '#333' }}>{event.title}</h3>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {isEventWithinNextWeek(event.date) && (
                        <span style={{
                          background: '#4CAF50',
                          color: 'white',
                          padding: '4px 12px',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: 'bold'
                        }}>
                          🗺️ Visible en mapa
                        </span>
                      )}
                      {!isEventWithinNextWeek(event.date) && (
                        <span style={{
                          background: '#9E9E9E',
                          color: 'white',
                          padding: '4px 12px',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontWeight: 'bold'
                        }}>
                          📅 Fecha futura
                        </span>
                      )}
                    </div>
                  </div>
                  <p style={{ marginBottom: '10px', color: '#666' }}>{event.description}</p>
                  <div style={{ fontSize: '14px', color: '#666' }}>
                    <p>📅 {event.date} - {event.time}hs</p>
                    <p>📍 {event.location}</p>
                    <p>🎭 {event.category} - {event.genre}</p>
                    <p>💰 {event.is_free ? 'Gratis' : event.price === 0 ? 'A la gorra' : `$${event.price}`}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '15px', flexWrap: 'wrap' }}>
                    {event.created_by !== currentAdminId && (
                      <button 
                        onClick={() => setMessagingUser(event)}
                        style={{ 
                          padding: '10px 20px', 
                          cursor: 'pointer', 
                          background: '#2196F3',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          fontWeight: 'bold'
                        }}
                      >
                        💬 Mensaje
                      </button>
                    )}
                    <button 
                      onClick={() => startEditing(event)}
                      style={{ 
                        padding: '10px 20px', 
                        cursor: 'pointer', 
                        background: '#2196F3',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold'
                      }}
                    >
                      ✏️ Editar
                    </button>
                    <button 
                      onClick={() => handleDelete(event.id)}
                      style={{ 
                        padding: '10px 20px', 
                        cursor: 'pointer', 
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold'
                      }}
                    >
                      🗑️ Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'deletions' && (
        <div>
          {deletionRequests.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#666', fontSize: '16px' }}>
              ✨ No hay solicitudes de baja pendientes
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '20px' }}>
              {deletionRequests.map(request => (
                <div key={request.id} style={{ 
                  background: 'white', 
                  padding: '20px', 
                  borderRadius: '12px',
                  border: '2px solid #f44336',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                }}>
                  <div style={{ marginBottom: '15px' }}>
                    <h3 style={{ margin: '0 0 10px 0', color: '#333' }}>
                      {request.event?.title || 'Evento eliminado'}
                    </h3>
                    <div style={{ fontSize: '14px', color: '#666' }}>
                      <p>👤 Usuario: {request.user?.username || request.user?.email || 'Desconocido'}</p>
                      {request.event && (
                        <>
                          <p>📅 Fecha del evento: {request.event.date} - {request.event.time}hs</p>
                          <p>📍 {request.event.location}</p>
                        </>
                      )}
                      <p>📝 Motivo de la baja: <em>"{request.reason}"</em></p>
                      <p>🕐 Solicitado: {new Date(request.created_at).toLocaleString('es-AR')}</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button 
                      onClick={() => handleDeletionRequest(request.id, request.event_id, true)}
                      style={{ 
                        flex: 1,
                        padding: '10px 20px', 
                        cursor: 'pointer', 
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold'
                      }}
                    >
                      ✅ Aprobar Baja
                    </button>
                    <button 
                      onClick={() => handleDeletionRequest(request.id, request.event_id, false)}
                      style={{ 
                        flex: 1,
                        padding: '10px 20px', 
                        cursor: 'pointer', 
                        background: '#999',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold'
                      }}
                    >
                      ❌ Rechazar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}