import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

type EventCreatorProps = {
  createdBy?: string
}

export function EventCreator({ createdBy }: EventCreatorProps) {
  const [creator, setCreator] = useState<any>(null)

  useEffect(() => {
    loadCreator()
  }, [createdBy])

  const loadCreator = async () => {
    const { data } = await supabase
      .from('users')
      .select('user_type, username, space_name, project_name')
      .eq('id', createdBy)
      .single()

    if (data) {
      setCreator(data)
    }
  }

  if (!creator) return null

  const displayName = creator.user_type === 'space' 
    ? creator.space_name 
    : creator.user_type === 'producer' 
    ? creator.project_name || creator.username
    : creator.username

  const icon = creator.user_type === 'space' ? '🏛️' : '🎪'

  return (
    <p style={{ 
      margin: 0, 
      fontSize: '12px', 
      color: '#999',
      fontStyle: 'italic',
      textAlign: 'center'
    }}>
      {icon} Subido por: <strong>{displayName}</strong>
    </p>
  )
}