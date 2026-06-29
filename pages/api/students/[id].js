import { supabase } from '../../../lib/supabase'

export default async function handler(req, res) {
  const { id } = req.query

  if (req.method === 'PUT') {
    const { data, error } = await supabase
      .from('students')
      .update(req.body)
      .eq('id', id)
      .select()
      .single()
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json(data)
  }

  if (req.method === 'DELETE') {
    // Cascade delete related data
    await supabase.from('sessions').delete().eq('student_id', id)
    await supabase.from('assignments').delete().eq('student_id', id)
    await supabase.from('plans').delete().eq('student_id', id)
    const { error } = await supabase.from('students').delete().eq('id', id)
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ success: true })
  }

  res.setHeader('Allow', ['PUT', 'DELETE'])
  res.status(405).end(`Method ${req.method} Not Allowed`)
}
