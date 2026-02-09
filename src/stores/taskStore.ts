import { defineStore } from 'pinia'
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { Task, TaskStats, Reminder } from '@/types/task'
import { MessagePlugin } from 'tdesign-vue-next'
import { cloudSyncService } from '@/services/cloudSyncService'

export const useTaskStore = defineStore('task', () => {
  // 状态
  const tasks = ref<Task[]>([])
  const reminders = ref<Reminder[]>([])
const isCloudSyncEnabled = ref(false)
const isLoading = ref(false)
const cloudSyncError = ref<string | null>(null)
const cloudSyncKey = ref<string | null>(cloudSyncService.getSyncKey())

  // 计算属性
  const stats = computed<TaskStats>(() => ({
    total: tasks.value.length,
    completed: tasks.value.filter(t => t.completed).length,
    pending: tasks.value.filter(t => !t.completed && !isOverdue(t)).length,
    overdue: tasks.value.filter(t => !t.completed && isOverdue(t)).length
  }))

  // 工具函数
  const isOverdue = (task: Task): boolean => {
    if (!task.dueDate || task.completed) return false
    return new Date(task.dueDate) < new Date()
  }

  // 本地存储方法
  const loadTasksFromLocal = () => {
    const storedTasks = localStorage.getItem('tasks')
    if (storedTasks) {
      try {
        tasks.value = JSON.parse(storedTasks)
        // 更新状态
        tasks.value.forEach(task => {
          if (!task.completed && isOverdue(task)) {
            task.status = 'overdue'
          } else if (task.completed) {
            task.status = 'completed'
          } else {
            task.status = 'pending'
          }
        })
        saveTasksToLocal()
      } catch (error) {
        console.error('Failed to parse tasks from localStorage:', error)
        tasks.value = []
      }
    }

    const storedReminders = localStorage.getItem('reminders')
    if (storedReminders) {
      try {
        reminders.value = JSON.parse(storedReminders)
      } catch (error) {
        console.error('Failed to parse reminders from localStorage:', error)
        reminders.value = []
      }
    }
  }

  const saveTasksToLocal = () => {
    localStorage.setItem('tasks', JSON.stringify(tasks.value))
  }

  const saveRemindersToLocal = () => {
    localStorage.setItem('reminders', JSON.stringify(reminders.value))
  }

  const saveTasks = saveTasksToLocal
  const saveReminders = saveRemindersToLocal

  // 云端同步方法
  const loadTasksFromCloud = async () => {
    if (!cloudSyncService.hasToken()) return
    cloudSyncService.connectIfNeeded()

    try {
      isLoading.value = true
      cloudSyncError.value = null
      const cloudTasks = await cloudSyncService.fetchTasks()
      
      // 合并云端和本地数据（云端优先）
      const localTasks = [...tasks.value]
      tasks.value = cloudTasks
      
      // 保存到本地作为备份
      saveTasksToLocal()
      
      console.log(`✅ Synced ${cloudTasks.length} tasks from cloud`)
    } catch (error) {
      console.error('Failed to load tasks from cloud:', error)
      cloudSyncError.value = 'Failed to sync from cloud'
    } finally {
      isLoading.value = false
    }
  }

  const saveTasksToCloud = async (taskData: Task) => {
    if (!cloudSyncService.hasToken()) return false

    try {
      if (taskData.id) {
        // 更新现有任务
        const updatedTask = await cloudSyncService.updateTask(taskData.id, taskData)
        const index = tasks.value.findIndex(t => t.id === updatedTask.id)
        if (index !== -1) {
          tasks.value[index] = updatedTask
        }
        return updatedTask
      } else {
        // 创建新任务
        const newTask = await cloudSyncService.createTask(taskData)
        tasks.value.push(newTask)
        return newTask
      }
    } catch (error) {
      console.error('Failed to save task to cloud:', error)
      cloudSyncError.value = 'Failed to sync to cloud'
      return false
    }
  }

  // 初始化云端同步
  const initializeCloudSync = async (syncKey?: string, username?: string) => {
    try {
      isLoading.value = true
      await cloudSyncService.initializeUser(syncKey, username)
      isCloudSyncEnabled.value = true
      cloudSyncKey.value = cloudSyncService.getSyncKey()
      
      // 连接成功后加载云端数据
      await loadTasksFromCloud()
      
      // 设置实时同步监听
      setupRealtimeSync()
      
      MessagePlugin.success('云端同步已启用')
    } catch (error) {
      console.error('Failed to initialize cloud sync:', error)
      cloudSyncError.value = 'Failed to enable cloud sync'
      MessagePlugin.error('云端同步初始化失败')
    } finally {
      isLoading.value = false
    }
  }

  // 设置实时同步监听
  const setupRealtimeSync = () => {
    const handleTaskCreated = (event: CustomEvent) => {
      const { data } = event.detail
      if (data.userId !== cloudSyncService.getUserInfo().userId) {
        // 其他用户的任务，添加到列表
        const newTask = data.data
        const existingIndex = tasks.value.findIndex(t => t.id === newTask.taskId)
        if (existingIndex === -1) {
          tasks.value.push({
            id: newTask.taskId,
            title: newTask.title,
            description: newTask.description || '',
            priority: newTask.priority,
            category: newTask.category,
            dueDate: newTask.dueDate ? new Date(newTask.dueDate).toISOString() : '',
            reminderTime: newTask.reminderTime ? new Date(newTask.reminderTime).toISOString() : '',
            completed: newTask.completed,
            createdAt: newTask.createdAt ? new Date(newTask.createdAt).toISOString() : new Date().toISOString(),
            status: newTask.status
          })
          saveTasksToLocal()
          MessagePlugin.info('新任务已同步')
        }
      }
    }

    const handleTaskUpdated = (event: CustomEvent) => {
      const { data } = event.detail
      if (data.userId !== cloudSyncService.getUserInfo().userId) {
        const updatedTask = data.data
        const index = tasks.value.findIndex(t => t.id === updatedTask.taskId)
        if (index !== -1) {
          tasks.value[index] = {
            id: updatedTask.taskId,
            title: updatedTask.title,
            description: updatedTask.description || '',
            priority: updatedTask.priority,
            category: updatedTask.category,
            dueDate: updatedTask.dueDate ? new Date(updatedTask.dueDate).toISOString() : '',
            reminderTime: updatedTask.reminderTime ? new Date(updatedTask.reminderTime).toISOString() : '',
            completed: updatedTask.completed,
            createdAt: updatedTask.createdAt ? new Date(updatedTask.createdAt).toISOString() : new Date().toISOString(),
            status: updatedTask.status
          }
          saveTasksToLocal()
          MessagePlugin.info('任务已更新')
        }
      }
    }

    const handleTaskDeleted = (event: CustomEvent) => {
      const { data } = event.detail
      if (data.userId !== cloudSyncService.getUserInfo().userId) {
        const index = tasks.value.findIndex(t => t.id === data.taskId)
        if (index !== -1) {
          tasks.value.splice(index, 1)
          saveTasksToLocal()
          MessagePlugin.info('任务已删除')
        }
      }
    }

    window.addEventListener('task_created', handleTaskCreated as EventListener)
    window.addEventListener('task_updated', handleTaskUpdated as EventListener)
    window.addEventListener('task_deleted', handleTaskDeleted as EventListener)
  }

  // 公共方法
  const loadTasks = async () => {
    if (isCloudSyncEnabled.value) {
      await loadTasksFromCloud()
    } else {
      loadTasksFromLocal()
    }
  }

  const addTask = async (task: Task) => {
    if (isCloudSyncEnabled.value) {
      try {
        const { id: _id, createdAt: _createdAt, ...payload } = task
        const savedTask = await cloudSyncService.createTask(payload)
        tasks.value.push(savedTask)
        saveTasksToLocal()

        if (savedTask.reminderTime) {
          const reminder: Reminder = {
            taskId: savedTask.id,
            time: savedTask.reminderTime,
            message: `任务提醒：${savedTask.title}`,
            enabled: true
          }
          reminders.value.push(reminder)
          saveRemindersToLocal()
          scheduleReminder(reminder)
        }
        return true
      } catch (error) {
        console.error('Failed to create task in cloud:', error)
        cloudSyncError.value = 'Failed to sync to cloud'
        return false
      }
    }

    // 本地存储
    tasks.value.push(task)
    saveTasksToLocal()
    
    if (task.reminderTime) {
      const reminder: Reminder = {
        taskId: task.id,
        time: task.reminderTime,
        message: `任务提醒：${task.title}`,
        enabled: true
      }
      reminders.value.push(reminder)
      saveRemindersToLocal()
      scheduleReminder(reminder)
    }
    return true
  }

  const updateTask = async (updatedTask: Task) => {
    if (isCloudSyncEnabled.value) {
      const savedTask = await saveTasksToCloud(updatedTask)
      if (savedTask) {
        // 更新相关提醒
        updateRemindersForTask(savedTask)
        return true
      }
      return false
    }

    const index = tasks.value.findIndex(t => t.id === updatedTask.id)
    if (index !== -1) {
      tasks.value[index] = updatedTask
      saveTasksToLocal()
      updateRemindersForTask(updatedTask)
      return true
    }
    return false
  }

  const deleteTask = async (taskId: string) => {
    // 找到要删除的任务
    const index = tasks.value.findIndex(t => t.id === taskId)
    if (index === -1) {
      console.error('Task not found:', taskId)
      return false
    }

    const taskToDelete = tasks.value[index]

    // 如果启用了云端同步，先尝试从云端删除
    if (isCloudSyncEnabled.value) {
      try {
        console.log('=== DELETE TASK ===')
        console.log('Task ID:', taskId)
        console.log('Task title:', taskToDelete.title)
        console.log('Has token:', cloudSyncService.hasToken())

        await cloudSyncService.deleteTask(taskId)
        console.log('✅ Successfully deleted from cloud:', taskId)

        // 云端删除成功，从本地删除
        tasks.value.splice(index, 1)
        saveTasksToLocal()
        reminders.value = reminders.value.filter(r => r.taskId !== taskId)
        saveRemindersToLocal()

        console.log('✅ Task removed from local list')
        MessagePlugin.success('任务已删除')
        return true
      } catch (error: any) {
        console.error('❌ Failed to delete from cloud:', error)
        console.error('Error details:', JSON.stringify(error))

        // 判断错误类型
        const errorMsg = error?.message || error?.toString() || ''
        const responseStatus = (error as any)?.response?.status

        console.log('Error message:', errorMsg)
        console.log('Response status:', responseStatus)

        // 检查HTTP状态码
        if (responseStatus === 404 || errorMsg.includes('404') || errorMsg.toLowerCase().includes('not found')) {
          console.log('Task not found in cloud, removing from local only')
          // 任务在云端不存在（可能是本地创建的任务）
          // 从本地删除即可
          tasks.value.splice(index, 1)
          saveTasksToLocal()
          reminders.value = reminders.value.filter(r => r.taskId !== taskId)
          saveRemindersToLocal()
          MessagePlugin.success('任务已删除')
          return true
        } else if (responseStatus === 401 || errorMsg.includes('401') || errorMsg.includes('Unauthorized')) {
          console.log('Auth failed, removing from local')
          // 认证失败，从本地删除（下次同步会重新拉取）
          tasks.value.splice(index, 1)
          saveTasksToLocal()
          reminders.value = reminders.value.filter(r => r.taskId !== taskId)
          saveRemindersToLocal()
          MessagePlugin.warning('云端认证失败，任务已从本地删除')
          return true
        } else {
          // 其他错误（网络、服务器错误等）
          // 不从本地删除，让用户重试
          console.error('Unknown error, keeping task in list')
          MessagePlugin.error('删除失败：' + (errorMsg || '未知错误'))
          return false
        }
      }
    } else {
      // 本地模式，直接删除
      console.log('=== LOCAL MODE DELETE ===')
      tasks.value.splice(index, 1)
      saveTasksToLocal()
      reminders.value = reminders.value.filter(r => r.taskId !== taskId)
      saveRemindersToLocal()
      console.log('✅ Task removed from local storage')
      MessagePlugin.success('任务已删除')
      return true
    }
  }

  const updateRemindersForTask = (task: Task) => {
    const reminderIndex = reminders.value.findIndex(r => r.taskId === task.id)
    if (reminderIndex !== -1) {
      if (task.reminderTime) {
        reminders.value[reminderIndex].time = task.reminderTime
        reminders.value[reminderIndex].message = `任务提醒：${task.title}`
        scheduleReminder(reminders.value[reminderIndex])
      } else {
        reminders.value.splice(reminderIndex, 1)
      }
      saveRemindersToLocal()
    } else if (task.reminderTime) {
      const reminder: Reminder = {
        taskId: task.id,
        time: task.reminderTime,
        message: `任务提醒：${task.title}`,
        enabled: true
      }
      reminders.value.push(reminder)
      saveRemindersToLocal()
      scheduleReminder(reminder)
    }
  }

  const scheduleReminder = (reminder: Reminder) => {
    if (!reminder.enabled) return

    const now = new Date()
    const reminderTime = new Date(reminder.time)
    
    if (reminderTime > now) {
      const timeUntilReminder = reminderTime.getTime() - now.getTime()
      
      setTimeout(() => {
        enableNotifications(() => {
          const notification = new Notification(reminder.message, {
            body: '点击查看任务详情',
            icon: '/vite.svg'
          })
          
          notification.onclick = () => {
            window.focus()
            notification.close()
          }
          
          // 播放提醒音
          playNotificationSound()
        })
      }, timeUntilReminder)
    }
  }

  const enableNotifications = (callback: () => void) => {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        callback()
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') {
            callback()
          }
        })
      }
    }
  }

  const playNotificationSound = () => {
    const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUar5')
    audio.play().catch(() => {})
  }

  // 切换云端同步
  const toggleCloudSync = async (enable: boolean, syncKey?: string, username?: string) => {
    if (enable && !isCloudSyncEnabled.value) {
      await initializeCloudSync(syncKey, username)
    } else if (!enable && isCloudSyncEnabled.value) {
      cloudSyncService.disconnect()
      isCloudSyncEnabled.value = false
      cloudSyncError.value = null
      MessagePlugin.info('云端同步已关闭')
    }
  }

  // 生命周期
  onMounted(() => {
    // 检查是否已连接到云端
    if (cloudSyncService.hasToken()) {
      isCloudSyncEnabled.value = true
      cloudSyncKey.value = cloudSyncService.getSyncKey()
      cloudSyncService.connectIfNeeded()
      setupRealtimeSync()
      loadTasksFromCloud()
    }
  })

  onUnmounted(() => {
    // 清理云端连接
    if (isCloudSyncEnabled.value) {
      cloudSyncService.disconnect()
    }
  })

  return {
    // 状态
    tasks,
    reminders,
    isCloudSyncEnabled,
    isLoading,
    cloudSyncError,
    cloudSyncKey,
    
    // 计算属性
    stats,
    
    // 方法
    loadTasks,
    addTask,
    updateTask,
    deleteTask,
    scheduleReminder,
    toggleCloudSync,
    initializeCloudSync,
    saveTasksToLocal,
    loadTasksFromLocal,
    saveTasks,
    saveReminders,
    isOverdue
  }
})