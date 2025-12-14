import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

type UserNotification = {
  id: number
  event_id: number
  message: string
  notification_type: string
  is_read: boolean
  created_at: string
  event?: {
    title: string
    date: string
    time: string
    location: string
    category: string
    genre: string
  }
}

type UserNotificationsProps = {
  userId: string
  onClose?: () => void
}

export function UserNotifications({ userId, onClose }: UserNotificationsProps) {
  const [notifications, setNotifications] = useState<UserNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    loadNotifications()
    
    // Suscribirse a nuevas notificaciones en tiempo real
    const channel = supabase
      .channel('user_notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${userId}`
        },
        () => {
          loadNotifications()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  const loadNotifications = async () => {
    const { data, error } = await supabase
      .from('user_notifications')
      .select(`
        *,
        event:events(title, date, time, location, category, genre)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error cargando notificaciones:', error)
    } else {
      setNotifications(data || [])
      setUnreadCount(data?.filter(n => !n.is_read).length || 0)
    }
  }

  const markAsRead = async (notificationId: number) => {
    const { error } = await supabase
      .from('user_notifications')
      .update({ is_read: true })
      .eq('id', notificationId)

    if (!error) {
      loadNotifications()
    }
  }

  const markAllAsRead = async () => {
    const { error } = await supabase
      .from('user_notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false)

    if (!error) {
      loadNotifications()
    }
  }

  const deleteNotification = async (notificationId: number) => {
    const { error } = await supabase
      .from('user_notifications')
      .delete()
      .eq('id', notificationId)

    if (!error) {
      loadNotifications()
    }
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
      zIndex: 1002,
      padding: '20px'
    }}>
      <div style={{
        background: 'white',
        padding: '30px',
        borderRadius: '12px',
        maxWidth: '800px',
        width: '100%',
        maxHeight: '80vh',
        overflowY: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ margin: 0, color: '#333' }}>
            🔔 Notificaciones {unreadCount > 0 && `(${unreadCount} nuevas)`}
          </h2>
          {onClose && (
            <button
              onClick={onClose}
              style={{
                padding: '8px 16px',
                cursor: 'pointer',
                background: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 'bold'
              }}
            >
              ✕ Cerrar
            </button>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            style={{
              marginBottom: '20px',
              padding: '10px 20px',
              cursor: 'pointer',
              background: '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontWeight: 'bold'
            }}
          >
            ✓ Marcar todas como leídas
          </button>
        )}

        {notifications.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#999', padding: '40px' }}>
            No tienes notificaciones
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {notifications.map((notification) => (
              <div
                key={notification.id}
                style={{
                  padding: '20px',
                  background: notification.is_read ? 'white' : '#e3f2fd',
                  borderRadius: '8px',
                  border: `2px solid ${notification.is_read ? '#e0e0e0' : '#2196F3'}`,
                  cursor: 'pointer',
                  transition: 'all 0.3s'
                }}
                onClick={() => !notification.is_read && markAsRead(notification.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ 
                      margin: 0, 
                      fontSize: '15px', 
                      color: '#333',
                      lineHeight: '1.6',
                      whiteSpace: 'pre-wrap',
                      fontWeight: notification.is_read ? 'normal' : 'bold'
                    }}>
                      {notification.message}
                    </p>
                    {notification.event && (
                      <div style={{ 
                        marginTop: '10px',
                        padding: '10px',
                        background: '#f5f5f5',
                        borderRadius: '6px',
                        fontSize: '14px'
                      }}>
                        <p style={{ margin: '5px 0' }}>📍 {notification.event.location}</p>
                        <p style={{ margin: '5px 0' }}>🎭 {notification.event.category}</p>
                        <p style={{ margin: '5px 0' }}>🎵 {notification.event.genre}</p>
                      </div>
                    )}
                    <p style={{ 
                      margin: '8px 0 0 0', 
                      fontSize: '12px', 
                      color: '#999',
                      fontStyle: 'italic'
                    }}>
                      {new Date(notification.created_at).toLocaleString('es-AR')}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteNotification(notification.id)
                    }}
                    style={{
                      marginLeft: '15px',
                      padding: '6px 12px',
                      cursor: 'pointer',
                      background: '#f44336',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 'bold'
                    }}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}