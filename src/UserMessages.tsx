import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

type AdminMessage = {
  id: number
  event_id: number
  message: string
  message_type: string
  is_read: boolean
  created_at: string
  event?: {
    title: string
    date: string
  }
}

type UserMessagesProps = {
  userId: string
  onClose?: () => void
}

export function UserMessages({ userId, onClose }: UserMessagesProps) {
  const [messages, setMessages] = useState<AdminMessage[]>([])
  const [showMessages, setShowMessages] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    loadMessages()
    const subscription = supabase
      .channel('user_messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'admin_messages',
          filter: `user_id=eq.${userId}`
        },
        () => {
          loadMessages()
        }
      )
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [userId])

  const loadMessages = async () => {
    const { data, error } = await supabase
      .from('admin_messages')
      .select(`
        *,
        event:events(title, date)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error cargando mensajes:', error)
    } else {
      setMessages(data || [])
      setUnreadCount(data?.filter(m => !m.is_read).length || 0)
    }
  }

  const markAsRead = async (messageId: number) => {
    const { error } = await supabase
      .from('admin_messages')
      .update({ is_read: true })
      .eq('id', messageId)

    if (!error) {
      loadMessages()
    }
  }

  const markAllAsRead = async () => {
    const { error } = await supabase
      .from('admin_messages')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false)

    if (!error) {
      loadMessages()
    }
  }

  const getMessageIcon = (type: string) => {
    switch (type) {
      case 'rejection':
        return '❌'
      case 'warning':
        return '⚠️'
      case 'info':
        return 'ℹ️'
      default:
        return '📧'
    }
  }

  const getMessageColor = (type: string) => {
    switch (type) {
      case 'rejection':
        return '#f44336'
      case 'warning':
        return '#FF9800'
      case 'info':
        return '#2196F3'
      default:
        return '#666'
    }
  }

  // Agrupar mensajes por evento
  const groupedMessages = messages.reduce((groups, message) => {
    const eventId = message.event_id
    if (!groups[eventId]) {
      groups[eventId] = []
    }
    groups[eventId].push(message)
    return groups
  }, {} as Record<number, AdminMessage[]>)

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
        maxWidth: '900px',
        width: '100%',
        maxHeight: '80vh',
        overflowY: 'auto'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ margin: 0, color: '#333' }}>
            📬 Buzón de Entrada {unreadCount > 0 && `(${unreadCount} nuevos)`}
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
            ✓ Marcar todos como leídos
          </button>
        )}

        {messages.length === 0 ? (
          <p style={{ textAlign: 'center', color: '#999', padding: '40px' }}>
            No tienes mensajes del administrador
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
            {Object.entries(groupedMessages).map(([eventId, eventMessages]) => {
              const firstMessage = eventMessages[0]
              const eventTitle = firstMessage.event?.title || 'Evento eliminado'
              const eventDate = firstMessage.event?.date || ''
              const unreadInGroup = eventMessages.filter(m => !m.is_read).length

              return (
                <div 
                  key={eventId}
                  style={{
                    background: '#f8f9fa',
                    padding: '20px',
                    borderRadius: '12px',
                    border: unreadInGroup > 0 ? '3px solid #2196F3' : '2px solid #ddd'
                  }}
                >
                  <div style={{ 
                    marginBottom: '15px', 
                    paddingBottom: '15px', 
                    borderBottom: '2px solid #ddd',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <div>
                      <h3 style={{ margin: 0, color: '#333', fontSize: '18px' }}>
                        🎫 {eventTitle}
                      </h3>
                      {eventDate && (
                        <p style={{ margin: '5px 0 0 0', fontSize: '14px', color: '#666' }}>
                          📅 {new Date(eventDate).toLocaleDateString('es-AR')}
                        </p>
                      )}
                    </div>
                    {unreadInGroup > 0 && (
                      <span style={{
                        background: '#2196F3',
                        color: 'white',
                        padding: '5px 15px',
                        borderRadius: '20px',
                        fontSize: '14px',
                        fontWeight: 'bold'
                      }}>
                        {unreadInGroup} nuevo{unreadInGroup > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    {eventMessages.map((message) => (
                      <div
                        key={message.id}
                        onClick={() => !message.is_read && markAsRead(message.id)}
                        style={{
                          padding: '15px',
                          background: message.is_read ? 'white' : '#e3f2fd',
                          borderRadius: '8px',
                          border: `2px solid ${message.is_read ? '#e0e0e0' : '#2196F3'}`,
                          cursor: message.is_read ? 'default' : 'pointer',
                          transition: 'all 0.3s'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '15px' }}>
                          <span style={{ fontSize: '24px' }}>
                            {getMessageIcon(message.message_type)}
                          </span>
                          <div style={{ flex: 1 }}>
                            <p style={{ 
                              margin: 0, 
                              fontSize: '15px', 
                              color: '#333',
                              lineHeight: '1.6',
                              whiteSpace: 'pre-wrap'
                            }}>
                              {message.message}
                            </p>
                            <p style={{ 
                              margin: '8px 0 0 0', 
                              fontSize: '12px', 
                              color: '#999',
                              fontStyle: 'italic'
                            }}>
                              {new Date(message.created_at).toLocaleString('es-AR')}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}