import { Task, Reminder } from '@/types/task'
import { io, Socket } from 'socket.io-client'

export interface CloudSyncConfig {
  apiUrl: string
  wsUrl: string
}

export class CloudSyncService {
  private static instance: CloudSyncService
  private socket: Socket | null = null
  private token: string | null = null
  private userId: string | null = null
  private syncKey: string | null = null
  private config: CloudSyncConfig
  private isConnected = false

  private constructor(config: CloudSyncConfig) {
    this.config = config
    this.loadAuthFromStorage()
  }

  static getInstance(config: CloudSyncConfig): CloudSyncService {
    if (!CloudSyncService.instance) {
      CloudSyncService.instance = new CloudSyncService(config)
    }
    return CloudSyncService.instance
  }

  private loadAuthFromStorage() {
    this.token = localStorage.getItem('taskapp_token')
    this.userId = localStorage.getItem('taskapp_userId')
    this.syncKey = localStorage.getItem('taskapp_syncKey')
  }

  private saveAuthToStorage(token: string, userId: string, syncKey: string) {
    this.token = token
    this.userId = userId
    this.syncKey = syncKey
    localStorage.setItem('taskapp_token', token)
    localStorage.setItem('taskapp_userId', userId)
    localStorage.setItem('taskapp_syncKey', syncKey)
  }

  hasToken(): boolean {
    return !!this.token
  }

  getSyncKey(): string | null {
    return this.syncKey
  }

  // 初始化用户（获取用户ID和token）
  async initializeUser(syncKey?: string, username?: string): Promise<{ userId: string; token: string; syncKey: string }> {
    try {
      const response = await fetch(`${this.config.apiUrl}/api/auth/generate-id`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          syncKey: syncKey || this.syncKey || undefined,
          username: username || 'Anonymous User'
        })
      })

      const result = await response.json()
      if (result.success) {
        this.saveAuthToStorage(result.data.token, result.data.userId, result.data.syncKey)
        this.disconnect()
        this.connect()
        return result.data
      } else {
        throw new Error(result.error || 'Failed to initialize user')
      }
    } catch (error) {
      console.error('Failed to initialize user:', error)
      throw error
    }
  }

  // 连接WebSocket
  private connect() {
    if (!this.token || this.socket?.connected) return

    this.socket = io(this.config.wsUrl, {
      auth: {
        token: this.token
      }
    })

    this.socket.on('connect', () => {
      console.log('✅ Connected to cloud sync service')
      this.isConnected = true
    })

    this.socket.on('disconnect', () => {
      console.log('❌ Disconnected from cloud sync service')
      this.isConnected = false
    })

    this.socket.on('task_created', (data) => {
      console.log('📝 Task created:', data)
      window.dispatchEvent(new CustomEvent('task_created', { detail: data }))
    })

    this.socket.on('task_updated', (data) => {
      console.log('📝 Task updated:', data)
      window.dispatchEvent(new CustomEvent('task_updated', { detail: data }))
    })

    this.socket.on('task_deleted', (data) => {
      console.log('📝 Task deleted:', data)
      window.dispatchEvent(new CustomEvent('task_deleted', { detail: data }))
    })
  }

  connectIfNeeded() {
    this.connect()
  }

  // 检查是否已连接
  isReady(): boolean {
    return this.isConnected && !!this.userId && !!this.token
  }

  // 获取认证头
  private getAuthHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.token}`
    }
  }

  private async authorizedFetch(path: string, options: RequestInit = {}, retry = true): Promise<Response> {
    if (!this.token) throw new Error('Not authenticated')

    const response = await fetch(`${this.config.apiUrl}${path}`, {
      ...options,
      headers: {
        ...this.getAuthHeaders(),
        ...(options.headers || {})
      }
    })

    if (response.status === 401 && retry) {
      await this.initializeUser(this.syncKey || undefined)
      return this.authorizedFetch(path, options, false)
    }

    return response
  }

  // API 方法
  async fetchTasks(): Promise<Task[]> {
    try {
      const response = await this.authorizedFetch('/api/tasks')
      const result = await response.json()
      if (result.success) {
        return result.data.map((task: any) => this.formatTaskFromServer(task))
      }
      throw new Error(result.error || 'Failed to fetch tasks')
    } catch (error) {
      console.error('Failed to fetch tasks:', error)
      throw error
    }
  }

  async createTask(task: Omit<Task, 'id' | 'createdAt'>): Promise<Task> {
    try {
      const response = await this.authorizedFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          ...task,
          dueDate: task.dueDate ? new Date(task.dueDate) : null,
          reminderTime: task.reminderTime ? new Date(task.reminderTime) : null
        })
      })

      const result = await response.json()
      if (result.success) {
        return this.formatTaskFromServer(result.data)
      }
      throw new Error(result.error || 'Failed to create task')
    } catch (error) {
      console.error('Failed to create task:', error)
      throw error
    }
  }

  async updateTask(taskId: string, updates: Partial<Task>): Promise<Task> {
    try {
      const response = await this.authorizedFetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...updates,
          dueDate: updates.dueDate ? new Date(updates.dueDate) : undefined,
          reminderTime: updates.reminderTime ? new Date(updates.reminderTime) : undefined
        })
      })

      const result = await response.json()
      if (result.success) {
        return this.formatTaskFromServer(result.data)
      }
      throw new Error(result.error || 'Failed to update task')
    } catch (error) {
      console.error('Failed to update task:', error)
      throw error
    }
  }

  async deleteTask(taskId: string): Promise<void> {
    try {
      const response = await this.authorizedFetch(`/api/tasks/${taskId}`, {
        method: 'DELETE'
      })

      const result = await response.json()
      if (!result.success) {
        throw new Error(result.error || 'Failed to delete task')
      }
    } catch (error) {
      console.error('Failed to delete task:', error)
      throw error
    }
  }

  // 格式化从服务器返回的任务数据
  private formatTaskFromServer(task: any): Task {
    return {
      id: task.taskId,
      title: task.title,
      description: task.description || '',
      priority: task.priority,
      category: task.category,
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString() : '',
      reminderTime: task.reminderTime ? new Date(task.reminderTime).toISOString() : '',
      completed: task.completed,
      createdAt: task.createdAt ? new Date(task.createdAt).toISOString() : new Date().toISOString(),
      status: task.status
    }
  }

  // 断开连接
  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
    this.isConnected = false
  }

  // 获取当前用户信息
  getUserInfo() {
    return {
      userId: this.userId,
      token: this.token,
      syncKey: this.syncKey,
      isConnected: this.isConnected
    }
  }
}

// 创建默认实例
export const cloudSyncService = CloudSyncService.getInstance({
  apiUrl: 'http://43.140.245.74:3000',
  wsUrl: 'http://43.140.245.74:3000'
})
