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
  category: string
  is_free: boolean
  is_approved: boolean
  created_at: string
}

type AdminMessage = {
  id: number
  message: string
  message_type: string
  created_at: string
}

type DeletionRequest = {
  id: number
  event_id: number
  status: string
  reason: string
  created_at: string
}

type MyEventsProps = {
  userId: string
  onClose: () => void
}

const GENRES = [
  'Rock', 'Indie', 'Urbano', 'Cachengue', 'Milonga',
  'Latino/Salsa', 'Funk/Soul/R&B', 'Folclore', 'Brasil',
  'Pop', 'Electrónica/Techno/House'
]

const CATEGORIES = [
  'Música en vivo', 'DJs', 'Bailar', 'Teatro', 'Festivales'
]

export function MyEvents({ userId, onClose }: MyEventsProps) {
  const [myEvents, setMyEvents] = useState<Event[]>([])
  const [eventMessages, setEventMessages] = useState<Record<number, AdminMessage[]>>({})
  const [deletionRequests, setDeletionRequests] = useState<Record<number, DeletionRequest>>({})
  const [requestingDeletion, setRequestingDeletion] = useState<Event | null>(null)
  const [deletionReason, setDeletionReason] = useState('')
  const [editingEvent, setEditingEvent] = useState<Event | null>(null)
  const [editForm, setEditForm] = useState<Partial<Event>>({})

  useEffect(() => {
    loadMyEvents()
    loadMessages()
    loadDeletionRequests()

    // Suscribirse a cambios en solicitudes de eliminación
    const subscription = supabase
      .channel('user_deletion_requests')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'event_deletion_requests',
          filter: `user_id=eq.${userId}`
        },
        () => {
          console.log('🔄 Solicitud actualizada')
          loadDeletionRequests()
        }
      )
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [userId])

  const loadMyEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('created_by', userId)
      .order('date', { ascending: true })

    if (error) {
      console.error('Error cargando mis eventos:', error)
    } else {
      setMyEvents(data || [])
    }
  }

  const loadMessages = async () => {
    const { data, error } = await supabase
      .from('admin_messages')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error cargando mensajes:', error)
    } else {
      // Agrupar mensajes por event_id
      const messagesByEvent: Record<number, AdminMessage[]> = {}
      data?.forEach(msg => {
        if (!messagesByEvent[msg.event_id]) {
          messagesByEvent[msg.event_id] = []
        }
        messagesByEvent[msg.event_id].push(msg)
      })
      setEventMessages(messagesByEvent)
    }
  }

  const loadDeletionRequests = async () => {
    const { data, error } = await supabase
      .from('event_deletion_requests')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'pending')

    if (error) {
      console.error('Error cargando solicitudes de baja:', error)
    } else {
      // Crear un mapa event_id -> request
      const requestsByEvent: Record<number, DeletionRequest> = {}
      data?.forEach(req => {
        requestsByEvent[req.event_id] = req
      })
      setDeletionRequests(requestsByEvent)
    }
  }

  const handleRequestDeletion = async () => {
    if (!requestingDeletion || !deletionReason.trim()) {
      alert('Por favor escribe el motivo de la solicitud de baja')
      return
    }

    try {
      const { error } = await supabase
        .from('event_deletion_requests')
        .insert([{
          event_id: requestingDeletion.id,
          user_id: userId,
          reason: deletionReason,
          status: 'pending'
        }])

      if (error) throw error

      alert('✅ Solicitud de baja enviada. El administrador la revisará pronto.')
      setRequestingDeletion(null)
      setDeletionReason('')
      loadDeletionRequests() // Recargar solicitudes
    } catch (error: any) {
      alert('Error enviando solicitud: ' + error.message)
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

  const handleSaveEdit = async () => {
    if (!editingEvent) return

    try {
      const { error } = await supabase
        .from('events')
        .update({
          ...editForm,
          last_edited_at: new Date().toISOString(),
          is_resubmitted: true
        })
        .eq('id', editingEvent.id)

      if (error) throw error

      alert('✅ Evento actualizado y reenviado! El administrador lo revisará nuevamente.')
      setEditingEvent(null)
      setEditForm({})
      loadMyEvents()
    } catch (error: any) {
      alert('Error actualizando evento: ' + error.message)
    }
  }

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
        borderRadius: '16px',
        maxWidth: '800px',
        width: '100%',
        maxHeight: '90vh',
        overflow: 'auto'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px'
        }}>
          <h2 style={{ margin: 0, color: '#333' }}>🎫 Mis Eventos</h2>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '32px',
              cursor: 'pointer',
              color: '#666'
            }}
          >
            ×
          </button>
        </div>

        {myEvents.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '40px',
            color: '#999'
          }}>
            <p style={{ fontSize: '48px', margin: '0 0 10px 0' }}>📭</p>
            <p>No has creado ningún evento todavía</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '20px' }}>
            {myEvents.map(event => (
              <div
                key={event.id}
                style={{
                  padding: '20px',
                  borderRadius: '12px',
                  border: `2px solid ${event.is_approved ? '#4CAF50' : '#FF9800'}`,
                  background: '#f9f9f9'
                }}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: '10px'
                }}>
                  <h3 style={{ margin: 0, color: '#333' }}>{event.title}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', alignItems: 'flex-end' }}>
                    <span style={{
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: 'bold',
                      background: event.is_approved ? '#4CAF50' : '#FF9800',
                      color: 'white'
                    }}>
                      {event.is_approved ? '✅ Aprobado' : '⏳ Pendiente'}
                    </span>
                    {!event.is_approved && (event as any).is_resubmitted && (
                      <span style={{
                        padding: '4px 12px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        background: '#2196F3',
                        color: 'white'
                      }}>
                        🔄 Reeditado - En revisión
                      </span>
                    )}
                    {deletionRequests[event.id] && (
                      <span style={{
                        padding: '4px 12px',
                        borderRadius: '12px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        background: '#f44336',
                        color: 'white'
                      }}>
                        🗑️ Baja solicitada
                      </span>
                    )}
                    {!event.is_approved && (event as any).last_edited_at && (
                      <span style={{
                        fontSize: '11px',
                        color: '#666',
                        marginTop: '2px'
                      }}>
                        Última edición: {new Date((event as any).last_edited_at).toLocaleDateString('es-AR')}
                      </span>
                    )}
                    {deletionRequests[event.id] && (
                      <span style={{
                        fontSize: '11px',
                        color: '#666',
                        marginTop: '2px'
                      }}>
                        Solicitud: {new Date(deletionRequests[event.id].created_at).toLocaleDateString('es-AR')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Mostrar detalles de la solicitud de baja si existe */}
                {deletionRequests[event.id] && (
                  <div style={{
                    background: '#ffebee',
                    padding: '12px',
                    borderRadius: '8px',
                    marginBottom: '15px',
                    border: '2px solid #f44336'
                  }}>
                    <p style={{ margin: '0 0 8px 0', fontWeight: 'bold', color: '#c62828' }}>
                      🗑️ Solicitud de baja pendiente
                    </p>
                    <p style={{ margin: 0, fontSize: '13px', color: '#666', fontStyle: 'italic' }}>
                      Motivo: "{deletionRequests[event.id].reason}"
                    </p>
                    <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#999' }}>
                      El administrador revisará tu solicitud pronto.
                    </p>
                  </div>
                )}

                {/* Mostrar mensajes del administrador */}
                {eventMessages[event.id] && eventMessages[event.id].length > 0 && (
                  <div style={{
                    background: '#fff3e0',
                    padding: '15px',
                    borderRadius: '8px',
                    marginBottom: '15px',
                    border: '2px solid #FF9800'
                  }}>
                    <p style={{ margin: '0 0 10px 0', fontWeight: 'bold', color: '#E65100' }}>
                      ⚠️ Mensaje del Administrador:
                    </p>
                    {eventMessages[event.id].map(msg => (
                      <div key={msg.id} style={{
                        marginBottom: '10px',
                        paddingBottom: '10px',
                        borderBottom: eventMessages[event.id].length > 1 ? '1px solid #FFE0B2' : 'none'
                      }}>
                        <p style={{ margin: 0, color: '#666', fontStyle: 'italic' }}>
                          "{msg.message}"
                        </p>
                        <p style={{ margin: '5px 0 0 0', fontSize: '12px', color: '#999' }}>
                          {new Date(msg.created_at).toLocaleString('es-AR')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <p style={{ marginBottom: '10px', color: '#666', fontSize: '14px' }}>
                  {event.description}
                </p>
                <div style={{ fontSize: '14px', color: '#666', marginBottom: '15px' }}>
                  <p>📅 {event.date} - {event.time}hs</p>
                  <p>📍 {event.location}</p>
                  <p>🎭 {event.category} - {event.genre}</p>
                  <p>💰 {event.is_free ? 'Gratis' : event.price === 0 ? 'A la gorra' : `$${event.price}`}</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {!event.is_approved && (
                    <button
                      onClick={() => startEditing(event)}
                      style={{
                        padding: '10px 20px',
                        cursor: 'pointer',
                        background: '#2196F3',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}
                    >
                      ✏️ Editar
                    </button>
                  )}
                  {event.is_approved && !deletionRequests[event.id] && (
                    <button
                      onClick={() => setRequestingDeletion(event)}
                      style={{
                        padding: '10px 20px',
                        cursor: 'pointer',
                        background: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}
                    >
                      🗑️ Solicitar Baja
                    </button>
                  )}
                  {deletionRequests[event.id] && (
                    <button
                      disabled
                      style={{
                        padding: '10px 20px',
                        cursor: 'not-allowed',
                        background: '#ccc',
                        color: '#666',
                        border: 'none',
                        borderRadius: '6px',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}
                    >
                      ⏳ Baja en revisión
                    </button>
                  )}
                </div>
              </div>
            ))}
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
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1001,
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
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', color: '#333' }}>Precio (0 para "A la gorra")</label>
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
                  onClick={() => {
                    setEditingEvent(null)
                    setEditForm({})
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
                  💾 Guardar Cambios
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de solicitud de baja */}
        {requestingDeletion && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.8)',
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
              <h3 style={{ marginBottom: '15px', color: '#333' }}>
                🗑️ Solicitar Baja de Evento
              </h3>
              <p style={{ marginBottom: '15px', color: '#666' }}>
                <strong>{requestingDeletion.title}</strong>
              </p>
              <p style={{ marginBottom: '15px', fontSize: '14px', color: '#666' }}>
                Explica el motivo de la baja. El administrador revisará tu solicitud:
              </p>
              <textarea
                style={{
                  ...inputStyle,
                  minHeight: '120px',
                  resize: 'vertical'
                }}
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                placeholder="Ej: El evento fue cancelado por problemas de organización..."
              />
              <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                <button
                  onClick={() => {
                    setRequestingDeletion(null)
                    setDeletionReason('')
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
                  onClick={handleRequestDeletion}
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
                  Enviar Solicitud
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}