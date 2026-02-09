import { Task, Reminder } from '@/types/task'
import { useTaskStore } from '@/stores/taskStore'

export class ReminderService {
  private static instance: ReminderService
  private taskStore = useTaskStore()
  private reminderTimers: Map<string, number> = new Map()
  private audioContext: AudioContext | null = null

  static getInstance(): ReminderService {
    if (!ReminderService.instance) {
      ReminderService.instance = new ReminderService()
    }
    return ReminderService.instance
  }

  // 初始化提醒服务
  async initialize() {
    // 请求通知权限
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission()
    }

    // 初始化音频上下文
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
    }

    // 加载现有提醒
    this.taskStore.loadTasks()
    this.scheduleAllReminders()
  }

  // 安排所有提醒
  scheduleAllReminders() {
    // 清除现有定时器
    this.clearAllTimers()

    this.taskStore.tasks.forEach(task => {
      if (task.reminderTime && !task.completed) {
        this.scheduleReminder(task)
      }
    })
  }

  // 安排单个任务提醒
  scheduleReminder(task: Task) {
    if (!task.reminderTime || task.completed) return

    const now = new Date()
    const reminderTime = new Date(task.reminderTime)
    
    if (reminderTime <= now) {
      // 如果提醒时间已过，立即显示提醒
      this.showReminder(task)
      return
    }

    const timeUntilReminder = reminderTime.getTime() - now.getTime()
    
    // 设置提前提醒（默认提前30分钟）
    const advancedTime = timeUntilReminder - (30 * 60 * 1000)
    
    if (advancedTime > 0) {
      const timerId = window.setTimeout(() => {
        this.showAdvancedReminder(task, reminderTime)
      }, advancedTime)
      
      this.reminderTimers.set(`advanced-${task.id}`, timerId)
    }

    // 设置精确提醒
    const exactTimerId = window.setTimeout(() => {
      this.showReminder(task)
    }, timeUntilReminder)
    
    this.reminderTimers.set(`exact-${task.id}`, exactTimerId)
  }

  // 显示提前提醒
  private showAdvancedReminder(task: Task, dueTime: Date) {
    const message = `即将到期提醒：任务"${task.title}"将在30分钟后到期`
    this.showNotification('任务即将到期', message, task.priority)
    this.playSound()
  }

  // 显示精确提醒
  private showReminder(task: Task) {
    const message = `任务提醒：${task.title}`
    this.showNotification('任务提醒', message, task.priority)
    this.playSound()
    
    // 如果设置了重复，创建下一个任务
    if ((task as any).repeat && (task as any).repeatFrequency) {
      this.createNextTask(task)
    }
  }

  // 显示浏览器通知
  private showNotification(title: string, message: string, priority: string) {
    if ('Notification' in window && Notification.permission === 'granted') {
      const icon = this.getPriorityIcon(priority)
      
      new Notification(title, {
        body: message,
        icon: icon,
        tag: 'task-reminder',
        requireInteraction: true,
        actions: [
          {
            action: 'view',
            title: '查看任务'
          },
          {
            action: 'complete',
            title: '完成任务'
          }
        ]
      }).onclick = () => {
        // 点击通知时聚焦到应用
        window.focus()
      }
    } else {
      // 降级到应用内消息
      console.log(title, message)
    }
  }

  // 获取优先级图标
  private getPriorityIcon(priority: string): string {
    const icons = {
      high: '/icons/high-priority.svg',
      medium: '/icons/medium-priority.svg',
      low: '/icons/low-priority.svg'
    }
    return icons[priority as keyof typeof icons] || ''
  }

  // 播放提醒声音
  private playSound() {
    if (!this.audioContext) return

    try {
      // 创建简单的提醒音
      const oscillator = this.audioContext.createOscillator()
      const gainNode = this.audioContext.createGain()
      
      oscillator.connect(gainNode)
      gainNode.connect(this.audioContext.destination)
      
      oscillator.frequency.value = 800 // 800Hz
      oscillator.type = 'sine'
      
      gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.5)
      
      oscillator.start(this.audioContext.currentTime)
      oscillator.stop(this.audioContext.currentTime + 0.5)
    } catch (error) {
      console.error('播放提醒音失败:', error)
    }
  }

  // 创建重复任务的下一个实例
  private createNextTask(originalTask: Task) {
    const nextDate = this.calculateNextDueDate(originalTask.dueDate, (originalTask as any).repeatFrequency)
    const nextReminderTime = this.calculateNextReminderTime(originalTask.reminderTime, (originalTask as any).repeatFrequency)
    
    const nextTask: Task = {
      ...originalTask,
      id: Date.now().toString(),
      title: originalTask.title,
      dueDate: nextDate,
      reminderTime: nextReminderTime,
      completed: false,
      createdAt: new Date().toISOString(),
      status: 'pending'
    }
    
    this.taskStore.addTask(nextTask)
  }

  // 计算下一个截止日期
  private calculateNextDueDate(currentDueDate: string, frequency: string): string {
    const date = new Date(currentDueDate)
    
    switch (frequency) {
      case 'daily':
        date.setDate(date.getDate() + 1)
        break
      case 'weekly':
        date.setDate(date.getDate() + 7)
        break
      case 'monthly':
        date.setMonth(date.getMonth() + 1)
        break
      case 'yearly':
        date.setFullYear(date.getFullYear() + 1)
        break
    }
    
    return date.toISOString().split('T')[0]
  }

  // 计算下一个提醒时间
  private calculateNextReminderTime(currentReminderTime: string, frequency: string): string {
    const date = new Date(currentReminderTime)
    
    switch (frequency) {
      case 'daily':
        date.setDate(date.getDate() + 1)
        break
      case 'weekly':
        date.setDate(date.getDate() + 7)
        break
      case 'monthly':
        date.setMonth(date.getMonth() + 1)
        break
      case 'yearly':
        date.setFullYear(date.getFullYear() + 1)
        break
    }
    
    return date.toISOString()
  }

  // 清除所有定时器
  private clearAllTimers() {
    this.reminderTimers.forEach((timerId) => {
      clearTimeout(timerId)
    })
    this.reminderTimers.clear()
  }

  // 取消特定任务的提醒
  cancelReminder(taskId: string) {
    const advancedTimerId = this.reminderTimers.get(`advanced-${taskId}`)
    const exactTimerId = this.reminderTimers.get(`exact-${taskId}`)
    
    if (advancedTimerId) {
      clearTimeout(advancedTimerId)
      this.reminderTimers.delete(`advanced-${taskId}`)
    }
    
    if (exactTimerId) {
      clearTimeout(exactTimerId)
      this.reminderTimers.delete(`exact-${taskId}`)
    }
  }

  // 重新安排提醒
  rescheduleReminder(task: Task) {
    this.cancelReminder(task.id)
    this.scheduleReminder(task)
  }

  // 获取即将到期的任务
  getUpcomingTasks(hours: number = 24): Task[] {
    const now = new Date()
    const future = new Date(now.getTime() + hours * 60 * 60 * 1000)
    
    return this.taskStore.tasks.filter(task => {
      if (task.completed) return false
      const dueDate = new Date(task.dueDate)
      return dueDate >= now && dueDate <= future
    })
  }

  // 获取已过期但未完成的任务
  getOverdueTasks(): Task[] {
    return this.taskStore.tasks.filter(task => {
      if (task.completed) return false
      const dueDate = new Date(task.dueDate)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      return dueDate < today
    })
  }

  // 手动触发任务完成
  completeTask(taskId: string) {
    this.cancelReminder(taskId)
    this.taskStore.toggleTask(taskId)
  }

  // 发送每日摘要
  async sendDailySummary() {
    const overdueTasks = this.getOverdueTasks()
    const upcomingTasks = this.getUpcomingTasks(24)
    
    if (overdueTasks.length > 0 || upcomingTasks.length > 0) {
      let message = '每日任务摘要：\n\n'
      
      if (overdueTasks.length > 0) {
        message += `🔴 已过期任务：${overdueTasks.length} 个\n`
      }
      
      if (upcomingTasks.length > 0) {
        message += `🔵 今日到期：${upcomingTasks.length} 个\n`
      }
      
      this.showNotification('每日任务摘要', message, 'medium')
    }
  }
}

// 导出单例实例
export const reminderService = ReminderService.getInstance()