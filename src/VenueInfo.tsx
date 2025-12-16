 import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

type VenueInfoProps = {
  createdBy: string
}

export function VenueInfo({ createdBy }: VenueInfoProps) {
  const [venueData, setVenueData] = useState<any>(null)

  useEffect(() => {
    loadVenueData()
  }, [createdBy])

  const loadVenueData = async () => {
    const { data } = await supabase
      .from('users')
      .select('user_type, space_name, venue_website, venue_instagram')
      .eq('id', createdBy)
      .single()

    if (data && data.user_type === 'space') {
      setVenueData(data)
    }
  }

  if (!venueData) return null

  return (
    <div style={{
      marginTop: '15px',
      paddingTop: '15px',
      borderTop: '2px solid #e0e0e0'
    }}>
      <h4 style={{ margin: '0 0 10px 0', color: '#555', fontSize: '15px' }}>
        🏛️ {venueData.space_name}
      </h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {venueData.venue_website && (
          <a 
            href={venueData.venue_website} 
            target="_blank" 
            rel="noopener noreferrer"
            style={{
              color: '#2196F3',
              textDecoration: 'none',
              fontWeight: 'bold',
              fontSize: '14px'
            }}
          >
            🌐 Sitio web
          </a>
        )}
        {venueData.venue_instagram && (
          <a 
            href={venueData.venue_instagram} 
            target="_blank" 
            rel="noopener noreferrer"
            style={{
              color: '#E1306C',
              textDecoration: 'none',
              fontWeight: 'bold',
              fontSize: '14px'
            }}
          >
            📸 Instagram
          </a>
        )}
      </div>
    </div>
  )
}