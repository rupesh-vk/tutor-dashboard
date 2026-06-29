import { supabase } from '../../lib/supabase'

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const { student_id } = req.query
    if (!student_id) return res.status(400).json({ error: 'student_id required' })
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .eq('student_id', student_id)
      .maybeSingle()
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json(data)
  }

  if (req.method === 'POST') {
    // Upsert: one plan per student
    const { data, error } = await supabase
      .from('plans')
      .upsert(req.body, { onConflict: 'student_id' })
      .select()
      .single()
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json(data)
  }

  if (req.method === 'DELETE') {
    const { student_id } = req.query
    const { error } = await supabase.from('plans').delete().eq('student_id', student_id)
    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ success: true })
  }

  res.setHeader('Allow', ['GET', 'POST', 'DELETE'])
  res.status(405).end(`Method ${req.method} Not Allowed`)
}
