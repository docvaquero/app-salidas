import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

type Notification = {
  id: string
  type: 'pending_event' | 'deletion_request'
  title: string
  message: string
  created_at: string
  event_id?: number
  request_id?: number
}

export function AdminNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [showNotifications, setShowNotifications] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const loadNotifications = async () => {
    const notificationsList: Notification[] = []

    // Cargar eventos pendientes
    const { data: pendingEvents } = await supabase
      .from('events')
      .select('*')
      .eq('is_approved', false)
      .order('created_at', { ascending: false })

    console.log('📊 Eventos pendientes para notificaciones:', pendingEvents?.length || 0)

    pendingEvents?.forEach(event => {
      notificationsList.push({
        id: `event-${event.id}`,
        type: 'pending_event',
        title: 'Nuevo evento pendiente',
        message: `"${event.title}" requiere aprobación`,
        created_at: event.created_at,
        event_id: event.id
      })
    })

    // Cargar solicitudes de baja pendientes
    const { data: deletionRequests } = await supabase
      .from('event_deletion_requests')
      .select(`
        *,
        event:events(title)
      `)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })

    console.log('📊 Solicitudes de baja pendientes:', deletionRequests?.length || 0)

    deletionRequests?.forEach(request => {
      notificationsList.push({
        id: `deletion-${request.id}`,
        type: 'deletion_request',
        title: 'Solicitud de baja',
        message: `Solicitud para eliminar "${request.event?.title || 'evento'}"`,
        created_at: request.created_at,
        request_id: request.id,
        event_id: request.event_id
      })
    })

    // Ordenar por fecha
    notificationsList.sort((a, b) => 
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )

    console.log('📊 Total notificaciones:', notificationsList.length)
    setNotifications(notificationsList)
    setUnreadCount(notificationsList.length)
  }

  useEffect(() => {
    loadNotifications()
    
    // Recargar cada 30 segundos
    const interval = setInterval(loadNotifications, 30000)
    
    // Suscribirse a cambios en tiempo real
    const eventsChannel = supabase
      .channel('admin_events')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'events'
        },
        () => {
          console.log('🔔 Cambio en eventos detectado')
          loadNotifications()
        }
      )
      .subscribe()

    const deletionsChannel = supabase
      .channel('admin_deletions')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'event_deletion_requests'
        },
        () => {
          console.log('🔔 Cambio en solicitudes detectado')
          loadNotifications()
        }
      )
      .subscribe()

    return () => {
      clearInterval(interval)
      eventsChannel.unsubscribe()
      deletionsChannel.unsubscribe()
    }
  }, [])

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'pending_event':
        return '📝'
      case 'deletion_request':
        return '🗑️'
      default:
        return '📬'
    }
  }

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'pending_event':
        return '#FF9800'
      case 'deletion_request':
        return '#f44336'
      default:
        return '#2196F3'
    }
  }

  return (
    <>
      <button
        onClick={() => setShowNotifications(!showNotifications)}
        style={{
          position: 'fixed',
          bottom: '30px',
          right: '30px',
          width: '60px',
          height: '60px',
          borderRadius: '50%',
          background: '#FF6B00',
          color: 'white',
          border: 'none',
          fontSize: '24px',
          cursor: 'pointer',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          zIndex: 999
        }}
      >
        🔔
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: '-5px',
            right: '-5px',
            background: '#f44336',
            color: 'white',
            borderRadius: '50%',
            width: '24px',
            height: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '12px',
            fontWeight: 'bold',
            border: '2px solid white'
          }}>
            {unreadCount}
          </span>
        )}
      </button>

      {showNotifications && (
        <div style={{
          position: 'fixed',
          bottom: '100px',
          right: '30px',
          width: '400px',
          maxHeight: '500px',
          background: 'white',
          borderRadius: '16px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
          zIndex: 998,
          display: 'flex',
          flexDirection: 'column'
        }}>
          <div style={{
            padding: '20px',
            borderBottom: '2px solid #eee',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#FF6B00',
            borderRadius: '16px 16px 0 0',
            color: 'white'
          }}>
            <h3 style={{ margin: 0 }}>🔔 Notificaciones Admin</h3>
            <button
              onClick={() => setShowNotifications(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'white',
                fontSize: '24px',
                cursor: 'pointer',
                padding: '0',
                width: '30px',
                height: '30px'
              }}
            >
              ×
            </button>
          </div>

          {notifications.length === 0 ? (
            <div style={{
              padding: '40px',
              textAlign: 'center',
              color: '#999'
            }}>
              <p style={{ fontSize: '48px', margin: '0 0 10px 0' }}>✅</p>
              <p>No hay notificaciones pendientes</p>
            </div>
          ) : (
            <div style={{
              overflowY: 'auto',
              maxHeight: '400px',
              padding: '10px'
            }}>
              {notifications.map(notification => (
                <div
                  key={notification.id}
                  style={{
                    padding: '15px',
                    marginBottom: '10px',
                    borderRadius: '12px',
                    background: '#fff',
                    border: `2px solid ${getNotificationColor(notification.type)}`,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onClick={() => {
                    // Scroll al panel de admin
                    const adminPanel = document.querySelector('[data-admin-panel]')
                    if (adminPanel) {
                      adminPanel.scrollIntoView({ behavior: 'smooth' })
                    }
                    setShowNotifications(false)
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '8px'
                  }}>
                    <span style={{ fontSize: '20px' }}>
                      {getNotificationIcon(notification.type)}
                    </span>
                    <div style={{ flex: 1 }}>
                      <p style={{
                        margin: 0,
                        fontWeight: 'bold',
                        fontSize: '14px',
                        color: '#333'
                      }}>
                        {notification.title}
                      </p>
                      <p style={{
                        margin: 0,
                        fontSize: '12px',
                        color: '#999'
                      }}>
                        {new Date(notification.created_at).toLocaleString('es-AR')}
                      </p>
                    </div>
                  </div>
                  <p style={{
                    margin: 0,
                    fontSize: '14px',
                    color: '#666',
                    lineHeight: '1.5'
                  }}>
                    {notification.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}