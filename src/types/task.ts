export interface Task {
  id: string
  title: string
  description: string
  priority: 'high' | 'medium' | 'low'
  category: 'work' | 'personal' | 'study' | 'health' | 'other'
  dueDate: string
  reminderTime: string
  completed: boolean
  createdAt: string
  status: 'pending' | 'completed' | 'overdue'
}

export interface TaskStats {
  total: number
  completed: number
  pending: number
  overdue: number
}

export interface Reminder {
  taskId: string
  time: string
  message: string
  enabled: boolean
}